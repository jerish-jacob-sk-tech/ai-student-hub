import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { createCourse, deleteCourse, listCourses, updateCourse } from '../lib/api';

const SEMESTERS = ['All', 'Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'];

export default function MyCourses({ accessToken }) {
  const [courses, setCourses] = useState([]);
  const [semester, setSemester] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    course_type: 'college',
    title: '',
    subject_code: '',
    semester: 'Semester 1',
    faculty: '',
    description: '',
    course_url: '',
    notes: '',
    progress_percent: 0,
  });

  const loadCourses = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const data = await listCourses(accessToken, { semester, search });
      setCourses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load courses.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, semester, search]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setError('');
    try {
      const created = await createCourse(accessToken, {
        ...form,
        progress_percent: Number(form.progress_percent),
      });
      setCourses((prev) => [created, ...prev]);
      setForm({
        course_type: 'college',
        title: '',
        subject_code: '',
        semester: 'Semester 1',
        faculty: '',
        description: '',
        course_url: '',
        notes: '',
        progress_percent: 0,
      });
      setShowForm(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProgressBump = async (course, nextVal) => {
    const clamped = Math.max(0, Math.min(100, nextVal));
    try {
      const updated = await updateCourse(accessToken, course.id, {
        progress_percent: clamped,
        status: clamped === 100 ? 'completed' : 'ongoing',
      });
      setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteCourse(accessToken, id);
      setCourses((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const completedCount = courses.filter((c) => c.status === 'completed').length;
  const ongoingCount = courses.filter((c) => c.status !== 'completed').length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-400">Total Courses</p>
          <p className="mt-1 text-2xl font-bold text-white">{courses.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-400">Completed</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">{completedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-400">Ongoing</p>
          <p className="mt-1 text-2xl font-bold text-indigo-300">{ongoingCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subjects or courses..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" /> Add Course
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-5 sm:grid-cols-2">
          <select
            value={form.course_type}
            onChange={(e) => setForm((p) => ({ ...p, course_type: e.target.value }))}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="college">College Subject</option>
            <option value="online">Online Course</option>
          </select>
          <select
            value={form.semester}
            onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            {SEMESTERS.filter((s) => s !== 'All').map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input required type="text" placeholder="Course / Subject Title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
          <input type="text" placeholder="Subject Code (optional)" value={form.subject_code} onChange={(e) => setForm((p) => ({ ...p, subject_code: e.target.value }))} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
          <input type="text" placeholder="Faculty / Instructor" value={form.faculty} onChange={(e) => setForm((p) => ({ ...p, faculty: e.target.value }))} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
          <input type="url" placeholder="Course Link (optional)" value={form.course_url} onChange={(e) => setForm((p) => ({ ...p, course_url: e.target.value }))} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
          <textarea rows={2} placeholder="Description or notes" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2" />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500">Save Course</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-slate-900/80" />
          <div className="h-36 animate-pulse rounded-2xl bg-slate-900/80" />
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-12 text-center">
          <GraduationCap className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          <p className="text-sm font-medium text-slate-200">No courses added yet</p>
          <p className="mt-1 text-xs text-slate-500">Add your college subjects or online courses to track progress.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((c) => (
            <div key={c.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                      <BookOpen className="h-3 w-3" />
                      {c.course_type === 'college' ? c.semester : 'Online Course'}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-white">
                      {c.title} {c.subject_code ? <span className="text-xs text-slate-400">({c.subject_code})</span> : null}
                    </h3>
                    {c.faculty && <p className="mt-0.5 text-xs text-slate-400">{c.faculty}</p>}
                  </div>
                  <button type="button" onClick={() => handleDelete(c.id)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {c.description && <p className="mt-2 text-xs text-slate-300">{c.description}</p>}
                {c.course_url && (
                  <a href={c.course_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300">
                    Open resource <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Progress: {c.progress_percent}%</span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => handleProgressBump(c, (c.progress_percent || 0) - 20)} className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800">-20%</button>
                    <button type="button" onClick={() => handleProgressBump(c, (c.progress_percent || 0) + 20)} className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-indigo-300 hover:bg-slate-800">+20%</button>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${c.progress_percent === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                    style={{ width: `${c.progress_percent || 0}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
