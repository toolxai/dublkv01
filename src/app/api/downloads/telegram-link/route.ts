import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { createCustomerLink, toBotOrderId } from '@/lib/dublk-bot';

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

// POST - Generate a private, single-use Telegram tracking link for the authenticated order owner
export async function POST(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
  }

  const body = await request.json();
  const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';
  if (!orderId) {
    return NextResponse.json({ error: 'orderId is required.' }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: order, error: orderErr } = await db
    .from('download_orders')
    .select('id, user_id')
    .eq('id', orderId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (orderErr || !order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  try {
    const link = await createCustomerLink(toBotOrderId(order.id));
    return NextResponse.json(link);
  } catch (err: any) {
    if (err?.status === 403) {
      return NextResponse.json(
        { error: 'Telegram live tracking is in test mode and will be enabled shortly.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to generate Telegram tracking link right now.' },
      { status: 502 }
    );
  }
}
