import type { Response } from 'express';

interface SseClient {
  id: string;
  res: Response;
  channel: 'admin' | 'customer' | 'public';
  orderCode?: string;
}

const clients = new Map<string, SseClient>();

export function registerSseClient(client: SseClient) {
  clients.set(client.id, client);
  client.res.write(`event: connected\ndata: ${JSON.stringify({ id: client.id, ok: true })}\n\n`);
}

export function unregisterSseClient(id: string) {
  clients.delete(id);
}

export function broadcastEvent(
  eventName: string,
  payload: unknown,
  filter?: { channel?: 'admin' | 'customer' | 'public'; orderCode?: string },
) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [id, client] of clients.entries()) {
    try {
      if (filter?.channel && client.channel !== filter.channel) continue;
      if (filter?.orderCode && client.orderCode !== filter.orderCode) continue;
      client.res.write(data);
    } catch {
      clients.delete(id);
    }
  }
}

export function broadcastOrderUpdate(orderPayload: { orderCode: string; [key: string]: unknown }) {
  broadcastEvent('order:updated', orderPayload, { channel: 'admin' });
  broadcastEvent('order:updated', orderPayload, {
    channel: 'customer',
    orderCode: orderPayload.orderCode,
  });
}

export function broadcastNewOrder(orderPayload: unknown) {
  broadcastEvent('order:created', orderPayload, { channel: 'admin' });
}

export function broadcastStaffNotification(notificationPayload: unknown) {
  broadcastEvent('staff:alert', notificationPayload, { channel: 'admin' });
}

export function broadcastMenuUpdated() {
  broadcastEvent('menu:updated', { timestamp: Date.now() });
}

export function broadcastSettingsUpdated(settingsPayload: unknown) {
  broadcastEvent('settings:updated', settingsPayload);
}
