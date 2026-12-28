import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Flag,
  Heart,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import {
  createCommunityPost,
  createPostComment,
  deleteCommunityPost,
  deletePostComment,
  listCommunityCategories,
  listCommunityPosts,
  listPostComments,
  reportCommunityPost,
  togglePostLike,
} from '../lib/api';

export default function CommunityForum({ accessToken }) {
  const [categories, setCategories] = useState(['General']);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showNewPost, setShowNewPost] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', category: 'General' });
  const [submitting, setSubmitting] = useState(false);

  const [expandedPostId, setExpandedPostId] = useState(null);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentText, setCommentText] = useState('');
  const [replyToId, setReplyToId] = useState(null);

  const loadPosts = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const data = await listCommunityPosts(accessToken, { category, search, sort });
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load community posts.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, category, search, sort]);

  useEffect(() => {
    listCommunityCategories()
      .then((cats) => {
        if (Array.isArray(cats) && cats.length > 0) setCategories(cats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const created = await createCommunityPost(accessToken, form);
      setPosts((prev) => [created, ...prev]);
      setForm({ title: '', description: '', category: categories[0] || 'General' });
      setShowNewPost(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (postId) => {
    try {
      const res = await togglePostLike(accessToken, postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, liked_by_me: res.liked, likes_count: res.likes_count }
            : p
        )
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await deleteCommunityPost(accessToken, postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleComments = async (postId) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(postId);
    setReplyToId(null);
    try {
      const data = await listPostComments(accessToken, postId);
      setCommentsByPost((prev) => ({ ...prev, [postId]: data || [] }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddComment = async (postId) => {
    const text = commentText.trim();
    if (!text) return;
    try {
      const created = await createPostComment(accessToken, postId, text, replyToId);
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), created],
      }));
      setCommentText('');
      setReplyToId(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReport = async (postId) => {
    const reason = window.prompt('Why are you reporting this post?');
    if (!reason || !reason.trim()) return;
    try {
      await reportCommunityPost(accessToken, postId, reason.trim());
      window.alert('Post reported. Thank you for helping keep the community safe.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search discussions..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="newest">Newest</option>
            <option value="popular">Most Popular</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => setShowNewPost((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" /> New Post
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showNewPost && (
        <form onSubmit={handleCreatePost} className="space-y-3 rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-5">
          <input
            type="text"
            required
            placeholder="Discussion title"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
          <select
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <textarea
            required
            rows={3}
            placeholder="Share your question, notes, or study tip..."
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewPost(false)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Publish
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-slate-900/80" />
          <div className="h-28 animate-pulse rounded-2xl bg-slate-900/80" />
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-12 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          <p className="text-sm font-medium text-slate-200">No discussions yet</p>
          <p className="mt-1 text-xs text-slate-500">Be the first student to start a discussion!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const comments = commentsByPost[post.id] || [];
            const expanded = expandedPostId === post.id;
            return (
              <article key={post.id} className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                      {post.category}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-white">{post.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {post.author_name}
                      {post.author_department ? ` · ${post.author_department}` : ''}
                      {post.created_at ? ` · ${new Date(post.created_at).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => handleReport(post.id)} className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-500/10 hover:text-amber-400" title="Report post">
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                    {post.is_owner && (
                      <button type="button" onClick={() => handleDeletePost(post.id)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400" title="Delete post">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{post.description}</p>

                <div className="mt-4 flex items-center gap-4 border-t border-slate-800 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 transition ${
                      post.liked_by_me ? 'text-rose-400' : 'text-slate-400 hover:text-rose-300'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${post.liked_by_me ? 'fill-current' : ''}`} />
                    {post.likes_count || 0}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleComments(post.id)}
                    className="inline-flex items-center gap-1.5 text-slate-400 hover:text-indigo-300"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Comments
                  </button>
                </div>

                {expanded && (
                  <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-4">
                    <div className="space-y-2">
                      {comments.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs ${
                            c.parent_id ? 'ml-6 border-l-2 border-l-indigo-500/40' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-indigo-300">{c.author_name}</span>
                            <div className="flex items-center gap-2">
                              <button type="button" onClick={() => setReplyToId(c.id)} className="text-[11px] text-slate-400 hover:text-white">
                                Reply
                              </button>
                              {c.is_owner && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deletePostComment(accessToken, c.id);
                                    setCommentsByPost((p) => ({
                                      ...p,
                                      [post.id]: (p[post.id] || []).filter((x) => x.id !== c.id),
                                    }));
                                  }}
                                  className="text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1 text-slate-200">{c.content}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={replyToId ? 'Write a reply...' : 'Write a comment...'}
                        className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(post.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs text-white hover:bg-indigo-500"
                      >
                        <Send className="h-3.5 w-3.5" /> Post
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
