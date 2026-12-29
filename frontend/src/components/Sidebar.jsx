import {
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  Code2,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Layers,
  LogOut,
  NotebookPen,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'materials', label: 'Study Materials', icon: FileText },
  { id: 'notes', label: 'AI Notes', icon: NotebookPen },
  { id: 'quizzes', label: 'Quiz Generator', icon: HelpCircle },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'courses', label: 'My Courses', icon: GraduationCap },
  { id: 'coding', label: 'Coding Lab', icon: Code2 },
  { id: 'planner', label: 'Student Planner', icon: Calendar },
  { id: 'placement', label: 'Placement Prep', icon: Briefcase },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_TABS = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'materials', label: 'PDFs', icon: FileText },
  { id: 'assistant', label: 'AI', icon: Bot },
  { id: 'community', label: 'Forum', icon: Users },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function Sidebar({
  activeTab,
  onSelect,
  onLogout,
  open,
  onClose,
  collapsed = false,
  userEmail,
}) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-800 bg-slate-900 transition-all duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0 w-60' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[72px]' : 'lg:w-60'}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
          <button
            type="button"
            onClick={() => onSelect('dashboard')}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="truncate text-sm font-bold tracking-tight text-white">
                Student Hub
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
                className={`flex w-full items-center gap-3.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-indigo-600/15 text-indigo-400'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
              >
                <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-2">
          {!collapsed && userEmail && (
            <p className="mb-1.5 truncate px-3 text-[11px] text-slate-400" title={userEmail}>
              {userEmail}
            </p>
          )}
          <button
            type="button"
            onClick={onLogout}
            title="Logout"
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-rose-400 transition hover:bg-rose-500/10 ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile bottom navigation bar (Instagram / YouTube inspired) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-slate-800 bg-slate-900 lg:hidden"
      >
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[10px] font-medium ${
                active ? 'text-indigo-400' : 'text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
