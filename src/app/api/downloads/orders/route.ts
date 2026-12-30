import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { calculateCartTotal } from '@/lib/download-pricing';
import { publishOrder, toBotOrderId } from '@/lib/dublk-bot';

function getAuthClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {}
        },
      },
    }
  );
}

interface OrderInputItem {
  key: string;
  movieId: string;
  title: string;
  type: 'movie' | 'tv_episode';
}

// POST - Create a paid download order from selected Movies / TV Episodes
export async function POST(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Please sign in to submit your order.' }, { status: 401 });
  }

  const body = await request.json();
  const rawItems: OrderInputItem[] = Array.isArray(body?.items) ? body.items : [];
  const paymentMethod = body?.paymentMethod;
  const proofPath = typeof body?.proofPath === 'string' ? body.proofPath : null;
  const proofUrl = typeof body?.proofUrl === 'string' ? body.proofUrl : null;

  // Deduplicate by key
  const uniqueMap = new Map<string, OrderInputItem>();
  for (const item of rawItems) {
    if (item?.key && item?.movieId && item?.title) {
      uniqueMap.set(item.key, {
        key: item.key,
        movieId: item.movieId,
        title: item.title,
        type: item.type === 'tv_episode' ? 'tv_episode' : 'movie',
      });
    }
  }
  const uniqueItems = Array.from(uniqueMap.values());

  if (uniqueItems.length === 0) {
    return NextResponse.json({ error: 'Please select at least one movie or episode.' }, { status: 400 });
  }

  if (!['bank_transfer', 'dialog_pay'].includes(paymentMethod)) {
    return NextResponse.json({ error: 'Invalid payment method.' }, { status: 400 });
  }

  if (!proofPath && !proofUrl) {
    return NextResponse.json({ error: 'Payment proof is required.' }, { status: 400 });
  }

  const db = createAdminClient();

  // Ensure each selected item has a row in download_inventory (without touching drive_url)
  const keys = uniqueItems.map((i) => i.key);
  const { data: existingInv } = await db
    .from('download_inventory')
    .select('id, film_id')
    .in('film_id', keys);

  const existingByKey = new Map<string, string>();
  for (const row of existingInv || []) {
    existingByKey.set(row.film_id, row.id);
  }

  const missingToInsert = uniqueItems
    .filter((i) => !existingByKey.has(i.key))
    .map((i) => ({
      film_id: i.key,
      movie_id: i.movieId,
      title: i.title,
      type: i.type,
      is_active: true,
    }));

  if (missingToInsert.length > 0) {
    const { data: inserted } = await db
      .from('download_inventory')
      .insert(missingToInsert)
      .select('id, film_id');
    for (const row of inserted || []) {
      existingByKey.set(row.film_id, row.id);
    }
  }

  const itemIds = uniqueItems
    .map((i) => existingByKey.get(i.key))
    .filter((id): id is string => Boolean(id));

  const totalAmount = calculateCartTotal(uniqueItems);

  const { data: order, error: insertErr } = await db
    .from('download_orders')
    .insert({
      user_id: user.id,
      item_ids: itemIds,
      items_snapshot: uniqueItems.map((i) => ({
        id: existingByKey.get(i.key) || i.key,
        film_id: i.key,
        title: i.title,
        type: i.type,
      })),
      item_count: uniqueItems.length,
      total_amount: totalAmount,
      payment_method: paymentMethod,
      proof_url: proofUrl,
      proof_path: proofPath,
      status: 'pending',
      is_read: false,
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  // Non-blocking Telegram Bot V2 notification (payment_submitted)
  if (order?.id && process.env.DUBLK_BOT_API_SECRET) {
    try {
      const botOrderId = toBotOrderId(order.id);
      await publishOrder({
        order_id: botOrderId,
        event_id: `evt_${botOrderId}_v1`,
        version: 1,
        status: 'payment_submitted',
        amount_minor: Math.round(Number(order.total_amount || totalAmount) * 100),
        currency: 'LKR',
      });
    } catch (botErr: any) {
      // 403 is expected while Worker is in test-only mode; never block website order creation
      if (botErr?.status !== 403) {
        console.warn('[api/downloads/orders] bot publishOrder failed:', botErr?.message);
      }
    }
  }

  return NextResponse.json({ order });
}
