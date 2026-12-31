'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { timeAgo } from '@/lib/utils';

export interface CommentItem {
  id: string;
  movie_id: string;
  parent_id?: string | null;
  user_id: string;
  author_name: string | null;
  is_admin_reply?: boolean;
  content: string;
  admin_reply?: string | null;
  admin_reply_at?: string | null;
  created_at: string;
  updated_at?: string;
  profiles?: {
    full_name?: string | null;
    avatar_url?: string | null;
    is_admin?: boolean;
  } | null;
}

interface CommentSectionProps {
  movieId: string;
  className?: string;
}

export default function CommentSection({ movieId, className = '' }: CommentSectionProps) {
  const { user, isAdmin, canMaintain } = useAuth();
  const { showToast } = useToast();

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dublk_guest_name');
      if (saved) setGuestName(saved);
    } catch {}
  }, []);

  // Reply state
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Custom delete confirmation modal state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Facebook-style collapsed replies state
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});

  const isMasterAdmin = Boolean(isAdmin || canMaintain);

  useEffect(() => {
    let active = true;
    async function loadComments() {
      setLoading(true);
      try {
        const res = await fetch(`/api/comments?movieId=${encodeURIComponent(movieId)}`);
        if (res.ok && active) {
          const data = await res.json();
          setComments(data.comments || []);
        }
      } catch (err) {
        console.error('Failed to load comments:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadComments();
    return () => {
      active = false;
    };
  }, [movieId]);

  const { topLevelComments, repliesByParent } = useMemo(() => {
    const top: CommentItem[] = [];
    const map: Record<string, CommentItem[]> = {};

    for (const c of comments) {
      if (c.parent_id) {
        if (!map[c.parent_id]) map[c.parent_id] = [];
        map[c.parent_id].push(c);
      } else {
        top.push(c);
      }
    }

    // Sort replies oldest-first so threads read naturally top-to-bottom
    for (const key of Object.keys(map)) {
      map[key].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    }

    return { topLevelComments: top, repliesByParent: map };
  }, [comments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    const trimmedName = guestName.trim();
    if (!trimmed) return;
    if (!user && !trimmedName) {
      showToast('Please enter your name', 'error');
      return;
    }

    if (!user && trimmedName) {
      try {
        localStorage.setItem('dublk_guest_name', trimmedName);
      } catch {}
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId,
          content: trimmed,
          authorName: !user ? trimmedName : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to post comment', 'error');
        return;
      }

      if (data.comment) {
        setComments((prev) => [data.comment, ...prev]);
        setContent('');
        showToast('Comment posted!', 'success');
      }
    } catch {
      showToast('Failed to post comment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (parentId: string) => {
    const trimmed = replyText.trim();
    const trimmedName = guestName.trim();
    if (!trimmed) return;
    if (!user && !trimmedName) {
      showToast('Please enter your name', 'error');
      return;
    }

    if (!user && trimmedName) {
      try {
        localStorage.setItem('dublk_guest_name', trimmedName);
      } catch {}
    }

    setReplySubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId,
          parentId,
          content: trimmed,
          authorName: !user ? trimmedName : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to post reply', 'error');
        return;
      }
      if (data.comment) {
        setComments((prev) => [data.comment, ...prev]);
        setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
        setReplyText('');
        setReplyingToId(null);
        showToast('Reply posted!', 'success');
      }
    } catch {
      showToast('Failed to post reply', 'error');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleEditSave = async (id: string) => {
    const trimmed = editText.trim();
    if (!trimmed) return;

    setEditSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, content: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update comment', 'error');
        return;
      }
      if (data.comment) {
        setComments((prev) => prev.map((c) => (c.id === id ? data.comment : c)));
        setEditingId(null);
        setEditText('');
        showToast('Comment updated!', 'success');
      }
    } catch {
      showToast('Failed to update comment', 'error');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to delete comment', 'error');
        return;
      }
      setComments((prev) => prev.filter((c) => c.id !== id && c.parent_id !== id));
      setConfirmDeleteId(null);
      showToast('Comment deleted', 'success');
    } catch {
      showToast('Failed to delete comment', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const renderCommentBody = (c: CommentItem, isReply = false) => {
    const isAdminAuthor = Boolean(c.is_admin_reply || c.profiles?.is_admin);
    const displayName = isAdminAuthor
      ? 'DubLK'
      : c.profiles?.full_name?.trim() || c.author_name?.trim() || 'User';
    const initial = isAdminAuthor ? 'D' : displayName.charAt(0).toUpperCase();
    const canModify = Boolean(user && (user.id === c.user_id || isMasterAdmin));
    const isEditing = editingId === c.id;

    return (
      <div key={c.id} className={isReply ? 'space-y-1' : 'space-y-1.5'}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold flex-shrink-0 ${
                isAdminAuthor
                  ? 'bg-gradient-to-br from-brand-500 to-secondary-500 text-white shadow-sm shadow-brand-500/30'
                  : 'bg-white/10 text-dark-200 border border-white/10'
              }`}
            >
              {initial}
            </div>
            {isAdminAuthor ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-brand-500/20 border border-brand-500/30 text-brand-200 text-[10px] font-extrabold tracking-wide">
                DubLK
              </span>
            ) : (
              <span className="text-xs font-bold text-white truncate">
                {displayName}
              </span>
            )}
          </div>
          <span className="text-[10px] text-dark-400 whitespace-nowrap flex-shrink-0">
            {timeAgo(c.created_at)}
          </span>
        </div>

        {isEditing ? (
          <div className="space-y-1.5 pt-1 pl-7">
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={2}
              maxLength={1000}
              className="w-full px-2.5 py-1.5 rounded-lg bg-dark-950 border border-brand-500/50 text-white text-xs focus:outline-none resize-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleEditSave(c.id)}
                disabled={editSubmitting || !editText.trim()}
                className="px-2.5 py-1 rounded-md bg-brand-600 hover:bg-brand-500 disabled:opacity-40 text-white text-[11px] font-bold"
              >
                {editSubmitting ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setEditText('');
                }}
                className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 text-dark-300 text-[11px]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-dark-200 leading-relaxed whitespace-pre-wrap break-words pl-7">
            {c.content}
          </p>
        )}

        {/* Action links: Reply (on top-level), Edit, Delete */}
        {!isEditing && (
          <div className="flex items-center gap-3 pl-7">
            {!isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyingToId(replyingToId === c.id ? null : c.id);
                  setReplyText('');
                }}
                className="text-[11px] font-semibold text-brand-300 hover:text-brand-200 transition-colors"
              >
                Reply
              </button>
            )}
            {canModify && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(c.id);
                    setEditText(c.content);
                  }}
                  className="text-[11px] font-semibold text-dark-400 hover:text-white transition-colors"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(c.id)}
                  className="text-[11px] font-semibold text-red-400/90 hover:text-red-300 transition-colors"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`bg-dark-900/75 border border-white/10 rounded-2xl p-3.5 flex flex-col gap-2.5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-300 tracking-wider uppercase flex items-center gap-1.5">
          <span>💬</span> Comments
        </h3>
        <span className="text-[11px] font-semibold text-dark-400">
          {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
        </span>
      </div>

      {/* Input Area (Guest Name + Comment, or Signed-in User/Admin) */}
      <form onSubmit={handleSubmit} className="space-y-1.5">
        {!user && (
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Your Name"
            maxLength={60}
            className="w-full px-3 py-1.5 rounded-xl bg-dark-950/90 border border-white/10 text-white text-xs placeholder-dark-400 focus:outline-none focus:border-brand-500/60"
          />
        )}
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={isMasterAdmin ? 'Write a comment as DubLK...' : 'Write a comment...'}
          rows={2}
          maxLength={1000}
          className="w-full px-3 py-1.5 rounded-xl bg-dark-950/90 border border-white/10 text-white text-xs placeholder-dark-400 focus:outline-none focus:border-brand-500/60 resize-none"
        />
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-dark-500">{content.length}/1000</span>
          <button
            type="submit"
            disabled={submitting || !content.trim() || (!user && !guestName.trim())}
            className="px-3.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-500 disabled:opacity-40 text-white text-xs font-bold transition-colors"
          >
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </div>
      </form>

      {/* Scrollable Comments List (bounded height on mobile, flex-1 on desktop to match player height) */}
      <div className="flex-1 min-h-0 max-h-[280px] lg:max-h-none overflow-y-auto space-y-2 pr-1">
        {loading ? (
          <p className="text-xs text-dark-400 py-4 text-center">Loading comments...</p>
        ) : topLevelComments.length === 0 ? (
          <p className="text-xs text-dark-400 py-4 text-center italic">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          topLevelComments.map((c) => {
            const replies = repliesByParent[c.id] || [];
            return (
              <div
                key={c.id}
                className="rounded-xl bg-dark-950/65 border border-white/[0.06] px-3 py-2.5 space-y-2"
              >
                {renderCommentBody(c, false)}

                {/* Inline Reply Input */}
                {replyingToId === c.id && (
                  <div className="ml-2.5 pl-3 border-l-2 border-brand-500/50 space-y-1.5 pt-1">
                    {!user && (
                      <input
                        type="text"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Your Name"
                        maxLength={60}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-dark-900 border border-white/10 text-white text-xs placeholder-dark-400 focus:outline-none focus:border-brand-500"
                      />
                    )}
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={isMasterAdmin ? 'Reply as DubLK...' : 'Write a reply...'}
                      rows={2}
                      maxLength={1000}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-dark-900 border border-white/10 text-white text-xs placeholder-dark-400 focus:outline-none focus:border-brand-500 resize-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReplySubmit(c.id)}
                        disabled={replySubmitting || !replyText.trim() || (!user && !guestName.trim())}
                        className="px-2.5 py-1 rounded-md bg-brand-600 hover:bg-brand-500 disabled:opacity-40 text-white text-[11px] font-bold"
                      >
                        {replySubmitting ? 'Replying...' : 'Post Reply'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingToId(null);
                          setReplyText('');
                        }}
                        className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 text-dark-300 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Facebook-style View/Hide Replies Toggle & Threaded Replies */}
                {(replies.length > 0 || Boolean(c.admin_reply)) && (() => {
                  const totalReplies = replies.length + (c.admin_reply ? 1 : 0);
                  const isExpanded = Boolean(expandedReplies[c.id]);
                  return (
                    <div className="pl-7 pt-0.5 space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReplies((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-300 hover:text-brand-200 transition-colors"
                      >
                        <span>{isExpanded ? '▾' : '↳'}</span>
                        <span>
                          {isExpanded
                            ? `Hide ${totalReplies === 1 ? 'reply' : 'replies'}`
                            : `View ${totalReplies} ${totalReplies === 1 ? 'reply' : 'replies'}`}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="pl-3 border-l-2 border-brand-500/40 space-y-2">
                          {c.admin_reply && (
                            <div className="space-y-1">
                              <span className="px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-200 text-[10px] font-extrabold">
                                DubLK
                              </span>
                              <p className="text-xs text-white/90 leading-relaxed whitespace-pre-wrap break-words">
                                {c.admin_reply}
                              </p>
                            </div>
                          )}
                          {replies.map((r) => renderCommentBody(r, true))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })
        )}
      </div>

      {/* Custom In-Site Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => !deleting && setConfirmDeleteId(null)}
          />
          <div className="relative w-full max-w-xs rounded-2xl border border-white/10 bg-dark-900/95 backdrop-blur-xl shadow-2xl p-5 space-y-4 animate-scale-in">
            <div className="space-y-1">
              <h4 className="text-sm font-display font-bold text-white">Delete Comment?</h4>
              <p className="text-xs text-dark-300">
                Are you sure you want to delete this comment? This cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-dark-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleDelete(confirmDeleteId)}
                className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-bold text-white transition-colors"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
