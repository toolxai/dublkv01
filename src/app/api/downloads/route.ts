import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// GET - Public list of published Movies & TV Series episodes for Paid Downloads (NEVER exposes drive_url)
export async function GET() {
  const db = createAdminClient();
  const { data: media, error } = await db
    .from('movies')
    .select('id, title, slug, poster_url, release_year, rating, free_servers, created_at')
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[api/downloads GET] error:', error.message);
    return NextResponse.json({ movies: [], tvSeries: [] });
  }

  const movies: any[] = [];
  const tvSeries: any[] = [];

  for (const item of media || []) {
    if (item.free_servers && !Array.isArray(item.free_servers) && item.free_servers.is_tv) {
      const seasons = Array.isArray(item.free_servers.seasons) ? item.free_servers.seasons : [];
      tvSeries.push({
        movieId: item.id,
        title: item.title,
        slug: item.slug,
        poster_url: item.poster_url,
        release_year: item.release_year,
        rating: item.rating,
        type: 'tv_series',
        seasons: seasons.map((s: any) => ({
          season_number: s.season_number || 1,
          name: s.name || `SEASON ${s.season_number || 1}`,
          episodes: (s.episodes || []).map((ep: any) => ({
            key: `tv:${item.id}:s${s.season_number || 1}:e${ep.episode_number}`,
            episode_number: ep.episode_number,
            title: ep.title || `Episode ${ep.episode_number}`,
          })),
        })),
      });
    } else {
      movies.push({
        key: `movie:${item.id}`,
        movieId: item.id,
        title: item.title,
        slug: item.slug,
        poster_url: item.poster_url,
        release_year: item.release_year,
        rating: item.rating,
        type: 'movie',
      });
    }
  }

  return NextResponse.json({ movies, tvSeries });
}
