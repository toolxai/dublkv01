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

// GET - List all comments for admin + unread count
export async function GET() {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user || !(await canMaintain(authClient, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const db = createAdminClient();
  const { data: comments, error } = await db
    .from('comments')
    .select(`
      *,
      movies:movie_id (id, title, slug),
      profiles:user_id (full_name, email, avatar_url)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[api/admin/comments GET] error:', error.message);
    return NextResponse.json({ comments: [], unreadCount: 0 });
  }

  const list = comments || [];
  const unreadCount = list.filter((c: any) => c.is_read === false).length;
  return NextResponse.json({ comments: list, unreadCount });
}

// PATCH - Edit comment, reply as DubLK, or mark as read
export async function PATCH(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user || !(await canMaintain(authClient, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await request.json();
  const db = createAdminClient();

  if (body.markAllRead) {
    const { error } = await db
      .from('comments')
      .update({ is_read: true })
      .eq('is_read', false);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  const { id, content, admin_reply, is_read } = body;
  if (!id) {
    return NextResponse.json({ error: 'Comment ID required' }, { status: 400 });
  }

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof content === 'string') {
    const trimmed = content.trim();
    if (!trimmed) {
      return NextResponse.json({ error: 'Comment content cannot be empty' }, { status: 400 });
    }
    updates.content = trimmed;
  }

  if (admin_reply !== undefined) {
    const replyText = typeof admin_reply === 'string' ? admin_reply.trim() : '';
    updates.admin_reply = replyText || null;
    updates.admin_reply_at = replyText ? new Date().toISOString() : null;
    updates.is_read = true;
  }

  if (typeof is_read === 'boolean') {
    updates.is_read = is_read;
  }

  const { data: comment, error } = await db
    .from('comments')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      movies:movie_id (id, title, slug),
      profiles:user_id (full_name, email, avatar_url)
    `)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comment });
}

// DELETE - Delete a comment
export async function DELETE(request: NextRequest) {
  const authClient = getAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user || !(await canMaintain(authClient, user.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return NextResponse.json({ error: 'Comment ID required' }, { status: 400 });
  }

  const db = createAdminClient();
  const { error } = await db
    .from('comments')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
