import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  createAssignment,
  createExam,
  createStudySession,
  createTimetableEntry,
  deleteAssignment,
  deleteExam,
  deleteStudySession,
  deleteTimetableEntry,
  generateExamRevision,
  generateStudyPlan,
  listAssignments,
  listExams,
  listNotifications,
  listStudyPlans,
  listStudySessions,
  listTimetable,
  markNotificationRead,
  updateAssignment,
  updateExam,
  updateStudySession,
} from '../lib/api';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TABS = [
  { id: 'planner', label: 'Study Planner', icon: Clock },
  { id: 'timetable', label: 'Timetable', icon: Calendar },
  { id: 'assignments', label: 'Assignments', icon: ClipboardList },
  { id: 'exams', label: 'Exams', icon: GraduationCap },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export default function StudentPlanner({ accessToken }) {
  const [subTab, setSubTab] = useState('planner');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [exams, setExams] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Forms
  const [sessionForm, setSessionForm] = useState({ subject: '', goal: '', duration_minutes: 45 });
  const [planForm, setPlanForm] = useState({ title: 'Weekly Study Plan', subjects: '', goal: '', hours_per_day: 2 });
  const [ttForm, setTtForm] = useState({ day_of_week: 'Monday', subject: '', faculty_name: '', classroom: '', start_time: '09:00', end_time: '10:00' });
  const [assignForm, setAssignForm] = useState({ subject: '', title: '', description: '', due_date: '' });
  const [examForm, setExamForm] = useState({ subject: '', exam_date: '', syllabus_topics: '', completed_percent: 0 });

  const loadAll = useCallback(async () => {
    if (!accessToken) return;
    setError('');
    try {
      const [s, p, t, a, e, n] = await Promise.all([
        listStudySessions(accessToken),
        listStudyPlans(accessToken),
        listTimetable(accessToken),
        listAssignments(accessToken),
        listExams(accessToken),
        listNotifications(accessToken),
      ]);
      setSessions(s || []);
      setPlans(p || []);
      setTimetable(t || []);
      setAssignments(a || []);
      setExams(e || []);
      setNotifications(n || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load planner data.');
    }
  }, [accessToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleAddSession = async (e) => {
    e.preventDefault();
    if (!sessionForm.subject.trim()) return;
    try {
      const created = await createStudySession(accessToken, {
        ...sessionForm,
        duration_minutes: Number(sessionForm.duration_minutes),
      });
      setSessions((p) => [created, ...p]);
      setSessionForm({ subject: '', goal: '', duration_minutes: 45 });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    const subjects = planForm.subjects.split(',').map((s) => s.trim()).filter(Boolean);
    if (subjects.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const created = await generateStudyPlan(accessToken, {
        title: planForm.title || 'Weekly Study Plan',
        plan_type: 'weekly',
        subjects,
        goal: planForm.goal,
        hours_per_day: Number(planForm.hours_per_day),
      });
      setPlans((p) => [created, ...p]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddTimetable = async (e) => {
    e.preventDefault();
    if (!ttForm.subject.trim()) return;
    try {
      const created = await createTimetableEntry(accessToken, ttForm);
      setTimetable((p) => [...p, created]);
      setTtForm((p) => ({ ...p, subject: '', faculty_name: '', classroom: '' }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddAssignment = async (e) => {
    e.preventDefault();
    if (!assignForm.title.trim() || !assignForm.due_date) return;
    try {
      const created = await createAssignment(accessToken, assignForm);
      setAssignments((p) => [...p, created]);
      setAssignForm({ subject: '', title: '', description: '', due_date: '' });
      const n = await listNotifications(accessToken);
      setNotifications(n || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddExam = async (e) => {
    e.preventDefault();
    if (!examForm.subject.trim() || !examForm.exam_date) return;
    try {
      const created = await createExam(accessToken, {
        ...examForm,
        completed_percent: Number(examForm.completed_percent),
      });
      setExams((p) => [...p, created]);
      setExamForm({ subject: '', exam_date: '', syllabus_topics: '', completed_percent: 0 });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerateRevision = async (examId) => {
    setBusy(true);
    setError('');
    try {
      const updated = await generateExamRevision(accessToken, examId);
      setExams((p) => p.map((ex) => (ex.id === updated.id ? updated : ex)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                active
                  ? 'border-indigo-500/40 bg-indigo-600/20 text-indigo-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.id === 'notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {subTab === 'planner' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
            <h3 className="text-sm font-semibold text-white">Study Sessions</h3>
            <form onSubmit={handleAddSession} className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Subject"
                value={sessionForm.subject}
                onChange={(e) => setSessionForm((p) => ({ ...p, subject: e.target.value }))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Goal"
                value={sessionForm.goal}
                onChange={(e) => setSessionForm((p) => ({ ...p, goal: e.target.value }))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="space-y-2">
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-500">No study sessions yet.</p>
              ) : (
                sessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs">
                    <button
                      type="button"
                      onClick={async () => {
                        const upd = await updateStudySession(accessToken, s.id, { completed: !s.completed });
                        setSessions((p) => p.map((x) => (x.id === upd.id ? upd : x)));
                      }}
                      className="flex items-center gap-2 text-left"
                    >
                      <CheckCircle2 className={`h-4 w-4 ${s.completed ? 'text-emerald-400' : 'text-slate-600'}`} />
                      <span className={s.completed ? 'line-through text-slate-500' : 'text-slate-200'}>
                        {s.subject} {s.goal ? `— ${s.goal}` : ''} ({s.duration_minutes}m)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteStudySession(accessToken, s.id);
                        setSessions((p) => p.filter((x) => x.id !== s.id));
                      }}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
            <h3 className="text-sm font-semibold text-white">AI Schedule Generator</h3>
            <form onSubmit={handleGeneratePlan} className="space-y-2.5">
              <input
                type="text"
                placeholder="Subjects (comma-separated, e.g. DSA, DBMS, OS)"
                value={planForm.subjects}
                onChange={(e) => setPlanForm((p) => ({ ...p, subjects: e.target.value }))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Goal"
                  value={planForm.goal}
                  onChange={(e) => setPlanForm((p) => ({ ...p, goal: e.target.value }))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="12"
                  value={planForm.hours_per_day}
                  onChange={(e) => setPlanForm((p) => ({ ...p, hours_per_day: e.target.value }))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Generate AI Schedule
              </button>
            </form>
            {plans[0] && (
              <div className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                {plans[0].ai_schedule}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'timetable' && (
        <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <form onSubmit={handleAddTimetable} className="grid gap-2 sm:grid-cols-6">
            <select
              value={ttForm.day_of_week}
              onChange={(e) => setTtForm((p) => ({ ...p, day_of_week: e.target.value }))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="text" placeholder="Subject" value={ttForm.subject} onChange={(e) => setTtForm((p) => ({ ...p, subject: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white" />
            <input type="text" placeholder="Faculty" value={ttForm.faculty_name} onChange={(e) => setTtForm((p) => ({ ...p, faculty_name: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white" />
            <input type="text" placeholder="Room" value={ttForm.classroom} onChange={(e) => setTtForm((p) => ({ ...p, classroom: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white" />
            <input type="text" placeholder="09:00-10:00" value={ttForm.start_time} onChange={(e) => setTtForm((p) => ({ ...p, start_time: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white" />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500">Add Class</button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DAYS.map((day) => {
              const items = timetable.filter((t) => t.day_of_week === day);
              if (items.length === 0) return null;
              return (
                <div key={day} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <p className="mb-2 text-xs font-semibold text-indigo-300">{day}</p>
                  <div className="space-y-2">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-start justify-between rounded-lg border border-slate-800/80 bg-slate-900/60 p-2 text-xs">
                        <div>
                          <p className="font-medium text-white">{item.subject}</p>
                          <p className="text-slate-400">{item.start_time} · {item.classroom || 'TBA'}</p>
                          {item.faculty_name && <p className="text-slate-500">{item.faculty_name}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteTimetableEntry(accessToken, item.id);
                            setTimetable((p) => p.filter((x) => x.id !== item.id));
                          }}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {timetable.length === 0 && <p className="text-xs text-slate-500">No timetable classes added yet.</p>}
          </div>
        </section>
      )}

      {subTab === 'assignments' && (
        <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <form onSubmit={handleAddAssignment} className="grid gap-2 sm:grid-cols-4">
            <input type="text" placeholder="Subject" value={assignForm.subject} onChange={(e) => setAssignForm((p) => ({ ...p, subject: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <input type="text" placeholder="Assignment Title" value={assignForm.title} onChange={(e) => setAssignForm((p) => ({ ...p, title: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <input type="date" value={assignForm.due_date} onChange={(e) => setAssignForm((p) => ({ ...p, due_date: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500">Add Assignment</button>
          </form>
          <div className="space-y-2">
            {assignments.length === 0 ? (
              <p className="text-xs text-slate-500">No assignments yet.</p>
            ) : (
              assignments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-white">{a.title} <span className="text-slate-400">({a.subject})</span></p>
                    <p className="text-slate-500">Due: {a.due_date}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = a.status === 'completed' ? 'pending' : 'completed';
                        const upd = await updateAssignment(accessToken, a.id, { status: next });
                        setAssignments((p) => p.map((x) => (x.id === upd.id ? upd : x)));
                      }}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                        a.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : a.status === 'overdue'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {a.status}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAssignment(accessToken, a.id);
                        setAssignments((p) => p.filter((x) => x.id !== a.id));
                      }}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {subTab === 'exams' && (
        <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <form onSubmit={handleAddExam} className="grid gap-2 sm:grid-cols-4">
            <input type="text" placeholder="Subject" value={examForm.subject} onChange={(e) => setExamForm((p) => ({ ...p, subject: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <input type="date" value={examForm.exam_date} onChange={(e) => setExamForm((p) => ({ ...p, exam_date: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <input type="text" placeholder="Syllabus topics" value={examForm.syllabus_topics} onChange={(e) => setExamForm((p) => ({ ...p, syllabus_topics: e.target.value }))} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500">Add Exam</button>
          </form>
          <div className="space-y-3">
            {exams.length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming exams added yet.</p>
            ) : (
              exams.map((ex) => (
                <div key={ex.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">{ex.subject}</p>
                      <p className="text-slate-400">Exam Date: {ex.exam_date} · Completed: {ex.completed_percent}%</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const next = Math.min(100, (ex.completed_percent || 0) + 25);
                          const upd = await updateExam(accessToken, ex.id, { completed_percent: next });
                          setExams((p) => p.map((x) => (x.id === upd.id ? upd : x)));
                        }}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                      >
                        +25%
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleGenerateRevision(ex.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/20 px-2.5 py-1 text-indigo-300 hover:bg-indigo-600/30"
                      >
                        <Sparkles className="h-3 w-3" /> Revision Plan
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteExam(accessToken, ex.id);
                          setExams((p) => p.filter((x) => x.id !== ex.id));
                        }}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {ex.revision_schedule && (
                    <div className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-slate-300">
                      {ex.revision_schedule}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {subTab === 'notifications' && (
        <section className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <p className="text-xs text-slate-400">
            In-app reminders only (push notifications are not enabled).
          </p>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs ${
                  n.is_read
                    ? 'border-slate-800 bg-slate-950/40 text-slate-500'
                    : 'border-indigo-500/30 bg-indigo-950/20 text-slate-200'
                }`}
              >
                <div>
                  <p className="font-medium">{n.title}</p>
                  <p className="text-slate-400">{n.message}</p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={async () => {
                      const upd = await markNotificationRead(accessToken, n.id, true);
                      setNotifications((p) => p.map((x) => (x.id === upd.id ? upd : x)));
                    }}
                    className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-indigo-300 hover:bg-slate-800"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
