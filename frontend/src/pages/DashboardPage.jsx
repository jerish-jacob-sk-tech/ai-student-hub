import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  GraduationCap,
  HelpCircle,
  Menu,
  MessageSquare,
  Moon,
  RefreshCw,
  Save,
  Search,
  Settings,
  Sun,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import AiAssistant from '../components/AiAssistant';
import CodingLab from '../components/CodingLab';
import CommunityForum from '../components/CommunityForum';
import EmptyState from '../components/EmptyState';
import FlashcardsView from '../components/FlashcardsView';
import MyCourses from '../components/MyCourses';
import NotesGenerator from '../components/NotesGenerator';
import NotificationsCenter from '../components/NotificationsCenter';
import PlacementPrep from '../components/PlacementPrep';
import QuizGenerator from '../components/QuizGenerator';
import SettingsView from '../components/SettingsView';
import Sidebar, { NAV_ITEMS } from '../components/Sidebar';
import StatCard from '../components/StatCard';
import StudentCharacter, { getStoredGender, setStoredGender } from '../components/StudentCharacter';
import StudentPlanner from '../components/StudentPlanner';
import StudyMaterials from '../components/StudyMaterials';
import { useAuth } from '../context/AuthContext';
import { checkBackendHealth, fetchDashboardSummary } from '../lib/api';

const MODULE_META = {};

const EMPTY_STATS = {
  documents: 0,
  notes: 0,
  conversations: 0,
  tasks: 0,
  quizzes: 0,
};

export default function DashboardPage() {
  const { user, session, profile, signOut, saveProfile } = useAuth();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [gender, setGender] = useState(() => getStoredGender(user));
  const [theme, setTheme] = useState(() => localStorage.getItem('ash_theme') || 'dark');

  const handleGenderSwitch = (next) => {
    setGender(next);
    setStoredGender(next);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('ash_theme', next);
    document.documentElement.dataset.theme = next;
  };

  const [summary, setSummary] = useState({
    stats: EMPTY_STATS,
    recent_activities: [],
    upcoming_assignments: [],
  });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  const [health, setHealth] = useState({ status: 'loading' });

  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [college, setCollege] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student';
  const displayDept = profile?.department || user?.user_metadata?.department || 'Not set';
  const displayCollege = profile?.college || user?.user_metadata?.college || 'Not set';
  const displayEmail = profile?.email || user?.email || '';

  useEffect(() => {
    setFullName(profile?.full_name || user?.user_metadata?.full_name || '');
    setDepartment(profile?.department || user?.user_metadata?.department || '');
    setCollege(profile?.college || user?.user_metadata?.college || '');
    setAvatarUrl(profile?.avatar_url || '');
  }, [profile, user]);

  const loadHealth = useCallback(async () => {
    try {
      await checkBackendHealth();
      setHealth({ status: 'ok' });
    } catch {
      setHealth({ status: 'error' });
    }
  }, []);

  const loadSummary = useCallback(async () => {
    if (!session?.access_token) {
      setSummaryLoading(false);
      return;
    }
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const data = await fetchDashboardSummary(session.access_token);
      setSummary({
        stats: { ...EMPTY_STATS, ...(data.stats || {}) },
        recent_activities: data.recent_activities || [],
        upcoming_assignments: data.upcoming_assignments || [],
      });
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Unable to load dashboard data from Supabase.');
    } finally {
      setSummaryLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    loadHealth();
    loadSummary();
  }, [loadHealth, loadSummary]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      await saveProfile({
        full_name: fullName.trim(),
        department: department.trim(),
        college: college.trim(),
        avatar_url: avatarUrl.trim(),
      });
      setSaveMessage('Profile updated successfully.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab);

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        onLogout={signOut}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        userEmail={displayEmail}
      />

      <div className="flex min-w-0 flex-1 flex-col pb-14 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) setSidebarOpen(true);
                else setSidebarCollapsed((c) => !c);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800"
              aria-label="Toggle navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-semibold text-white sm:text-base">
              {currentNav?.label || 'Dashboard'}
            </h1>
          </div>

          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && quickSearch.trim()) {
                  const q = quickSearch.toLowerCase();
                  const hit = NAV_ITEMS.find((n) => n.label.toLowerCase().includes(q));
                  if (hit) setActiveTab(hit.id);
                }
              }}
              placeholder="Search tools, courses, discussions..."
              className="w-full rounded-full border border-slate-700 bg-slate-950/60 py-1.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800"
              title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px] text-amber-400" /> : <Moon className="h-[18px] w-[18px] text-indigo-400" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800"
              title="Notifications"
              aria-label="Open notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
            </button>

            <div className="hidden items-center gap-1.5 rounded-full border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] sm:flex">
              {health.status === 'ok' ? (
                <span className="flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Online
                </span>
              ) : health.status === 'error' ? (
                <span className="flex items-center gap-1 text-rose-400">
                  <XCircle className="h-3.5 w-3.5" />
                  Offline
                </span>
              ) : (
                <span className="text-slate-400">...</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-indigo-600 text-xs font-semibold uppercase text-white transition hover:opacity-90"
              title="Open Profile"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <StudentCharacter gender={gender} variant="avatar" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <section
                className={`rounded-3xl border p-6 shadow-sm transition-colors ${
                  gender === 'female'
                    ? 'border-[#f4d1be]/60 bg-gradient-to-r from-[#ffe6d5]/20 via-slate-900 to-slate-900'
                    : 'border-indigo-500/25 bg-gradient-to-r from-indigo-500/10 via-slate-900 to-slate-900'
                }`}
              >
                <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">
                  <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                    <StudentCharacter gender={gender} variant="banner" />
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-indigo-300">
                        Welcome back
                      </p>
                      <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                        Hello, {displayName}
                      </h2>
                      <p className="mt-1 text-sm text-slate-400">
                        {displayDept} · {displayCollege}
                      </p>
                      <div className="mt-3 inline-flex rounded-full border border-slate-700 bg-slate-950/60 p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleGenderSwitch('male')}
                          className={`rounded-full px-3 py-1 font-medium transition ${
                            gender === 'male' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                          }`}
                        >
                          Male
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenderSwitch('female')}
                          className={`rounded-full px-3 py-1 font-medium transition ${
                            gender === 'female' ? 'bg-[#e8849a] text-white' : 'text-slate-400'
                          }`}
                        >
                          Female
                        </button>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={loadSummary}
                    disabled={summaryLoading}
                    className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${summaryLoading ? 'animate-spin' : ''}`} />
                    Refresh Data
                  </button>
                </div>
              </section>

              {summaryError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{summaryError}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'assistant', label: 'AI Assistant', icon: Bot },
                  { id: 'materials', label: 'Upload PDF', icon: FileText },
                  { id: 'quizzes', label: 'Quiz Generator', icon: HelpCircle },
                  { id: 'community', label: 'Community', icon: Users },
                  { id: 'coding', label: 'Coding Lab', icon: Code2 },
                  { id: 'planner', label: 'Planner', icon: Calendar },
                ].map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setActiveTab(chip.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500/40 hover:text-indigo-400"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Study Materials"
                  value={summary.stats.documents}
                  icon={FileText}
                  hint="Uploaded documents in Supabase"
                  loading={summaryLoading}
                />
                <StatCard
                  label="Study Notes"
                  value={summary.stats.notes}
                  icon={BookOpen}
                  hint="Saved notes in your workspace"
                  loading={summaryLoading}
                />
                <StatCard
                  label="AI Conversations"
                  value={summary.stats.conversations}
                  icon={MessageSquare}
                  hint="Recorded chat threads"
                  loading={summaryLoading}
                />
                <StatCard
                  label="Study Tasks"
                  value={summary.stats.tasks}
                  icon={Calendar}
                  hint="Tracked tasks & assignments"
                  loading={summaryLoading}
                />
              </section>

              <section className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                      <Clock className="h-4 w-4 text-indigo-400" />
                      Recent Activities
                    </h3>
                    <span className="text-xs text-slate-500">Live from Supabase</span>
                  </div>

                  {summaryLoading ? (
                    <div className="space-y-3">
                      <div className="h-12 animate-pulse rounded-xl bg-slate-800/70" />
                      <div className="h-12 animate-pulse rounded-xl bg-slate-800/70" />
                    </div>
                  ) : summary.recent_activities.length > 0 ? (
                    <ul className="space-y-3">
                      {summary.recent_activities.map((item) => (
                        <li
                          key={`${item.type}-${item.id}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-4 py-3 text-sm"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {item.type === 'document' ? (
                              <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
                            ) : (
                              <Calendar className="h-4 w-4 shrink-0 text-emerald-400" />
                            )}
                            <span className="truncate text-slate-200">{item.title}</span>
                          </div>
                          <span className="shrink-0 text-xs text-slate-500">
                            {item.timestamp ? new Date(item.timestamp).toLocaleDateString() : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      icon={Clock}
                      title="No recent activity yet"
                      description="Once you upload study materials or add study tasks, your real activity will appear here."
                    />
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                      <User className="h-4 w-4 text-indigo-400" />
                      Student Profile
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('profile')}
                      className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                    >
                      Edit
                    </button>
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div className="rounded-xl border border-slate-800/70 bg-slate-950/50 px-3.5 py-2.5">
                      <dt className="text-[11px] uppercase tracking-wider text-slate-500">Name</dt>
                      <dd className="mt-0.5 font-medium text-slate-200">{displayName}</dd>
                    </div>
                    <div className="rounded-xl border border-slate-800/70 bg-slate-950/50 px-3.5 py-2.5">
                      <dt className="text-[11px] uppercase tracking-wider text-slate-500">Email</dt>
                      <dd className="mt-0.5 break-all text-xs text-slate-300">{displayEmail}</dd>
                    </div>
                    <div className="rounded-xl border border-slate-800/70 bg-slate-950/50 px-3.5 py-2.5">
                      <dt className="text-[11px] uppercase tracking-wider text-slate-500">Department</dt>
                      <dd className="mt-0.5 text-slate-200">{displayDept}</dd>
                    </div>
                    <div className="rounded-xl border border-slate-800/70 bg-slate-950/50 px-3.5 py-2.5">
                      <dt className="text-[11px] uppercase tracking-wider text-slate-500">College</dt>
                      <dd className="mt-0.5 text-slate-200">{displayCollege}</dd>
                    </div>
                  </dl>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                    <Calendar className="h-4 w-4 text-indigo-400" />
                    Upcoming Assignments
                  </h3>
                  <span className="text-xs text-slate-500">From study_tasks</span>
                </div>

                {summaryLoading ? (
                  <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
                ) : summary.upcoming_assignments.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {summary.upcoming_assignments.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-4"
                      >
                        <p className="text-sm font-medium text-white">{task.title || 'Untitled Task'}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {task.due_date ? `Due: ${new Date(task.due_date).toLocaleDateString()}` : 'No due date set'}
                        </p>
                        {task.status && (
                          <span className="mt-2 inline-block rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                            {task.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Calendar}
                    title="No upcoming assignments"
                    description="Your assignment tracker is clear. Tasks stored in Supabase will appear here automatically."
                  />
                )}
              </section>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 lg:col-span-2">
                <div className="mb-5 flex items-center gap-2.5">
                  <User className="h-5 w-5 text-indigo-400" />
                  <h2 className="text-lg font-semibold text-white">My Student Profile</h2>
                </div>

                {saveMessage && (
                  <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    {saveMessage}
                  </div>
                )}

                {saveError && (
                  <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {saveError}
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-fullname" className="mb-1.5 block text-xs font-medium text-slate-300">
                        Full Name
                      </label>
                      <input
                        id="prof-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                        Email
                      </label>
                      <input
                        id="prof-email"
                        type="email"
                        disabled
                        value={displayEmail}
                        className="w-full cursor-not-allowed rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-sm text-slate-400"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-dept" className="mb-1.5 block text-xs font-medium text-slate-300">
                        Department
                      </label>
                      <input
                        id="prof-dept"
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-college" className="mb-1.5 block text-xs font-medium text-slate-300">
                        College
                      </label>
                      <input
                        id="prof-college"
                        type="text"
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="prof-avatar" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Avatar URL
                    </label>
                    <input
                      id="prof-avatar"
                      type="url"
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="https://example.com/avatar.png"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </section>

              <aside className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6">
                <h3 className="mb-3 text-sm font-semibold text-white">Account Metadata</h3>
                <dl className="space-y-3 text-xs">
                  <div>
                    <dt className="text-slate-400">User ID</dt>
                    <dd className="mt-0.5 break-all font-mono text-slate-300">{user?.id}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Profile Created</dt>
                    <dd className="mt-0.5 text-slate-300">
                      {profile?.created_at ? new Date(profile.created_at).toLocaleString() : 'Synced on signup'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Access Control</dt>
                    <dd className="mt-0.5 text-emerald-400">RLS: Own profile only</dd>
                  </div>
                </dl>
              </aside>
            </div>
          )}

          {activeTab === 'assistant' && (
            <AiAssistant accessToken={session?.access_token} studentName={displayName} />
          )}

          {activeTab === 'materials' && (
            <StudyMaterials accessToken={session?.access_token} />
          )}

          {activeTab === 'notes' && (
            <NotesGenerator accessToken={session?.access_token} />
          )}

          {activeTab === 'quizzes' && (
            <QuizGenerator accessToken={session?.access_token} />
          )}

          {activeTab === 'flashcards' && (
            <FlashcardsView accessToken={session?.access_token} />
          )}

          {activeTab === 'planner' && (
            <StudentPlanner accessToken={session?.access_token} />
          )}

          {activeTab === 'community' && (
            <CommunityForum accessToken={session?.access_token} />
          )}

          {activeTab === 'notifications' && (
            <NotificationsCenter accessToken={session?.access_token} />
          )}

          {activeTab === 'courses' && (
            <MyCourses accessToken={session?.access_token} />
          )}

          {activeTab === 'coding' && (
            <CodingLab accessToken={session?.access_token} />
          )}

          {activeTab === 'placement' && (
            <PlacementPrep accessToken={session?.access_token} />
          )}

          {activeTab === 'settings' && <SettingsView />}

          {MODULE_META[activeTab] && (
            <section className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-8">
              <EmptyState
                icon={MODULE_META[activeTab].icon}
                title={`${MODULE_META[activeTab].title} — Ready for Next Stage`}
                description={MODULE_META[activeTab].description}
              />
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
