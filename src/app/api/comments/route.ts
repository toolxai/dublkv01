import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';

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

async function isUserAdmin(db: any, userId: string): Promise<boolean> {
  const { data } = await db
    .from('profiles')
    .select('is_admin')
    .eq('id', userId)
    .maybeSingle();
  return Boolean(data?.is_admin === true);
}

const COMMENT_SELECT = `
  id,
  movie_id,
  parent_id,
  user_id,
  author_name,
  is_admin_reply,
  content,
  admin_reply,
  admin_reply_at,
  created_at,
  updated_at,
  profiles:user_id (full_name, avatar_url, is_admin)
`;

// GET - Fetch comments (and replies) for a movie or TV series
export async function GET(request: NextRequest) {
  const movieId = request.nextUrl.searchParams.get('movieId');
  if (!movieId) {
    return NextResponse.json({ error: 'movieId is required' }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: comments, error } = await db
    .from('comments')
    .select(COMMENT_SELECT)
    .eq('movie_id', movieId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[api/comments GET] error:', error.message);
    return NextResponse.json({ comments: [] });
  }

  return NextResponse.json({ comments: comments || [] });
}

// POST - Add a new comment or reply (guests can post with a name; signed-in users/admins supported)
export async function POST(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  const body = await request.json();
  const movieId = body?.movieId;
  const parentId = body?.parentId || null;
  const rawContent = typeof body?.content === 'string' ? body.content.trim() : '';
  const guestName = typeof body?.authorName === 'string' ? body.authorName.trim() : '';

  if (!movieId || !rawContent) {
    return NextResponse.json({ error: 'Movie ID and comment text are required.' }, { status: 400 });
  }

  if (rawContent.length > 1000) {
    return NextResponse.json({ error: 'Comment must be 1000 characters or fewer.' }, { status: 400 });
  }

  if (!user && !guestName) {
    return NextResponse.json({ error: 'Please enter your name to post a comment.' }, { status: 400 });
  }

  if (guestName.length > 60) {
    return NextResponse.json({ error: 'Name must be 60 characters or fewer.' }, { status: 400 });
  }

  const db = createAdminClient();

  let isAdm = false;
  let authorName = guestName || 'Guest';

  if (user) {
    const { data: profile } = await db
      .from('profiles')
      .select('full_name, email, is_admin')
      .eq('id', user.id)
      .maybeSingle();

    isAdm = Boolean(profile?.is_admin === true);
    authorName = isAdm
      ? 'DubLK'
      : guestName ||
        profile?.full_name?.trim() ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split('@')[0] ||
        'User';
  }

  const { data: comment, error } = await db
    .from('comments')
    .insert({
      movie_id: movieId,
      parent_id: parentId,
      user_id: user ? user.id : null,
      author_name: authorName,
      is_admin_reply: isAdm,
      content: rawContent,
      is_read: isAdm,
    })
    .select(COMMENT_SELECT)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comment });
}

// PATCH - Edit a comment (owner or admin)
export async function PATCH(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  const body = await request.json();
  const id = body?.id;
  const rawContent = typeof body?.content === 'string' ? body.content.trim() : '';

  if (!id || !rawContent) {
    return NextResponse.json({ error: 'Comment ID and text are required.' }, { status: 400 });
  }

  if (rawContent.length > 1000) {
    return NextResponse.json({ error: 'Comment must be 1000 characters or fewer.' }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: existing } = await db
    .from('comments')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
  }

  const isAdm = await isUserAdmin(db, user.id);
  if (existing.user_id !== user.id && !isAdm) {
    return NextResponse.json({ error: 'You do not have permission to edit this comment.' }, { status: 403 });
  }

  const { data: comment, error } = await db
    .from('comments')
    .update({
      content: rawContent,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(COMMENT_SELECT)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comment });
}

// DELETE - Delete a comment (owner or admin)
export async function DELETE(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  const body = await request.json();
  const id = body?.id;
  if (!id) {
    return NextResponse.json({ error: 'Comment ID required' }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: existing } = await db
    .from('comments')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
  }

  const isAdm = await isUserAdmin(db, user.id);
  if (existing.user_id !== user.id && !isAdm) {
    return NextResponse.json({ error: 'You do not have permission to delete this comment.' }, { status: 403 });
  }

  const { error } = await db
    .from('comments')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
