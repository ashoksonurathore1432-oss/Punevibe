import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  admins,
  customerPushSubscriptions,
  menuCategories,
  menuItems,
  orderItems,
  orders,
  orderStatusHistory,
  qrCodes,
  restaurantSettings,
  restaurantTables,
  staffNotifications,
  staffTasks,
} from './src/db/schema.ts';
import { ensureSeeded, generateQrDataUrl } from './src/db/seed.ts';
import { requireAdmin, requireOwnerOrManager, type AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  broadcastMenuUpdated,
  broadcastNewOrder,
  broadcastOrderUpdate,
  broadcastSettingsUpdated,
  broadcastStaffNotification,
  registerSseClient,
  unregisterSseClient,
} from './src/lib/realtime.ts';
import { calculateBill, roundInr } from './src/shared/billing.ts';

dotenv.config();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '6mb' }));

function getOrigin(req: Request): string {
  const configured = process.env['APP_URL'];
  if (configured && /^https?:\/\//.test(configured) && !configured.includes('MY_APP_URL')) {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
  return `${proto}://${host}`.replace(/\/+$/, '');
}

async function getSettingsRow() {
  const rows = await db.select().from(restaurantSettings).limit(1);
  if (rows[0]) return rows[0];
  await ensureSeeded();
  const seeded = await db.select().from(restaurantSettings).limit(1);
  return seeded[0];
}

async function fetchFullOrderById(orderId: number) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return null;
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .orderBy(asc(orderItems.id));
  const history = await db
    .select()
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, order.id))
    .orderBy(asc(orderStatusHistory.createdAt));
  return { ...order, items, history };
}

async function fetchFullOrderByCode(orderCode: string) {
  const [order] = await db.select().from(orders).where(eq(orders.orderCode, orderCode)).limit(1);
  if (!order) return null;
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .orderBy(asc(orderItems.id));
  const history = await db
    .select()
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, order.id))
    .orderBy(asc(orderStatusHistory.createdAt));
  return { ...order, items, history };
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  if (url.startsWith('https://') || url.startsWith('http://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(url)) return true;
  return false;
}

// =====================================================================
// REAL-TIME SERVER-SENT EVENTS (SSE)
// =====================================================================
app.get('/api/events', async (req: Request, res: Response) => {
  const requestedChannel = String(req.query['channel'] || 'public');
  const orderCode = req.query['orderCode'] ? String(req.query['orderCode']).trim() : undefined;

  let channel: 'admin' | 'customer' | 'public' = 'public';

  if (requestedChannel === 'admin') {
    // Require valid Firebase ID token in query parameter (EventSource cannot send headers)
    const token = String(req.query['token'] || '').trim();
    if (!token) {
      res.status(401).json({ error: 'Unauthorized SSE connection.' });
      return;
    }
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email?.toLowerCase().trim();
      if (!email) {
        res.status(403).json({ error: 'Forbidden SSE connection.' });
        return;
      }
      const [adm] = await db.select().from(admins).where(eq(admins.email, email)).limit(1);
      if (!adm || !adm.isActive) {
        res.status(403).json({ error: 'Forbidden SSE connection.' });
        return;
      }
      channel = 'admin';
    } catch {
      res.status(401).json({ error: 'Invalid SSE auth token.' });
      return;
    }
  } else if (requestedChannel === 'customer' && orderCode) {
    channel = 'customer';
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = crypto.randomUUID();
  registerSseClient({ id: clientId, res, channel, orderCode });

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
      unregisterSseClient(clientId);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unregisterSseClient(clientId);
  });
});

// =====================================================================
// PUBLIC CUSTOMER ENDPOINTS
// =====================================================================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'pune-vibes' });
});

app.get('/api/public/settings', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const settings = await getSettingsRow();
    res.json({ settings });
  } catch (error) {
    console.error('Failed to fetch settings:', error);
    res.status(500).json({ error: 'Unable to load restaurant settings.' });
  }
});

app.get('/api/public/menu', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const cats = await db
      .select()
      .from(menuCategories)
      .where(eq(menuCategories.isActive, true))
      .orderBy(asc(menuCategories.sortOrder), asc(menuCategories.pageNumber));

    const items = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.isEnabled, true))
      .orderBy(asc(menuItems.sortOrder), asc(menuItems.id));

    const byCat = new Map<number, typeof items>();
    for (const item of items) {
      const list = byCat.get(item.categoryId) || [];
      list.push(item);
      byCat.set(item.categoryId, list);
    }

    const categories = cats.map((c) => ({
      ...c,
      items: byCat.get(c.id) || [],
    }));

    const settings = await getSettingsRow();
    res.json({ categories, settings });
  } catch (error) {
    console.error('Failed to load menu:', error);
    res.status(500).json({ error: 'Unable to load the digital menu right now.' });
  }
});

// Public tables endpoint intentionally NEVER exposes QR images or secret QR tokens
app.get('/api/public/tables', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const tables = await db
      .select({
        id: restaurantTables.id,
        tableCode: restaurantTables.tableCode,
        tableName: restaurantTables.tableName,
        seatingCapacity: restaurantTables.seatingCapacity,
        zone: restaurantTables.zone,
        isActive: restaurantTables.isActive,
      })
      .from(restaurantTables)
      .where(eq(restaurantTables.isActive, true))
      .orderBy(asc(restaurantTables.tableCode));

    res.json({ tables });
  } catch (error) {
    console.error('Failed to fetch public tables:', error);
    res.status(500).json({ error: 'Unable to load cafe tables.' });
  }
});

function safeCompareTokens(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseQrPayload(rawInput: string): { tableCode: string; tableId: number | null; token: string } | null {
  const raw = rawInput.trim();
  if (!raw || raw.length > 1000) return null;

  // JSON payload format (e.g. {"table":"01","t":"..."} or {"tableCode":"01","qrToken":"..."})
  if (raw.startsWith('{')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const tableCode = String(obj['tableCode'] ?? obj['table'] ?? '').trim();
      const token = String(obj['qrToken'] ?? obj['token'] ?? obj['t'] ?? '').trim();
      const tidRaw = Number(obj['tableId'] ?? obj['tid']);
      const tableId = Number.isInteger(tidRaw) && tidRaw > 0 ? tidRaw : null;
      if (token) return { tableCode, tableId, token };
    } catch {
      return null;
    }
  }

  // Full URL or relative path format (e.g. https://.../menu?table=01&t=abc...)
  try {
    const url = raw.includes('://')
      ? new URL(raw)
      : raw.startsWith('/') || raw.startsWith('?')
        ? new URL(raw, 'https://pune-vibes.local')
        : raw.includes('table=') || raw.includes('t=')
          ? new URL(`/?${raw.replace(/^\?/, '')}`, 'https://pune-vibes.local')
          : null;

    if (url) {
      const tableCode = (url.searchParams.get('table') || url.searchParams.get('tableCode') || '').trim();
      const token = (url.searchParams.get('t') || url.searchParams.get('token') || url.searchParams.get('qrToken') || '').trim();
      const tidRaw = Number(url.searchParams.get('tid') || url.searchParams.get('tableId'));
      const tableId = Number.isInteger(tidRaw) && tidRaw > 0 ? tidRaw : null;
      if (token) {
        return { tableCode, tableId, token };
      }
      return null;
    }
  } catch {
    // fall through
  }

  // Raw hex token fallback (only allow safe token chars, never bare table numbers)
  if (/^[a-fA-F0-9]{16,64}$/.test(raw)) {
    return { tableCode: '', tableId: null, token: raw };
  }

  return null;
}

app.get('/api/public/tables/validate', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const tableCode = String(req.query['table'] || '').trim();
    const token = String(req.query['t'] || '').trim();

    if (!tableCode || !token) {
      res.status(403).json({
        valid: false,
        error: 'A valid table QR code is required. Please scan the QR code on your table.',
      });
      return;
    }

    const [table] = await db
      .select()
      .from(restaurantTables)
      .where(eq(restaurantTables.tableCode, tableCode))
      .limit(1);

    if (!table) {
      res.status(404).json({ valid: false, error: 'Invalid QR code. This table was not found.' });
      return;
    }

    if (!table.isActive) {
      res.status(403).json({
        valid: false,
        error: `${table.tableName} is currently inactive. Please ask our staff for assistance.`,
      });
      return;
    }

    const [qr] = await db.select().from(qrCodes).where(eq(qrCodes.tableId, table.id)).limit(1);
    if (!qr || !safeCompareTokens(qr.qrToken, token)) {
      res.status(403).json({
        valid: false,
        error: 'Invalid QR code. Please scan an official PUNE VIBES table QR code.',
      });
      return;
    }

    res.json({
      valid: true,
      table: {
        id: table.id,
        tableCode: table.tableCode,
        tableName: table.tableName,
        zone: table.zone,
        seatingCapacity: table.seatingCapacity,
        qrToken: qr.qrToken,
      },
    });
  } catch (error) {
    console.error('Table validation error:', error);
    res.status(500).json({ valid: false, error: 'Unable to validate table QR code.' });
  }
});

const verifyQrSchema = z.object({
  rawQr: z.string().min(1).max(1000).optional(),
  tableCode: z.string().max(20).optional(),
  qrToken: z.string().max(128).optional(),
});

app.post('/api/public/tables/verify-qr', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const parsedBody = verifyQrSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ valid: false, error: 'Invalid QR scan request.' });
      return;
    }

    const extracted = parsedBody.data.rawQr
      ? parseQrPayload(parsedBody.data.rawQr)
      : parsedBody.data.qrToken
        ? {
            tableCode: (parsedBody.data.tableCode || '').trim(),
            tableId: null,
            token: parsedBody.data.qrToken.trim(),
          }
        : null;

    if (!extracted || !extracted.token) {
      res.status(400).json({
        valid: false,
        error: 'Invalid QR code. Please scan an official PUNE VIBES table QR code.',
      });
      return;
    }

    // Look up QR record by its unique cryptographic token in DB
    const [qr] = await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.qrToken, extracted.token))
      .limit(1);

    if (!qr || !safeCompareTokens(qr.qrToken, extracted.token)) {
      res.status(403).json({
        valid: false,
        error: 'Invalid or expired QR code. Please scan the current QR code on your table.',
      });
      return;
    }

    const [table] = await db
      .select()
      .from(restaurantTables)
      .where(eq(restaurantTables.id, qr.tableId))
      .limit(1);

    if (!table) {
      res.status(404).json({
        valid: false,
        error: 'This QR code is no longer linked to a table. Please contact our staff.',
      });
      return;
    }

    if (
      extracted.tableCode &&
      table.tableCode.toUpperCase() !== extracted.tableCode.toUpperCase()
    ) {
      res.status(403).json({
        valid: false,
        error: 'QR code table mismatch detected. Please rescan the QR code on your table.',
      });
      return;
    }

    if (extracted.tableId && table.id !== extracted.tableId) {
      res.status(403).json({
        valid: false,
        error: 'QR code table ID mismatch detected. Please rescan the QR code on your table.',
      });
      return;
    }

    if (!table.isActive) {
      res.status(403).json({
        valid: false,
        error: `${table.tableName} is currently inactive. Please ask our staff for assistance.`,
      });
      return;
    }

    res.json({
      valid: true,
      table: {
        id: table.id,
        tableCode: table.tableCode,
        tableName: table.tableName,
        zone: table.zone,
        seatingCapacity: table.seatingCapacity,
        qrToken: qr.qrToken,
      },
    });
  } catch (error) {
    console.error('QR verification error:', error);
    res.status(500).json({ valid: false, error: 'Unable to verify QR code right now.' });
  }
});

const createOrderSchema = z.object({
  idempotencyKey: z.string().min(8).max(120),
  tableCode: z.string().min(1).max(20),
  qrToken: z.string().min(8).max(128),
  customerName: z.string().max(100).optional().default(''),
  customerPhone: z.string().max(30).optional().default(''),
  specialNotes: z.string().max(400).optional().default(''),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1),
});

app.post('/api/public/orders', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please scan your table QR code and review your cart before ordering.',
      });
      return;
    }

    const input = parsed.data;

    // Guard against accidental duplicate submissions using idempotency key
    const existingByKey = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.idempotencyKey, input.idempotencyKey))
      .limit(1);

    if (existingByKey[0]) {
      const existingOrder = await fetchFullOrderById(existingByKey[0].id);
      res.status(200).json({ order: existingOrder, duplicate: true });
      return;
    }

    // Validate table and verify cryptographic QR token against DB
    const [table] = await db
      .select()
      .from(restaurantTables)
      .where(eq(restaurantTables.tableCode, input.tableCode.trim()))
      .limit(1);

    if (!table || !table.isActive) {
      res.status(400).json({
        error: 'This table is not valid or currently inactive. Please scan an active table QR code.',
      });
      return;
    }

    const [qr] = await db.select().from(qrCodes).where(eq(qrCodes.tableId, table.id)).limit(1);
    if (!qr || !safeCompareTokens(qr.qrToken, input.qrToken.trim())) {
      res.status(403).json({
        error: 'Table QR verification failed. Please scan your table QR code in the billing section.',
      });
      return;
    }

    // Load authoritative menu prices from DB (never trust client-submitted prices)
    const requestedIds = [...new Set(input.items.map((i) => i.menuItemId))];
    const dbItems = await db
      .select()
      .from(menuItems)
      .where(inArray(menuItems.id, requestedIds));

    const itemMap = new Map(dbItems.map((i) => [i.id, i]));
    const validatedLineItems: {
      menuItemId: number;
      itemName: string;
      unitPriceInr: number;
      quantity: number;
      lineTotalInr: number;
      isVeg: boolean;
    }[] = [];

    let subtotal = 0;
    for (const line of input.items) {
      const item = itemMap.get(line.menuItemId);
      if (!item || !item.isEnabled) {
        res.status(400).json({ error: 'One or more items in your cart are no longer available.' });
        return;
      }
      if (!item.isAvailable) {
        res.status(400).json({ error: `"${item.name}" is currently sold out.` });
        return;
      }
      const lineTotal = roundInr(item.priceInr * line.quantity);
      subtotal = roundInr(subtotal + lineTotal);
      validatedLineItems.push({
        menuItemId: item.id,
        itemName: item.name,
        unitPriceInr: item.priceInr,
        quantity: line.quantity,
        lineTotalInr: lineTotal,
        isVeg: item.isVeg,
      });
    }

    const settings = await getSettingsRow();
    const bill = calculateBill(subtotal, {
      gstEnabled: settings.gstEnabled,
      gstRate: settings.gstRate,
      gstInclusive: settings.gstInclusive,
      serviceChargeEnabled: settings.serviceChargeEnabled,
      serviceChargeRate: settings.serviceChargeRate,
      otherChargeLabel: settings.otherChargeLabel,
      otherChargeAmount: settings.otherChargeAmount,
    });

    // Insert with a temporary unique orderCode, then assign deterministic sequential PV-1001+ using serial id
    const tempCode = `TMP-${crypto.randomBytes(6).toString('hex')}`;

    const [insertedOrder] = await db
      .insert(orders)
      .values({
        orderCode: tempCode,
        idempotencyKey: input.idempotencyKey,
        tableId: table.id,
        tableCode: table.tableCode,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        specialNotes: input.specialNotes.trim(),
        status: 'placed',
        subtotalInr: bill.subtotalInr,
        gstEnabled: bill.gstEnabled,
        gstRate: bill.gstRate,
        gstInclusive: bill.gstInclusive,
        gstAmountInr: bill.gstAmountInr,
        serviceChargeRate: bill.serviceChargeRate,
        serviceChargeInr: bill.serviceChargeInr,
        otherChargeLabel: bill.otherChargeLabel,
        otherChargeInr: bill.otherChargeInr,
        grandTotalInr: bill.grandTotalInr,
        estimatedPrepMinutes: settings.defaultPrepTimeMinutes,
      })
      .returning();

    const orderCode = `PV-${1000 + insertedOrder.id}`;
    const [createdOrder] = await db
      .update(orders)
      .set({ orderCode })
      .where(eq(orders.id, insertedOrder.id))
      .returning();

    for (const line of validatedLineItems) {
      await db.insert(orderItems).values({
        orderId: createdOrder.id,
        menuItemId: line.menuItemId,
        itemName: line.itemName,
        unitPriceInr: line.unitPriceInr,
        quantity: line.quantity,
        lineTotalInr: line.lineTotalInr,
        isVeg: line.isVeg,
      });
    }

    await db.insert(orderStatusHistory).values({
      orderId: createdOrder.id,
      status: 'placed',
      note: 'Order placed from QR menu. Waiting for restaurant approval.',
      changedBy: 'customer',
    });

    const [notif] = await db
      .insert(staffNotifications)
      .values({
        tableId: table.id,
        tableCode: table.tableCode,
        type: 'new_order',
        message: `New order ${orderCode} from ${table.tableName} (${bill.grandTotalInr.toFixed(0)} INR)`,
        isResolved: false,
      })
      .returning();

    const fullOrder = await fetchFullOrderById(createdOrder.id);
    if (fullOrder) {
      broadcastNewOrder(fullOrder);
    }
    if (notif) {
      broadcastStaffNotification(notif);
    }

    res.status(201).json({ order: fullOrder });
  } catch (error) {
    console.error('Failed to place order:', error);
    res.status(500).json({ error: 'Unable to place your order right now. Please try again.' });
  }
});

app.get('/api/public/orders/:orderCode', async (req: Request, res: Response) => {
  try {
    const orderCode = String(req.params['orderCode'] || '').trim().toUpperCase();
    const order = await fetchFullOrderByCode(orderCode);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const settings = await getSettingsRow();
    res.json({ order, settings });
  } catch (error) {
    console.error('Failed to fetch order tracking:', error);
    res.status(500).json({ error: 'Unable to load order status.' });
  }
});

const callStaffSchema = z.object({
  tableCode: z.string().min(1).max(20),
  message: z.string().max(240).optional(),
});

app.post('/api/public/call-staff', async (req: Request, res: Response) => {
  try {
    const parsed = callStaffSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid table information.' });
      return;
    }
    const { tableCode, message } = parsed.data;
    const [table] = await db
      .select()
      .from(restaurantTables)
      .where(eq(restaurantTables.tableCode, tableCode.trim()))
      .limit(1);

    const label = table?.tableName || `Table ${tableCode}`;
    const [alert] = await db
      .insert(staffNotifications)
      .values({
        tableId: table?.id ?? null,
        tableCode: tableCode.trim(),
        type: 'call_staff',
        message: message?.trim() || `${label} — Customer Needs Assistance`,
        isResolved: false,
      })
      .returning();

    broadcastStaffNotification(alert);
    res.status(201).json({ notification: alert });
  } catch (error) {
    console.error('Call staff error:', error);
    res.status(500).json({ error: 'Unable to alert staff right now.' });
  }
});

const pushSubSchema = z.object({
  orderCode: z.string().min(3).max(40),
  endpoint: z.string().min(1).max(600),
  p256dh: z.string().max(300).optional().default(''),
  auth: z.string().max(300).optional().default(''),
  permissionState: z.string().max(30).optional().default('granted'),
});

app.post('/api/public/push-subscriptions', async (req: Request, res: Response) => {
  try {
    const parsed = pushSubSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid notification subscription.' });
      return;
    }
    const [saved] = await db
      .insert(customerPushSubscriptions)
      .values({
        orderCode: parsed.data.orderCode.toUpperCase(),
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.p256dh,
        auth: parsed.data.auth,
        permissionState: parsed.data.permissionState,
      })
      .returning();
    res.status(201).json({ subscription: saved });
  } catch (error) {
    console.error('Push subscription error:', error);
    res.status(500).json({ error: 'Unable to save notification preference.' });
  }
});

// =====================================================================
// ADMIN AUTH & DASHBOARD ENDPOINTS (ALL PROTECTED BY requireAdmin)
// =====================================================================
app.get('/api/admin/me', requireAdmin, async (req: AuthRequest, res: Response) => {
  res.json({ admin: req.adminRecord });
});

app.get('/api/admin/overview', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const todayOrders = allOrders.filter((o) => new Date(o.createdAt) >= startOfToday);
    const activeNotifications = await db
      .select()
      .from(staffNotifications)
      .where(eq(staffNotifications.isResolved, false))
      .orderBy(desc(staffNotifications.createdAt));

    const counts = {
      totalToday: todayOrders.length,
      pending: allOrders.filter((o) => o.status === 'placed').length,
      accepted: allOrders.filter((o) => o.status === 'accepted').length,
      preparing: allOrders.filter((o) => o.status === 'preparing').length,
      ready: allOrders.filter((o) => o.status === 'ready').length,
      completed: todayOrders.filter((o) => o.status === 'completed').length,
      rejected: todayOrders.filter((o) => o.status === 'rejected').length,
      revenueToday: roundInr(
        todayOrders
          .filter((o) => o.status !== 'rejected')
          .reduce((acc, o) => acc + Number(o.grandTotalInr || 0), 0),
      ),
    };

    res.json({ counts, notifications: activeNotifications });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard overview.' });
  }
});

app.get('/api/admin/orders', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query['page']) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query['limit']) || 10));
    const statusFilter = String(req.query['status'] || 'all').trim();
    const tableFilter = String(req.query['table'] || '').trim();
    const search = String(req.query['search'] || '').trim();
    const assignedOnly = String(req.query['assignedToMe'] || '') === 'true';

    const conditions = [];

    if (statusFilter === 'active') {
      conditions.push(inArray(orders.status, ['placed', 'accepted', 'preparing', 'ready']));
    } else if (
      ['placed', 'accepted', 'preparing', 'ready', 'completed', 'rejected'].includes(statusFilter)
    ) {
      conditions.push(eq(orders.status, statusFilter));
    }

    if (tableFilter) {
      const normalizedTable = tableFilter.replace(/^table\s*/i, '').trim();
      conditions.push(ilike(orders.tableCode, `%${normalizedTable}%`));
    }

    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(orders.orderCode, pattern),
          ilike(orders.tableCode, pattern),
          ilike(orders.customerName, pattern),
          ilike(orders.assignedToName, pattern),
        ),
      );
    }

    if (assignedOnly && req.adminRecord) {
      conditions.push(eq(orders.assignedToAdminId, req.adminRecord.id));
    } else if (req.adminRecord?.role === 'staff' && String(req.query['scope'] || '') !== 'all') {
      // Staff default view shows orders assigned to them when scope != all
      if (String(req.query['scope'] || '') === 'mine') {
        conditions.push(eq(orders.assignedToAdminId, req.adminRecord.id));
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count: totalCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(whereClause);

    const total = Number(totalCount) || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    const orderRows = await db
      .select()
      .from(orders)
      .where(whereClause)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset);

    const ids = orderRows.map((o) => o.id);
    const itemRows =
      ids.length > 0
        ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids)).orderBy(asc(orderItems.id))
        : [];
    const itemsByOrder = new Map<number, typeof itemRows>();
    for (const item of itemRows) {
      const list = itemsByOrder.get(item.orderId) || [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    res.json({
      orders: orderRows.map((o) => ({
        ...o,
        items: itemsByOrder.get(o.id) || [],
      })),
      total,
      page: safePage,
      limit,
      totalPages,
    });
  } catch (error) {
    console.error('Admin orders fetch failed:', error);
    res.status(500).json({ error: 'Unable to load live orders.' });
  }
});

const orderActionSchema = z.object({
  action: z.enum([
    'accept',
    'reject',
    'start_preparation',
    'mark_ready',
    'complete',
    'update_timer',
    'assign',
  ]),
  estimatedPrepMinutes: z.number().int().min(1).max(180).optional(),
  addMinutes: z.number().int().min(-30).max(60).optional(),
  pauseTimer: z.boolean().optional(),
  rejectionReason: z.string().max(240).optional(),
  assignedToAdminId: z.number().int().positive().nullable().optional(),
});

app.post('/api/admin/orders/:id/action', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }

    const parsed = orderActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order action.' });
      return;
    }

    const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const now = new Date();
    const actor = req.adminRecord?.email || 'admin';
    const { action, estimatedPrepMinutes, addMinutes, pauseTimer, rejectionReason, assignedToAdminId } = parsed.data;

    let patch: Partial<typeof orders.$inferInsert> = { updatedAt: now };
    let historyStatus = order.status;
    let historyNote = '';

    switch (action) {
      case 'accept': {
        const mins = estimatedPrepMinutes ?? order.estimatedPrepMinutes ?? 20;
        patch = {
          ...patch,
          status: 'accepted',
          acceptedAt: now,
          estimatedPrepMinutes: mins,
          prepTimerPaused: false,
          prepRemainingSeconds: mins * 60,
          prepExpectedReadyAt: new Date(now.getTime() + mins * 60 * 1000),
        };
        historyStatus = 'accepted';
        historyNote = `Order accepted. Estimated preparation time: ${mins} minutes.`;
        break;
      }
      case 'reject': {
        patch = {
          ...patch,
          status: 'rejected',
          rejectedAt: now,
          rejectionReason: rejectionReason?.trim() || 'Item unavailable or kitchen closed.',
          prepTimerPaused: true,
        };
        historyStatus = 'rejected';
        historyNote = patch.rejectionReason || 'Order rejected by cafe.';
        break;
      }
      case 'start_preparation': {
        const mins = estimatedPrepMinutes ?? order.estimatedPrepMinutes ?? 20;
        const remaining =
          order.prepRemainingSeconds && order.prepRemainingSeconds > 0
            ? order.prepRemainingSeconds
            : mins * 60;
        patch = {
          ...patch,
          status: 'preparing',
          acceptedAt: order.acceptedAt || now,
          prepStartedAt: order.prepStartedAt || now,
          estimatedPrepMinutes: mins,
          prepTimerPaused: false,
          prepRemainingSeconds: remaining,
          prepExpectedReadyAt: new Date(now.getTime() + remaining * 1000),
        };
        historyStatus = 'preparing';
        historyNote = 'Kitchen has started preparing your food.';
        break;
      }
      case 'update_timer': {
        if (typeof pauseTimer === 'boolean') {
          if (pauseTimer) {
            const remaining = order.prepExpectedReadyAt
              ? Math.max(0, Math.round((new Date(order.prepExpectedReadyAt).getTime() - now.getTime()) / 1000))
              : order.prepRemainingSeconds ?? order.estimatedPrepMinutes * 60;
            patch = {
              ...patch,
              prepTimerPaused: true,
              prepRemainingSeconds: remaining,
              prepExpectedReadyAt: null,
            };
            historyNote = 'Preparation timer paused.';
          } else {
            const remaining = Math.max(60, order.prepRemainingSeconds ?? order.estimatedPrepMinutes * 60);
            patch = {
              ...patch,
              prepTimerPaused: false,
              prepRemainingSeconds: remaining,
              prepExpectedReadyAt: new Date(now.getTime() + remaining * 1000),
            };
            historyNote = 'Preparation timer resumed.';
          }
        } else if (typeof addMinutes === 'number' && addMinutes !== 0) {
          const baseRemaining = order.prepTimerPaused
            ? order.prepRemainingSeconds ?? order.estimatedPrepMinutes * 60
            : order.prepExpectedReadyAt
              ? Math.max(0, Math.round((new Date(order.prepExpectedReadyAt).getTime() - now.getTime()) / 1000))
              : order.estimatedPrepMinutes * 60;
          const nextRemaining = Math.max(60, baseRemaining + addMinutes * 60);
          const nextEstimate = Math.max(1, order.estimatedPrepMinutes + addMinutes);
          patch = {
            ...patch,
            estimatedPrepMinutes: nextEstimate,
            prepRemainingSeconds: nextRemaining,
            prepExpectedReadyAt: order.prepTimerPaused
              ? null
              : new Date(now.getTime() + nextRemaining * 1000),
          };
          historyNote = `Preparation time updated by ${addMinutes > 0 ? `+${addMinutes}` : addMinutes} minutes.`;
        } else if (typeof estimatedPrepMinutes === 'number') {
          const nextRemaining = estimatedPrepMinutes * 60;
          patch = {
            ...patch,
            estimatedPrepMinutes,
            prepRemainingSeconds: nextRemaining,
            prepExpectedReadyAt: order.prepTimerPaused
              ? null
              : new Date(now.getTime() + nextRemaining * 1000),
          };
          historyNote = `Estimated preparation time set to ${estimatedPrepMinutes} minutes.`;
        }
        break;
      }
      case 'mark_ready': {
        patch = {
          ...patch,
          status: 'ready',
          readyAt: now,
          prepTimerPaused: true,
          prepRemainingSeconds: 0,
          prepExpectedReadyAt: null,
        };
        historyStatus = 'ready';
        historyNote =
          'Great News! Your Pune Vibes order is ready. Please collect your order or wait for restaurant staff.';
        break;
      }
      case 'complete': {
        patch = {
          ...patch,
          status: 'completed',
          completedAt: now,
          readyAt: order.readyAt || now,
          prepTimerPaused: true,
          prepRemainingSeconds: 0,
          prepExpectedReadyAt: null,
        };
        historyStatus = 'completed';
        historyNote = 'Order served and completed. Thank you for visiting Pune Vibes!';
        break;
      }
      case 'assign': {
        if (req.adminRecord?.role !== 'owner' && req.adminRecord?.role !== 'manager') {
          res.status(403).json({ error: 'Only Admin Owner or Manager can assign orders to staff.' });
          return;
        }
        if (!assignedToAdminId) {
          patch = {
            ...patch,
            assignedToAdminId: null,
            assignedToName: '',
            assignedToEmail: '',
          };
          historyNote = 'Order unassigned from staff member.';
        } else {
          const [staff] = await db
            .select()
            .from(admins)
            .where(eq(admins.id, assignedToAdminId))
            .limit(1);
          if (!staff || !staff.isActive) {
            res.status(400).json({ error: 'Selected staff member is not active.' });
            return;
          }
          patch = {
            ...patch,
            assignedToAdminId: staff.id,
            assignedToName: staff.displayName,
            assignedToEmail: staff.email,
          };
          historyNote = `Order assigned to ${staff.displayName}.`;
        }
        break;
      }
    }

    await db.update(orders).set(patch).where(eq(orders.id, id));
    if (historyNote) {
      await db.insert(orderStatusHistory).values({
        orderId: id,
        status: historyStatus,
        note: historyNote,
        changedBy: actor,
      });
    }

    const updatedOrder = await fetchFullOrderById(id);
    if (updatedOrder) {
      broadcastOrderUpdate(updatedOrder);
    }

    res.json({ order: updatedOrder });
  } catch (error) {
    console.error('Order action failed:', error);
    res.status(500).json({ error: 'Unable to update order status.' });
  }
});

// Staff Notifications
app.get('/api/admin/notifications', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(staffNotifications)
      .orderBy(desc(staffNotifications.createdAt))
      .limit(100);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Fetch notifications error:', error);
    res.status(500).json({ error: 'Unable to fetch staff notifications.' });
  }
});

app.post('/api/admin/notifications/:id/resolve', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const [updated] = await db
      .update(staffNotifications)
      .set({
        isResolved: true,
        resolvedBy: req.adminRecord?.email || 'admin',
        resolvedAt: new Date(),
      })
      .where(eq(staffNotifications.id, id))
      .returning();
    res.json({ notification: updated });
  } catch (error) {
    console.error('Resolve notification error:', error);
    res.status(500).json({ error: 'Unable to resolve notification.' });
  }
});

// =====================================================================
// ADMIN MENU & CATEGORIES CRUD (Owner / Manager Account Center)
// =====================================================================
app.get('/api/admin/menu', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const cats = await db
      .select()
      .from(menuCategories)
      .orderBy(asc(menuCategories.sortOrder), asc(menuCategories.pageNumber));
    const items = await db
      .select()
      .from(menuItems)
      .orderBy(asc(menuItems.sortOrder), asc(menuItems.id));
    res.json({ categories: cats, items });
  } catch (error) {
    console.error('Admin menu load error:', error);
    res.status(500).json({ error: 'Unable to load menu management data.' });
  }
});

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  subtitle: z.string().max(180).optional().default(''),
  pageNumber: z.number().int().min(2).max(50).optional().default(2),
  heroImageUrl: z.string().max(2_500_000).optional().default(''),
  sortOrder: z.number().int().min(1).max(100).optional().default(1),
  isActive: z.boolean().optional().default(true),
});

app.post('/api/admin/categories', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success || !isSafeImageUrl(parsed.data.heroImageUrl)) {
      res.status(400).json({ error: 'Invalid category fields.' });
      return;
    }
    const slug =
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '-' +
      crypto.randomBytes(2).toString('hex');

    const [created] = await db
      .insert(menuCategories)
      .values({ ...parsed.data, slug })
      .returning();
    broadcastMenuUpdated();
    res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Unable to create menu category.' });
  }
});

app.put('/api/admin/categories/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success || (parsed.data.heroImageUrl && !isSafeImageUrl(parsed.data.heroImageUrl))) {
      res.status(400).json({ error: 'Invalid category update fields.' });
      return;
    }
    const [updated] = await db
      .update(menuCategories)
      .set(parsed.data)
      .where(eq(menuCategories.id, id))
      .returning();
    broadcastMenuUpdated();
    res.json({ category: updated });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Unable to update menu category.' });
  }
});

app.delete('/api/admin/categories/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(menuCategories).where(eq(menuCategories.id, id));
    broadcastMenuUpdated();
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Unable to delete menu category.' });
  }
});

const menuItemSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().min(2).max(120),
  description: z.string().max(400).optional().default(''),
  priceInr: z.number().min(0).max(50000),
  imageUrl: z.string().max(3_500_000).optional().default(''),
  isVeg: z.boolean().optional().default(true),
  isAvailable: z.boolean().optional().default(true),
  isEnabled: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(1).max(200).optional().default(1),
});

app.post('/api/admin/menu-items', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = menuItemSchema.safeParse(req.body);
    if (!parsed.success || !isSafeImageUrl(parsed.data.imageUrl)) {
      res.status(400).json({ error: 'Invalid menu item data.' });
      return;
    }
    const [created] = await db.insert(menuItems).values(parsed.data).returning();
    broadcastMenuUpdated();
    res.status(201).json({ item: created });
  } catch (error) {
    console.error('Create menu item error:', error);
    res.status(500).json({ error: 'Unable to add menu item.' });
  }
});

app.put('/api/admin/menu-items/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const parsed = menuItemSchema.partial().safeParse(req.body);
    if (!parsed.success || (parsed.data.imageUrl && !isSafeImageUrl(parsed.data.imageUrl))) {
      res.status(400).json({ error: 'Invalid menu item update.' });
      return;
    }
    const [updated] = await db
      .update(menuItems)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(menuItems.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    broadcastMenuUpdated();
    res.json({ item: updated });
  } catch (error) {
    console.error('Update menu item error:', error);
    res.status(500).json({ error: 'Unable to update menu item.' });
  }
});

app.delete('/api/admin/menu-items/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(menuItems).where(eq(menuItems.id, id));
    broadcastMenuUpdated();
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete menu item error:', error);
    res.status(500).json({ error: 'Unable to delete menu item.' });
  }
});

// =====================================================================
// ADMIN TABLES & QR MANAGEMENT (Private — Owner / Manager Account Center)
// =====================================================================
app.get('/api/admin/tables', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(getOrigin(req));
    const tableRows = await db
      .select()
      .from(restaurantTables)
      .orderBy(asc(restaurantTables.tableCode));
    const qrRows = await db.select().from(qrCodes);
    const qrByTable = new Map(qrRows.map((q) => [q.tableId, q]));

    res.json({
      tables: tableRows.map((t) => ({
        ...t,
        qrCode: qrByTable.get(t.id) || null,
      })),
    });
  } catch (error) {
    console.error('Admin tables load error:', error);
    res.status(500).json({ error: 'Unable to load tables.' });
  }
});

const tableSchema = z.object({
  tableCode: z
    .string()
    .min(1)
    .max(20)
    .transform((v) => v.trim().toUpperCase()),
  tableName: z.string().min(1).max(60),
  seatingCapacity: z.number().int().min(1).max(30).optional().default(4),
  zone: z.string().max(60).optional().default('Main Lounge'),
  isActive: z.boolean().optional().default(true),
});

app.post('/api/admin/tables', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = tableSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid table details.' });
      return;
    }

    const origin = getOrigin(req);
    const [created] = await db.insert(restaurantTables).values(parsed.data).returning();
    const qrToken = crypto.randomBytes(12).toString('hex');
    const targetUrl = `${origin}/menu?table=${encodeURIComponent(created.tableCode)}&t=${qrToken}`;
    const qrDataUrl = await generateQrDataUrl(targetUrl);

    const [qr] = await db
      .insert(qrCodes)
      .values({
        tableId: created.id,
        targetUrl,
        qrToken,
        qrDataUrl,
      })
      .returning();

    res.status(201).json({ table: { ...created, qrCode: qr } });
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'A table with that number/code already exists.' });
      return;
    }
    console.error('Create table error:', error);
    res.status(500).json({ error: 'Unable to create table.' });
  }
});

app.put('/api/admin/tables/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const parsed = tableSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid table update details.' });
      return;
    }

    const [updated] = await db
      .update(restaurantTables)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(restaurantTables.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Table not found.' });
      return;
    }

    // Keep QR target URL synced if table code changed
    let [qr] = await db.select().from(qrCodes).where(eq(qrCodes.tableId, id)).limit(1);
    if (qr && parsed.data.tableCode) {
      const origin = getOrigin(req);
      const targetUrl = `${origin}/menu?table=${encodeURIComponent(updated.tableCode)}&t=${qr.qrToken}`;
      const qrDataUrl = await generateQrDataUrl(targetUrl);
      const [updatedQr] = await db
        .update(qrCodes)
        .set({ targetUrl, qrDataUrl, updatedAt: new Date() })
        .where(eq(qrCodes.id, qr.id))
        .returning();
      qr = updatedQr;
    }

    res.json({ table: { ...updated, qrCode: qr || null } });
  } catch (error) {
    console.error('Update table error:', error);
    res.status(500).json({ error: 'Unable to update table.' });
  }
});

app.post('/api/admin/tables/:id/regenerate-qr', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const [table] = await db
      .select()
      .from(restaurantTables)
      .where(eq(restaurantTables.id, id))
      .limit(1);
    if (!table) {
      res.status(404).json({ error: 'Table not found.' });
      return;
    }
    const origin = getOrigin(req);
    const qrToken = crypto.randomBytes(12).toString('hex');
    const targetUrl = `${origin}/menu?table=${encodeURIComponent(table.tableCode)}&t=${qrToken}`;
    const qrDataUrl = await generateQrDataUrl(targetUrl);

    const [qr] = await db
      .insert(qrCodes)
      .values({ tableId: table.id, targetUrl, qrToken, qrDataUrl })
      .onConflictDoUpdate({
        target: qrCodes.tableId,
        set: { targetUrl, qrToken, qrDataUrl, updatedAt: new Date() },
      })
      .returning();

    res.json({ table: { ...table, qrCode: qr } });
  } catch (error) {
    console.error('Regenerate QR error:', error);
    res.status(500).json({ error: 'Unable to regenerate QR code.' });
  }
});

app.delete('/api/admin/tables/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(restaurantTables).where(eq(restaurantTables.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete table error:', error);
    res.status(500).json({ error: 'Unable to delete table.' });
  }
});

// =====================================================================
// ADMIN SETTINGS, AUTHORIZED TEAM & STAFF MANAGEMENT
// =====================================================================
app.get('/api/admin/settings', requireOwnerOrManager, async (_req: AuthRequest, res: Response) => {
  try {
    const settings = await getSettingsRow();
    const adminUsers = await db.select().from(admins).orderBy(asc(admins.id));
    res.json({ settings, admins: adminUsers });
  } catch (error) {
    console.error('Load admin settings error:', error);
    res.status(500).json({ error: 'Unable to load settings.' });
  }
});

const settingsSchema = z.object({
  restaurantName: z.string().min(2).max(100),
  tagline: z.string().max(180).optional().default(''),
  logoUrl: z.string().max(3_500_000).optional().default(''),
  contactNumber: z.string().max(40).optional().default(''),
  email: z.string().max(120).optional().default(''),
  address: z.string().max(300).optional().default(''),
  gstin: z.string().max(40).optional().default(''),
  currency: z.string().max(10).optional().default('INR'),
  gstEnabled: z.boolean(),
  gstRate: z.number().min(0).max(50),
  gstInclusive: z.boolean(),
  serviceChargeEnabled: z.boolean(),
  serviceChargeRate: z.number().min(0).max(30),
  otherChargeLabel: z.string().max(80).optional().default(''),
  otherChargeAmount: z.number().min(0).max(5000).optional().default(0),
  defaultPrepTimeMinutes: z.number().int().min(1).max(180),
  notificationsEnabled: z.boolean(),
});

app.put('/api/admin/settings', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success || !isSafeImageUrl(parsed.data.logoUrl)) {
      res.status(400).json({ error: 'Invalid settings values.' });
      return;
    }

    const current = await getSettingsRow();
    const [updated] = await db
      .update(restaurantSettings)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(restaurantSettings.id, current.id))
      .returning();

    broadcastSettingsUpdated(updated);
    res.json({ settings: updated });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Unable to save restaurant settings.' });
  }
});

// List team members (used by Home order assignment dropdown & Staff page)
app.get('/api/admin/team', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const members = await db.select().from(admins).orderBy(asc(admins.id));
    const activeOrders = await db
      .select({
        assignedToAdminId: orders.assignedToAdminId,
        status: orders.status,
      })
      .from(orders)
      .where(inArray(orders.status, ['placed', 'accepted', 'preparing', 'ready']));

    const countByAdmin = new Map<number, number>();
    for (const row of activeOrders) {
      if (row.assignedToAdminId) {
        countByAdmin.set(
          row.assignedToAdminId,
          (countByAdmin.get(row.assignedToAdminId) || 0) + 1,
        );
      }
    }

    res.json({
      team: members.map((m) => ({
        id: m.id,
        uid: m.uid,
        email: m.email,
        displayName: m.displayName,
        role: m.role,
        isActive: m.isActive,
        createdAt: m.createdAt,
        activeOrderCount: countByAdmin.get(m.id) || 0,
      })),
    });
  } catch (error) {
    console.error('Load team error:', error);
    res.status(500).json({ error: 'Unable to load team roster.' });
  }
});

const addAdminSchema = z.object({
  email: z.string().email().max(160),
  displayName: z.string().min(2).max(80),
  role: z.enum(['manager', 'staff']).optional().default('staff'),
});

app.post('/api/admin/team', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = addAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid email and display name.' });
      return;
    }
    if (parsed.data.role === 'manager' && req.adminRecord?.role !== 'owner') {
      res.status(403).json({ error: 'Only the cafe owner can authorize manager accounts.' });
      return;
    }
    const email = parsed.data.email.toLowerCase().trim();
    const [created] = await db
      .insert(admins)
      .values({
        email,
        displayName: parsed.data.displayName.trim(),
        role: parsed.data.role,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: admins.email,
        set: {
          displayName: parsed.data.displayName.trim(),
          role: parsed.data.role,
          isActive: true,
        },
      })
      .returning();
    res.status(201).json({ admin: created });
  } catch (error) {
    console.error('Add admin error:', error);
    res.status(500).json({ error: 'Unable to create account.' });
  }
});

const updateAdminSchema = z.object({
  displayName: z.string().min(2).max(80).optional(),
  role: z.enum(['manager', 'staff']).optional(),
  isActive: z.boolean().optional(),
});

app.put('/api/admin/team/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const parsed = updateAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid account update.' });
      return;
    }
    const [target] = await db.select().from(admins).where(eq(admins.id, id)).limit(1);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (target.role === 'owner' && id !== req.adminRecord?.id) {
      res.status(403).json({ error: 'Owner account cannot be modified by another user.' });
      return;
    }
    if (parsed.data.role === 'manager' && req.adminRecord?.role !== 'owner') {
      res.status(403).json({ error: 'Only the cafe owner can assign manager role.' });
      return;
    }
    const [updated] = await db
      .update(admins)
      .set(parsed.data)
      .where(eq(admins.id, id))
      .returning();
    res.json({ admin: updated });
  } catch (error) {
    console.error('Update team error:', error);
    res.status(500).json({ error: 'Unable to update staff account.' });
  }
});

app.delete('/api/admin/team/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (id === req.adminRecord?.id) {
      res.status(400).json({ error: 'You cannot remove your own account.' });
      return;
    }
    const [target] = await db.select().from(admins).where(eq(admins.id, id)).limit(1);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (target.role === 'owner') {
      res.status(403).json({ error: 'Owner account cannot be removed.' });
      return;
    }
    if (target.role === 'manager' && req.adminRecord?.role !== 'owner') {
      res.status(403).json({ error: 'Only the cafe owner can remove manager accounts.' });
      return;
    }
    await db.delete(admins).where(eq(admins.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete admin error:', error);
    res.status(500).json({ error: 'Unable to remove account.' });
  }
});

// =====================================================================
// STAFF TASKS CRUD
// =====================================================================
app.get('/api/admin/tasks', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const rows =
      req.adminRecord?.role === 'staff'
        ? await db
            .select()
            .from(staffTasks)
            .where(eq(staffTasks.assignedToAdminId, req.adminRecord.id))
            .orderBy(desc(staffTasks.createdAt))
        : await db.select().from(staffTasks).orderBy(desc(staffTasks.createdAt)).limit(100);
    res.json({ tasks: rows });
  } catch (error) {
    console.error('Fetch tasks error:', error);
    res.status(500).json({ error: 'Unable to load staff tasks.' });
  }
});

const createTaskSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional().default(''),
  assignedToAdminId: z.number().int().positive(),
  orderCode: z.string().max(40).optional().default(''),
  tableCode: z.string().max(20).optional().default(''),
});

app.post('/api/admin/tasks', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid task details.' });
      return;
    }
    const [staff] = await db
      .select()
      .from(admins)
      .where(eq(admins.id, parsed.data.assignedToAdminId))
      .limit(1);
    if (!staff) {
      res.status(404).json({ error: 'Assigned staff member not found.' });
      return;
    }
    const [created] = await db
      .insert(staffTasks)
      .values({
        title: parsed.data.title.trim(),
        description: parsed.data.description.trim(),
        assignedToAdminId: staff.id,
        assignedToName: staff.displayName,
        orderCode: parsed.data.orderCode.trim(),
        tableCode: parsed.data.tableCode.trim(),
        status: 'pending',
        createdBy: req.adminRecord?.email || 'admin',
      })
      .returning();
    res.status(201).json({ task: created });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Unable to create task.' });
  }
});

const updateTaskSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed']),
});

app.put('/api/admin/tasks/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid task status.' });
      return;
    }
    const [task] = await db.select().from(staffTasks).where(eq(staffTasks.id, id)).limit(1);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (req.adminRecord?.role === 'staff' && task.assignedToAdminId !== req.adminRecord.id) {
      res.status(403).json({ error: 'You can only update your own assigned tasks.' });
      return;
    }
    const [updated] = await db
      .update(staffTasks)
      .set({
        status: parsed.data.status,
        completedAt: parsed.data.status === 'completed' ? new Date() : null,
      })
      .where(eq(staffTasks.id, id))
      .returning();
    res.json({ task: updated });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Unable to update task.' });
  }
});

app.delete('/api/admin/tasks/:id', requireOwnerOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(staffTasks).where(eq(staffTasks.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Unable to delete task.' });
  }
});

// =====================================================================
// FRONTEND SERVING (VITE DEV MIDDLEWARE / DIST)
// =====================================================================
const PORT = Number(process.env['PORT'] || 3000);

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PUNE VIBES server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
