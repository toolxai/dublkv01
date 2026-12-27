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

function extractFallbackUrl(movie: any, filmId: string, type: string): string | null {
  if (!movie) return null;

  if (type === 'tv_episode' && filmId?.startsWith('tv:')) {
    const match = filmId.match(/^tv:[^:]+:s(\d+):e(\d+)$/);
    if (match) {
      const sNum = parseInt(match[1], 10);
      const eNum = parseInt(match[2], 10);
      const seasons = Array.isArray(movie.free_servers?.seasons) ? movie.free_servers.seasons : [];
      const season = seasons.find((s: any) => (s.season_number || 1) === sNum);
      const ep = season?.episodes?.find((e: any) => e.episode_number === eNum);
      const epLinks = Array.isArray(ep?.download_links) ? ep.download_links : [];
      const valid = epLinks.find((l: any) => l?.url && l.url.trim() && l.url.trim() !== '#');
      if (valid) return valid.url.trim();
    }
    return null;
  }

  const topLinks = Array.isArray(movie.download_links) ? movie.download_links : [];
  const freeLinks = Array.isArray(movie.free_servers?.download_links)
    ? movie.free_servers.download_links
    : [];
  const allLinks = topLinks.length > 0 ? topLinks : freeLinks;
  const valid = allLinks.find((l: any) => l?.url && l.url.trim() && l.url.trim() !== '#');
  return valid ? valid.url.trim() : null;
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
      .select('id, film_id, movie_id, title, type, edition_notes, poster_url, drive_url')
      .in('id', Array.from(approvedItemIds));

    // Fetch linked movies so we can fall back to movies.download_links if drive_url is empty
    const movieIds = Array.from(
      new Set((inv || []).map((r: any) => r.movie_id).filter(Boolean))
    );
    const moviesMap: Record<string, any> = {};
    if (movieIds.length > 0) {
      const { data: linkedMovies } = await db
        .from('movies')
        .select('id, download_links, free_servers')
        .in('id', movieIds);
      for (const m of linkedMovies || []) {
        moviesMap[m.id] = m;
      }
    }

    for (const row of inv || []) {
      const resolvedUrl =
        row.drive_url?.trim() ||
        extractFallbackUrl(moviesMap[row.movie_id], row.film_id, row.type);
      inventoryMap[row.id] = {
        ...row,
        drive_url: resolvedUrl,
      };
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
