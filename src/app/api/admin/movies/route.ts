import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';

function getSupabaseClient() {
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

// Helper to check admin or editor/moderator status
async function canMaintainMovies(supabase: any, userId: string): Promise<boolean> {
  try {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    return Boolean(data?.is_admin === true || data?.role === 'admin' || data?.role === 'editor' || data?.role === 'moderator');
  } catch {
    return false;
  }
}

// GET - List all movies (admin)
export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user || !(await canMaintainMovies(supabase, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { data: movies, error } = await supabase
    .from('movies')
    .select('*');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const sorted = [...(movies || [])].sort((a, b) => {
    const timeA = new Date(a.updated_at || a.created_at).getTime();
    const timeB = new Date(b.updated_at || b.created_at).getTime();
    return timeB - timeA;
  });

  // Enrich secret download links from download_inventory for Admin UI only
  const adminDb = createAdminClient();
  const { data: invRows } = await adminDb
    .from('download_inventory')
    .select('film_id, drive_url')
    .not('drive_url', 'is', null);

  const driveByFilmId: Record<string, string> = {};
  for (const r of invRows || []) {
    if (r.film_id && r.drive_url) driveByFilmId[r.film_id] = r.drive_url;
  }

  const enriched = sorted.map((m: any) => {
    if (m.free_servers && !Array.isArray(m.free_servers) && m.free_servers.is_tv && Array.isArray(m.free_servers.seasons)) {
      const enrichedSeasons = m.free_servers.seasons.map((s: any) => {
        const sNum = s.season_number || 1;
        const episodes = Array.isArray(s.episodes)
          ? s.episodes.map((ep: any) => {
              const secretEpUrl = driveByFilmId[`tv:${m.id}:s${sNum}:e${ep.episode_number}`];
              if (secretEpUrl && (!Array.isArray(ep.download_links) || ep.download_links.length === 0)) {
                return {
                  ...ep,
                  download_links: [{ id: `inv-${m.id}-s${sNum}-e${ep.episode_number}`, quality: '1080p', label: 'Download Link', url: secretEpUrl }],
                };
              }
              return ep;
            })
          : [];
        return { ...s, episodes };
      });
      return { ...m, free_servers: { ...m.free_servers, seasons: enrichedSeasons } };
    }
    const secretUrl = driveByFilmId[`movie:${m.id}`];
    if (secretUrl && (!Array.isArray(m.download_links) || m.download_links.length === 0)) {
      return {
        ...m,
        download_links: [{ id: `inv-${m.id}`, quality: '1080p', label: 'Download Link', url: secretUrl }],
      };
    }
    return m;
  });

  return NextResponse.json({ movies: enriched });
}

// POST - Add a new movie
export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user || !(await canMaintainMovies(supabase, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await request.json();
  const { tmdb_id, title, slug, description, poster_url, backdrop_url, genres, rating, release_year, runtime, free_servers, vip_servers, download_links, is_published } = body;

  if (!tmdb_id || !title || !slug) {
    return NextResponse.json({ error: 'tmdb_id, title, and slug are required' }, { status: 400 });
  }

  const insertPayload: Record<string, any> = {
    tmdb_id,
    title,
    slug,
    description,
    poster_url,
    backdrop_url,
    genres: genres || [],
    rating: rating || 0,
    release_year,
    runtime,
    free_servers: free_servers || [],
    vip_servers: vip_servers || [],
    is_published: !!is_published
  };

  if (download_links !== undefined) {
    insertPayload.download_links = download_links;
  }

  let { data: movie, error } = await supabase
    .from('movies')
    .insert([insertPayload])
    .select()
    .single();

  // If download_links column is missing in database schema cache
  if (error && (error.message?.includes('download_links') || error.message?.includes('schema cache'))) {
    const dlLinks = insertPayload.download_links;
    delete insertPayload.download_links;
    if (dlLinks !== undefined) {
      const curFree = insertPayload.free_servers;
      if (Array.isArray(curFree)) {
        insertPayload.free_servers = {
          servers: curFree,
          download_links: dlLinks,
        };
      } else if (curFree && typeof curFree === 'object') {
        insertPayload.free_servers = {
          ...curFree,
          download_links: dlLinks,
        };
      }
    }

    const res = await supabase
      .from('movies')
      .insert([insertPayload])
      .select()
      .single();
    movie = res.data;
    error = res.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ movie });
}

// PATCH - Update a movie
export async function PATCH(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user || !(await canMaintainMovies(supabase, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await request.json();
  const { id, ...updates } = body;

  if (!id) {
    return NextResponse.json({ error: 'Movie ID required' }, { status: 400 });
  }

  const now = new Date().toISOString();
  // Do NOT include updated_at in payload because updated_at column does not exist in movies table
  let payload: Record<string, any> = { ...updates, created_at: now };

  // Save movie download_links secretly to download_inventory instead of public movies table
  const incomingDownloadLinks = Array.isArray(updates.download_links) ? updates.download_links : null;
  if (updates.download_links !== undefined) {
    payload.download_links = [];
  }

  // Extract TV episode download_links before saving free_servers so paid links stay secret in download_inventory
  const incomingTVSeasons =
    updates.free_servers &&
    !Array.isArray(updates.free_servers) &&
    updates.free_servers.is_tv &&
    Array.isArray(updates.free_servers.seasons)
      ? updates.free_servers.seasons
      : null;

  if (incomingTVSeasons) {
    payload.free_servers = {
      ...updates.free_servers,
      seasons: incomingTVSeasons.map((s: any) => ({
        ...s,
        episodes: Array.isArray(s.episodes)
          ? s.episodes.map((ep: any) => {
              const { download_links: _dl, ...rest } = ep;
              return rest;
            })
          : [],
      })),
    };
  }

  let { data: movie, error } = await supabase
    .from('movies')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  // If download_links column is missing in database schema
  if (error && error.message?.includes('download_links')) {
    const downloadLinksToSave = payload.download_links;
    delete payload.download_links;

    if (downloadLinksToSave !== undefined) {
      const currentFree = payload.free_servers ?? updates.free_servers;
      if (Array.isArray(currentFree)) {
        payload.free_servers = {
          servers: currentFree,
          download_links: downloadLinksToSave,
        };
      } else if (currentFree && typeof currentFree === 'object') {
        payload.free_servers = {
          ...currentFree,
          download_links: downloadLinksToSave,
        };
      } else {
        payload.free_servers = {
          servers: [],
          download_links: downloadLinksToSave,
        };
      }
    }

    const res = await supabase
      .from('movies')
      .update(payload)
      .eq('id', id)
      .select()
      .single();
    movie = res.data;
    error = res.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Sync secret download link to download_inventory if provided
  if (incomingDownloadLinks !== null && movie) {
    const valid = incomingDownloadLinks.find(
      (l: any) => l?.url && typeof l.url === 'string' && l.url.trim() && l.url.trim() !== '#'
    );
    const adminDb = createAdminClient();
    await adminDb.from('download_inventory').upsert(
      {
        film_id: `movie:${movie.id}`,
        movie_id: movie.id,
        title: movie.title,
        type: 'movie',
        drive_url: valid ? valid.url.trim() : null,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'film_id' }
    );
    if (valid) {
      movie.download_links = incomingDownloadLinks;
    }
  }

  // Sync TV episode secret download links to download_inventory if provided
  if (incomingTVSeasons && movie) {
    const adminDb = createAdminClient();
    const epUpserts: any[] = [];
    const nowIso = new Date().toISOString();
    for (const s of incomingTVSeasons) {
      const sNum = s.season_number || 1;
      for (const ep of s.episodes || []) {
        const epLinks = Array.isArray(ep.download_links) ? ep.download_links : [];
        const valid = epLinks.find(
          (l: any) => l?.url && typeof l.url === 'string' && l.url.trim() && l.url.trim() !== '#'
        );
        if (epLinks.length > 0 || valid) {
          epUpserts.push({
            film_id: `tv:${movie.id}:s${sNum}:e${ep.episode_number}`,
            movie_id: movie.id,
            title: `${movie.title} — S${sNum} E${ep.episode_number}`,
            type: 'tv_episode',
            drive_url: valid ? valid.url.trim() : null,
            is_active: true,
            updated_at: nowIso,
          });
        }
      }
    }
    if (epUpserts.length > 0) {
      await adminDb.from('download_inventory').upsert(epUpserts, { onConflict: 'film_id' });
    }
    movie.free_servers = {
      ...movie.free_servers,
      seasons: incomingTVSeasons,
    };
  }

  return NextResponse.json({ movie });
}

// DELETE - Delete a movie
export async function DELETE(request: NextRequest) {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user || !(await canMaintainMovies(supabase, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return NextResponse.json({ error: 'Movie ID required' }, { status: 400 });
  }

  const { error } = await supabase
    .from('movies')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
