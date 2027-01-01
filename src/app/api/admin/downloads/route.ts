import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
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

async function canMaintain(supabase: any, userId: string): Promise<boolean> {
  try {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    return Boolean(
      data?.is_admin === true ||
        data?.role === 'admin' ||
        data?.role === 'editor' ||
        data?.role === 'moderator'
    );
  } catch {
    return false;
  }
}

// GET - List all movies/TV episodes with their secret drive_url + download orders
export async function GET() {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user || !(await canMaintain(authClient, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const db = createAdminClient();

  const [mediaRes, invRes, ordersRes] = await Promise.all([
    db
      .from('movies')
      .select('id, title, poster_url, release_year, free_servers, download_links, is_published, created_at')
      .order('created_at', { ascending: false }),
    db.from('download_inventory').select('id, film_id, movie_id, drive_url'),
    db
      .from('download_orders')
      .select(`
        *,
        profiles:user_id (email, full_name)
      `)
      .order('created_at', { ascending: false }),
  ]);

  const driveByKey: Record<string, string> = {};
  for (const row of invRes.data || []) {
    if (row.drive_url) {
      driveByKey[row.film_id] = row.drive_url;
    }
  }

  // Build unified list of movies + TV series episodes from existing movies table
  const mediaItems: any[] = [];
  for (const m of mediaRes.data || []) {
    if (m.free_servers && !Array.isArray(m.free_servers) && m.free_servers.is_tv) {
      const seasons = Array.isArray(m.free_servers.seasons) ? m.free_servers.seasons : [];
      for (const s of seasons) {
        const sNum = s.season_number || 1;
        for (const ep of s.episodes || []) {
          const key = `tv:${m.id}:s${sNum}:e${ep.episode_number}`;
          const epLinks = Array.isArray(ep.download_links) ? ep.download_links : [];
          const fallbackEpUrl = epLinks.find((l: any) => l?.url && l.url.trim() && l.url.trim() !== '#')?.url?.trim() || '';
          mediaItems.push({
            key,
            movieId: m.id,
            title: `${m.title} — S${sNum} E${ep.episode_number}`,
            type: 'tv_episode',
            release_year: m.release_year,
            drive_url: driveByKey[key] || fallbackEpUrl,
          });
        }
      }
    } else {
      const key = `movie:${m.id}`;
      const topLinks = Array.isArray(m.download_links) ? m.download_links : [];
      const freeLinks = Array.isArray(m.free_servers?.download_links) ? m.free_servers.download_links : [];
      const allMovieLinks = topLinks.length > 0 ? topLinks : freeLinks;
      const fallbackMovieUrl = allMovieLinks.find((l: any) => l?.url && l.url.trim() && l.url.trim() !== '#')?.url?.trim() || '';
      mediaItems.push({
        key,
        movieId: m.id,
        title: m.title,
        type: 'movie',
        release_year: m.release_year,
        drive_url: driveByKey[key] || fallbackMovieUrl,
      });
    }
  }

  const rawOrders = ordersRes.data || [];
  const orders = await Promise.all(
    rawOrders.map(async (o: any) => {
      let signedProofUrl = o.proof_url || null;
      if (o.proof_path) {
        const { data: signed } = await db.storage
          .from('payment-proofs')
          .createSignedUrl(o.proof_path, 3600);
        if (signed?.signedUrl) {
          signedProofUrl = signed.signedUrl;
        }
      }
      return { ...o, signed_proof_url: signedProofUrl };
    })
  );

  const unreadOrdersCount = orders.filter(
    (o: any) => o.status === 'pending' || o.is_read === false
  ).length;

  return NextResponse.json({ mediaItems, orders, unreadOrdersCount });
}

// PATCH - Save secret drive_url for a movie/episode OR approve/reject download order
export async function PATCH(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user || !(await canMaintain(authClient, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await request.json();
  const db = createAdminClient();

  // Order approval / rejection / revocation
  if (body.orderId && ['approve', 'reject', 'revoke'].includes(body.action)) {
    const { orderId, action } = body;

    const { data: order, error: fetchErr } = await db
      .from('download_orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (fetchErr || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (action === 'approve') {
      if (order.proof_path) {
        await db.storage.from('payment-proofs').remove([order.proof_path]);
      }

      const { data: updated, error: updErr } = await db
        .from('download_orders')
        .update({
          status: 'approved',
          is_read: true,
          proof_url: null,
          proof_path: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)
        .select(`*, profiles:user_id (email, full_name)`)
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }

      if (process.env.DUBLK_BOT_API_SECRET) {
        try {
          const botOrderId = toBotOrderId(updated.id);
          await publishOrder({
            order_id: botOrderId,
            event_id: `evt_${botOrderId}_v2`,
            version: 2,
            status: 'approved',
            amount_minor: Math.round(Number(updated.total_amount || 0) * 100),
            currency: 'LKR',
          });
        } catch (botErr: any) {
          if (botErr?.status !== 403) {
            console.warn('[api/admin/downloads] bot approve publish failed:', botErr?.message);
          }
        }
      }

      return NextResponse.json({ order: { ...updated, signed_proof_url: null } });
    } else {
      const nextStatus = 'rejected';
      const isRevoke = action === 'revoke';
      const { data: updated, error: updErr } = await db
        .from('download_orders')
        .update({
          status: nextStatus,
          is_read: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)
        .select(`*, profiles:user_id (email, full_name)`)
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }

      if (process.env.DUBLK_BOT_API_SECRET) {
        try {
          const botOrderId = toBotOrderId(updated.id);
          await publishOrder({
            order_id: botOrderId,
            event_id: `evt_${botOrderId}_${isRevoke ? 'v3' : 'v2'}`,
            version: isRevoke ? 3 : 2,
            status: isRevoke ? 'cancelled' : 'rejected',
            amount_minor: Math.round(Number(updated.total_amount || 0) * 100),
            currency: 'LKR',
          });
        } catch (botErr: any) {
          if (botErr?.status !== 403) {
            console.warn('[api/admin/downloads] bot reject/revoke publish failed:', botErr?.message);
          }
        }
      }

      return NextResponse.json({ order: updated });
    }
  }

  // Upsert secret drive_url by key (film_id = movie:<id> or tv:<id>:s<S>:e<E>)
  const { key, movieId, title, type, drive_url } = body;
  if (!key || !movieId || !title) {
    return NextResponse.json({ error: 'key, movieId, and title are required' }, { status: 400 });
  }

  const { data: item, error } = await db
    .from('download_inventory')
    .upsert(
      {
        film_id: key,
        movie_id: movieId,
        title,
        type: type === 'tv_episode' ? 'tv_episode' : 'movie',
        drive_url: typeof drive_url === 'string' && drive_url.trim() ? drive_url.trim() : null,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'film_id' }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item });
}

// DELETE - Permanently delete a download order (and any stored payment proof)
export async function DELETE(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user || !(await canMaintain(authClient, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await request.json();
  const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';
  if (!orderId) {
    return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: existing } = await db
    .from('download_orders')
    .select('id, proof_path')
    .eq('id', orderId)
    .maybeSingle();

  if (existing?.proof_path) {
    await db.storage.from('payment-proofs').remove([existing.proof_path]);
  }

  const { error } = await db.from('download_orders').delete().eq('id', orderId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
