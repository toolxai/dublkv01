// SERVER ONLY. Import in authenticated backend routes/server code, never in browser/client code.

export interface DublkBotOrderEvent {
  order_id: string;
  event_id: string;
  version: number;
  status: 'created' | 'payment_submitted' | 'approved' | 'rejected' | 'cancelled' | 'fulfilled';
  amount_minor: number;
  currency: string;
}

/**
 * Convert a UUID (36 chars with hyphens) into a stable 32-char ASCII order_id
 * matching the DubLK Bot API requirement ([A-Za-z0-9_-]{1,32}, no T- prefix).
 */
export function toBotOrderId(uuid: string): string {
  return uuid.replace(/[^A-Za-z0-9_]/g, '').slice(0, 32);
}

function getBaseUrl(): string {
  const raw = process.env.DUBLK_BOT_URL;
  if (!raw) throw new Error('DUBLK_BOT_URL missing');
  const url = new URL(raw);
  if (url.protocol !== 'https:') throw new Error('HTTPS required for DUBLK_BOT_URL');
  return url.origin;
}

async function callBotApi<T = any>(path: string, method: 'GET' | 'POST' = 'GET', data?: unknown): Promise<T> {
  const secret = process.env.DUBLK_BOT_API_SECRET;
  if (!secret) throw new Error('DUBLK_BOT_API_SECRET missing');

  const res = await fetch(getBaseUrl() + path, {
    method,
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store',
  });

  if (!res.ok) {
    const err: any = new Error(`DubLK bot API HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return (await res.json()) as T;
}

export async function getBotHealth() {
  return callBotApi('/api/health', 'GET');
}

export async function publishOrder(event: DublkBotOrderEvent) {
  return callBotApi<{ ok: boolean; applied: boolean }>('/api/orders/event', 'POST', event);
}

export async function pendingDecisions() {
  return callBotApi<{ ok: boolean; decisions: any[] }>('/api/decisions', 'GET');
}

export async function acknowledgeDecision(id: string, outcome: 'applied' | 'stale' | 'denied') {
  return callBotApi<{ ok: boolean; acknowledged: boolean }>('/api/decisions/ack', 'POST', { id, outcome });
}

export async function createCustomerLink(orderId: string): Promise<{ url: string; expires_at: number }> {
  // CALLER MUST first verify authenticated order ownership against Supabase.
  const result = await callBotApi<{ ok: boolean; start_payload: string; expires_at: number }>(
    '/api/orders/link',
    'POST',
    { order_id: orderId }
  );
  const username = process.env.DUBLK_BOT_USERNAME;
  if (!/^[A-Za-z0-9_]{5,32}$/.test(username || '')) {
    throw new Error('Invalid DUBLK_BOT_USERNAME');
  }
  return {
    url: `https://t.me/${username}?start=${result.start_payload}`,
    expires_at: result.expires_at,
  };
}
