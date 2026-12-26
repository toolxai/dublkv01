import { NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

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

// GET - Fetch current user's download orders & attach secret drive_url ONLY for approved orders
export async function GET() {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ orders: [], unviewedCount: 0 });
  }

  const db = createAdminClient();
  const { data: orders, error } = await db
    .from('download_orders')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error || !orders) {
    return NextResponse.json({ orders: [], unviewedCount: 0 });
  }

  // Collect all item IDs from approved orders
  const approvedItemIds = new Set<string>();
  for (const o of orders) {
    if (o.status === 'approved' && Array.isArray(o.item_ids)) {
      for (const id of o.item_ids) approvedItemIds.add(id);
    }
  }

  let inventoryMap: Record<string, any> = {};
  if (approvedItemIds.size > 0) {
    const { data: inv } = await db
      .from('download_inventory')
      .select('id, film_id, title, type, edition_notes, poster_url, drive_url')
      .in('id', Array.from(approvedItemIds));

    for (const row of inv || []) {
      inventoryMap[row.id] = row;
    }
  }

  const enriched = orders.map((o: any) => {
    if (o.status !== 'approved') {
      return { ...o, download_links: [] };
    }
    const links = (o.item_ids || [])
      .map((id: string) => inventoryMap[id])
      .filter(Boolean);
    return { ...o, download_links: links };
  });

  const unviewedCount = enriched.filter(
    (o: any) => o.status === 'approved' && !o.user_viewed_at
  ).length;

  return NextResponse.json({ orders: enriched, unviewedCount });
}

// PATCH - Mark approved orders as viewed by user
export async function PATCH() {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = createAdminClient();
  const { error } = await db
    .from('download_orders')
    .update({ user_viewed_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .eq('status', 'approved')
    .is('user_viewed_at', null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
