import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Loader2,
  Save,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  fetchPlacementProgress,
  generatePlacementQuestions,
  listHrNotes,
  listHrQuestions,
  listPlacementQuestions,
  saveHrNote,
  savePlacementAttempt,
} from '../lib/api';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'aptitude', label: 'Aptitude' },
  { id: 'reasoning', label: 'Logical Reasoning' },
  { id: 'verbal', label: 'Verbal Ability' },
  { id: 'technical', label: 'Technical' },
];

export default function PlacementPrep({ accessToken }) {
  const [tab, setTab] = useState('practice');
  const [category, setCategory] = useState('all');
  const [questions, setQuestions] = useState([]);
  const [hrQuestions, setHrQuestions] = useState([]);
  const [hrDrafts, setHrDrafts] = useState({});
  const [progress, setProgress] = useState(null);

  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken) return;
    setError('');
    try {
      const [qs, hrq, hrn, prog] = await Promise.all([
        listPlacementQuestions(accessToken, category),
        listHrQuestions(accessToken),
        listHrNotes(accessToken).catch(() => []),
        fetchPlacementProgress(accessToken).catch(() => null),
      ]);
      setQuestions(qs || []);
      setHrQuestions(hrq || []);
      const drafts = {};
      (hrn || []).forEach((n) => { drafts[n.question] = n.answer; });
      setHrDrafts(drafts);
      setProgress(prog);
      setAnswers({});
      setSubmitted(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement data.');
    }
  }, [accessToken, category]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!timerActive || submitted || secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerActive, submitted, secondsLeft]);

  const handleGenerateAi = async () => {
    setGenerating(true);
    setError('');
    try {
      const aiQs = await generatePlacementQuestions(accessToken, {
        category: category === 'all' ? 'aptitude' : category,
        count: 3,
      });
      if (aiQs?.length > 0) {
        setQuestions((prev) => [...aiQs, ...prev]);
        setSubmitted(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI questions.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitTest = async () => {
    const score = questions.filter((q) => answers[q.id] === q.correct_answer).length;
    setSubmitted(true);
    setTimerActive(false);
    try {
      await savePlacementAttempt(accessToken, {
        category: category === 'all' ? 'mixed' : category,
        score,
        total_questions: Math.max(questions.length, 1),
      });
      const prog = await fetchPlacementProgress(accessToken).catch(() => null);
      setProgress(prog);
    } catch {
      // Score still shown locally even if history table isn't migrated yet
    }
  };

  const score = questions.filter((q) => answers[q.id] === q.correct_answer).length;
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'practice', label: 'Practice & Mock Test' },
            { id: 'hr', label: 'HR Interview Prep' },
            { id: 'progress', label: 'Progress' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                tab === t.id
                  ? 'border-indigo-500/40 bg-indigo-600/20 text-indigo-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'practice' && (
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-300">
              <Clock className="h-3.5 w-3.5 text-indigo-400" /> {mins}:{secs}
            </span>
            <button
              type="button"
              onClick={() => {
                setSecondsLeft(300);
                setTimerActive(true);
                setSubmitted(false);
                setAnswers({});
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-300 hover:bg-slate-800"
            >
              Start Timer
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'practice' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs ${
                    category === c.id
                      ? 'border-indigo-500/40 bg-indigo-500/20 text-indigo-300'
                      : 'border-slate-700 bg-slate-950 text-slate-400'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateAi}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Generate AI Questions
            </button>
          </div>

          {submitted && (
            <div className="flex items-center gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-950/30 p-4 text-sm text-white">
              <Award className="h-6 w-6 text-indigo-400" />
              <span>
                Mock Test Score: <strong>{score} / {questions.length}</strong> (
                {questions.length > 0 ? Math.round((score / questions.length) * 100) : 0}%)
              </span>
            </div>
          )}

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const picked = answers[q.id];
              const isCorrect = picked === q.correct_answer;
              return (
                <div key={q.id} className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 text-sm">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-300">
                    {q.category} · {q.topic}
                  </p>
                  <p className="mt-1 font-medium text-white">
                    Q{idx + 1}. {q.question}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(q.options || []).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                        className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                          picked === opt
                            ? 'border-indigo-500 bg-indigo-600/20 text-white'
                            : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {submitted && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-950/70 p-2.5 text-xs">
                      {isCorrect ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div>
                        <p className="text-slate-200">Correct: <strong>{q.correct_answer}</strong></p>
                        <p className="text-slate-400">{q.explanation}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {questions.length > 0 && !submitted && (
            <button
              type="button"
              onClick={handleSubmitTest}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500"
            >
              Submit Mock Test
            </button>
          )}
        </div>
      )}

      {tab === 'hr' && (
        <div className="space-y-4">
          {savedMsg && <p className="text-xs text-emerald-400">{savedMsg}</p>}
          {hrQuestions.map((hq) => (
            <div key={hq.question} className="space-y-2 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white">{hq.question}</h3>
              </div>
              <p className="text-xs text-slate-400">{hq.guidance}</p>
              <textarea
                rows={3}
                value={hrDrafts[hq.question] || ''}
                onChange={(e) => setHrDrafts((p) => ({ ...p, [hq.question]: e.target.value }))}
                placeholder="Draft your personal answer..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  setSavedMsg('');
                  await saveHrNote(accessToken, hq.question, hrDrafts[hq.question] || '');
                  setSavedMsg('HR answer saved.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Save className="h-3.5 w-3.5" /> Save Answer
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'progress' && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <p className="text-xs text-slate-400">Mock Tests</p>
            <p className="mt-1 text-2xl font-bold text-white">{progress?.total_tests || 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <p className="text-xs text-slate-400">Questions Attempted</p>
            <p className="mt-1 text-2xl font-bold text-white">{progress?.total_questions_attempted || 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <p className="text-xs text-slate-400">Correct Answers</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400">{progress?.total_correct || 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <p className="text-xs text-slate-400">Average Score</p>
            <p className="mt-1 text-2xl font-bold text-indigo-300">{progress?.average_percentage || 0}%</p>
          </div>
        </div>
      )}
    </div>
  );
}
