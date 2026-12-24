import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull().default('Cafe Admin'),
  role: text('role').notNull().default('manager'), // 'owner' | 'manager' | 'staff'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const restaurantSettings = pgTable('restaurant_settings', {
  id: serial('id').primaryKey(),
  restaurantName: text('restaurant_name').notNull().default('PUNE VIBES'),
  tagline: text('tagline').notNull().default('Scan. Order. Enjoy the Vibes.'),
  logoUrl: text('logo_url').notNull().default(''),
  contactNumber: text('contact_number').notNull().default('+91 98220 45102'),
  email: text('email').notNull().default('hello@punevibes.cafe'),
  address: text('address').notNull().default('Lane 6, Koregaon Park, Pune, Maharashtra 411001'),
  gstin: text('gstin').notNull().default(''),
  currency: text('currency').notNull().default('INR'),
  gstEnabled: boolean('gst_enabled').notNull().default(true),
  gstRate: doublePrecision('gst_rate').notNull().default(5),
  gstInclusive: boolean('gst_inclusive').notNull().default(false),
  serviceChargeEnabled: boolean('service_charge_enabled').notNull().default(false),
  serviceChargeRate: doublePrecision('service_charge_rate').notNull().default(5),
  otherChargeLabel: text('other_charge_label').notNull().default(''),
  otherChargeAmount: doublePrecision('other_charge_amount').notNull().default(0),
  defaultPrepTimeMinutes: integer('default_prep_time_minutes').notNull().default(20),
  notificationsEnabled: boolean('notifications_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const menuCategories = pgTable('menu_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  pageNumber: integer('page_number').notNull().default(2),
  heroImageUrl: text('hero_image_url').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(1),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const menuItems = pgTable('menu_items', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => menuCategories.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  priceInr: doublePrecision('price_inr').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  isVeg: boolean('is_veg').notNull().default(true),
  isAvailable: boolean('is_available').notNull().default(true),
  isEnabled: boolean('is_enabled').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const restaurantTables = pgTable('restaurant_tables', {
  id: serial('id').primaryKey(),
  tableCode: text('table_code').notNull().unique(), // e.g. '01', '02'
  tableName: text('table_name').notNull(), // e.g. 'Table 01'
  seatingCapacity: integer('seating_capacity').notNull().default(4),
  zone: text('zone').notNull().default('Main Lounge'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qrCodes = pgTable('qr_codes', {
  id: serial('id').primaryKey(),
  tableId: integer('table_id')
    .references(() => restaurantTables.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  targetUrl: text('target_url').notNull(),
  qrToken: text('qr_token').notNull().unique(),
  qrDataUrl: text('qr_data_url').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(), // e.g. 'PV-1001'
  idempotencyKey: text('idempotency_key').notNull().unique(),
  tableId: integer('table_id')
    .references(() => restaurantTables.id, { onDelete: 'set null' }),
  tableCode: text('table_code').notNull(),
  customerName: text('customer_name').notNull().default(''),
  customerPhone: text('customer_phone').notNull().default(''),
  specialNotes: text('special_notes').notNull().default(''),
  status: text('status').notNull().default('placed'), // placed | accepted | preparing | ready | completed | rejected
  subtotalInr: doublePrecision('subtotal_inr').notNull(),
  gstEnabled: boolean('gst_enabled').notNull().default(true),
  gstRate: doublePrecision('gst_rate').notNull().default(5),
  gstInclusive: boolean('gst_inclusive').notNull().default(false),
  gstAmountInr: doublePrecision('gst_amount_inr').notNull().default(0),
  serviceChargeRate: doublePrecision('service_charge_rate').notNull().default(0),
  serviceChargeInr: doublePrecision('service_charge_inr').notNull().default(0),
  otherChargeLabel: text('other_charge_label').notNull().default(''),
  otherChargeInr: doublePrecision('other_charge_inr').notNull().default(0),
  grandTotalInr: doublePrecision('grand_total_inr').notNull(),
  estimatedPrepMinutes: integer('estimated_prep_minutes').notNull().default(20),
  acceptedAt: timestamp('accepted_at'),
  prepStartedAt: timestamp('prep_started_at'),
  prepTimerPaused: boolean('prep_timer_paused').notNull().default(false),
  prepRemainingSeconds: integer('prep_remaining_seconds'),
  prepExpectedReadyAt: timestamp('prep_expected_ready_at'),
  readyAt: timestamp('ready_at'),
  completedAt: timestamp('completed_at'),
  rejectedAt: timestamp('rejected_at'),
  rejectionReason: text('rejection_reason').notNull().default(''),
  assignedToAdminId: integer('assigned_to_admin_id').references(() => admins.id, { onDelete: 'set null' }),
  assignedToName: text('assigned_to_name').notNull().default(''),
  assignedToEmail: text('assigned_to_email').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  menuItemId: integer('menu_item_id')
    .references(() => menuItems.id, { onDelete: 'set null' }),
  itemName: text('item_name').notNull(),
  unitPriceInr: doublePrecision('unit_price_inr').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotalInr: doublePrecision('line_total_inr').notNull(),
  isVeg: boolean('is_veg').notNull().default(true),
});

export const orderStatusHistory = pgTable('order_status_history', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull(),
  note: text('note').notNull().default(''),
  changedBy: text('changed_by').notNull().default('system'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customerPushSubscriptions = pgTable('customer_push_subscriptions', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull(),
  endpoint: text('endpoint').notNull(),
  p256dh: text('p256dh').notNull().default(''),
  auth: text('auth').notNull().default(''),
  permissionState: text('permission_state').notNull().default('granted'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const staffNotifications = pgTable('staff_notifications', {
  id: serial('id').primaryKey(),
  tableId: integer('table_id')
    .references(() => restaurantTables.id, { onDelete: 'set null' }),
  tableCode: text('table_code').notNull(),
  type: text('type').notNull().default('call_staff'), // 'call_staff' | 'new_order' | 'system'
  message: text('message').notNull(),
  isResolved: boolean('is_resolved').notNull().default(false),
  resolvedBy: text('resolved_by').notNull().default(''),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const staffTasks = pgTable('staff_tasks', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  assignedToAdminId: integer('assigned_to_admin_id')
    .references(() => admins.id, { onDelete: 'cascade' })
    .notNull(),
  assignedToName: text('assigned_to_name').notNull().default(''),
  orderCode: text('order_code').notNull().default(''),
  tableCode: text('table_code').notNull().default(''),
  status: text('status').notNull().default('pending'), // 'pending' | 'in_progress' | 'completed'
  createdBy: text('created_by').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const menuCategoriesRelations = relations(menuCategories, ({ many }) => ({
  items: many(menuItems),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
  category: one(menuCategories, {
    fields: [menuItems.categoryId],
    references: [menuCategories.id],
  }),
}));

export const restaurantTablesRelations = relations(restaurantTables, ({ one, many }) => ({
  qrCode: one(qrCodes, {
    fields: [restaurantTables.id],
    references: [qrCodes.tableId],
  }),
  orders: many(orders),
}));

export const qrCodesRelations = relations(qrCodes, ({ one }) => ({
  table: one(restaurantTables, {
    fields: [qrCodes.tableId],
    references: [restaurantTables.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  table: one(restaurantTables, {
    fields: [orders.tableId],
    references: [restaurantTables.id],
  }),
  items: many(orderItems),
  history: many(orderStatusHistory),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, {
    fields: [orderStatusHistory.orderId],
    references: [orders.id],
  }),
}));
