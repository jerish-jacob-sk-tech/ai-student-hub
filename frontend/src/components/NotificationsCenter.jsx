import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  deleteNotificationItem,
  fetchNotificationCenter,
  fetchUserPreferences,
  markAllNotificationsRead,
  setNotificationRead,
  updateUserPreferences,
} from '../lib/api';

const PREF_LABELS = [
  { key: 'notify_assignments', label: 'Assignment deadlines' },
  { key: 'notify_exams', label: 'Exam reminders' },
  { key: 'notify_study', label: 'Study session reminders' },
  { key: 'notify_community', label: 'Community comments & replies' },
  { key: 'show_upcoming_on_dashboard', label: 'Show upcoming tasks on dashboard' },
  { key: 'show_community_on_dashboard', label: 'Show community widget on dashboard' },
];

export default function NotificationsCenter({ accessToken }) {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [prefs, setPrefs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingMsg, setSavingMsg] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const [center, userPrefs] = await Promise.all([
        fetchNotificationCenter(accessToken),
        fetchUserPreferences(accessToken),
      ]);
      setItems(center?.items || []);
      setUnreadCount(center?.unread_count || 0);
      setPrefs(userPrefs || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(accessToken);
      setItems((p) => p.map((x) => ({ ...x, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleRead = async (item) => {
    try {
      const next = !item.is_read;
      await setNotificationRead(accessToken, item.id, next);
      setItems((p) => p.map((x) => (x.id === item.id ? { ...x, is_read: next } : x)));
      setUnreadCount((c) => (next ? Math.max(0, c - 1) : c + 1));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id, wasUnread) => {
    try {
      await deleteNotificationItem(accessToken, id);
      setItems((p) => p.filter((x) => x.id !== id));
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTogglePref = async (key) => {
    setSavingMsg('');
    const nextVal = !prefs[key];
    setPrefs((p) => ({ ...p, [key]: nextVal }));
    try {
      await updateUserPreferences(accessToken, { [key]: nextVal });
      setSavingMsg('Preferences saved.');
    } catch (err) {
      setError(err.message);
      setPrefs((p) => ({ ...p, [key]: !nextVal }));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">
              Notification Center
              {unreadCount > 0 && (
                <span className="ml-2 rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">
                  {unreadCount} unread
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-2.5">
            <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
            <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-12 text-center">
            <Bell className="mx-auto mb-2 h-8 w-8 text-slate-600" />
            <p className="text-sm font-medium text-slate-300">All caught up!</p>
            <p className="mt-1 text-xs text-slate-500">
              Assignment deadlines, exam reminders, and community updates will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs transition ${
                  n.is_read
                    ? 'border-slate-800 bg-slate-950/40 text-slate-400'
                    : 'border-indigo-500/30 bg-indigo-950/25 text-slate-100'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-indigo-400" />}
                    <span className="font-semibold">{n.title}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-400">
                      {n.category || 'reminder'}
                    </span>
                  </div>
                  <p className="text-slate-400">{n.message}</p>
                  {n.created_at && (
                    <p className="text-[11px] text-slate-500">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleRead(n)}
                    className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-indigo-300 hover:bg-slate-800"
                  >
                    {n.is_read ? 'Unread' : 'Read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id, !n.is_read)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                    title="Delete notification"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-4">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Preferences</h3>
        </div>
        {savingMsg && (
          <p className="flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> {savingMsg}
          </p>
        )}
        <div className="space-y-2.5">
          {PREF_LABELS.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key] ?? true)}
                onChange={() => handleTogglePref(item.key)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
