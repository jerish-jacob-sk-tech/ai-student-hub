import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  fetchPerformance,
  generateQuiz,
  getQuizDetail,
  listDocuments,
  listQuizzes,
  submitQuiz,
} from '../lib/api';

const Q_TYPES = [
  { id: 'mcq', label: 'MCQ' },
  { id: 'true_false', label: 'True / False' },
  { id: 'fill_blank', label: 'Fill in Blank' },
];

export default function QuizGenerator({ accessToken }) {
  const [docs, setDocs] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [performance, setPerformance] = useState(null);

  const [selectedDocId, setSelectedDocId] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [questionTypes, setQuestionTypes] = useState(['mcq', 'true_false', 'fill_blank']);

  const [activeQuiz, setActiveQuiz] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [docList, quizList, perf] = await Promise.all([
        listDocuments(accessToken),
        listQuizzes(accessToken),
        fetchPerformance(accessToken),
      ]);
      const completed = (docList || []).filter((d) => d.status === 'completed');
      setDocs(completed);
      if (completed.length > 0) setSelectedDocId((prev) => prev || completed[0].id);
      setQuizzes(quizList || []);
      setPerformance(perf);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quiz data.');
    }
  }, [accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleType = (id) => {
    setQuestionTypes((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((t) => t !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedDocId || generating) return;
    setGenerating(true);
    setError('');
    setResult(null);
    try {
      const quiz = await generateQuiz(accessToken, {
        document_id: selectedDocId,
        topic: topic.trim(),
        difficulty,
        question_count: Number(questionCount),
        question_types: questionTypes,
      });
      setActiveQuiz(quiz);
      setCurrentIdx(0);
      setAnswers({});
      setQuizzes((prev) => [quiz, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenQuiz = async (quizId) => {
    setError('');
    setResult(null);
    try {
      const detail = await getQuizDetail(accessToken, quizId);
      setActiveQuiz(detail);
      setCurrentIdx(0);
      setAnswers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open quiz.');
    }
  };

  const handleSubmit = async () => {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await submitQuiz(accessToken, activeQuiz.id, answers);
      setResult(res);
      const perf = await fetchPerformance(accessToken);
      setPerformance(perf);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const questions = activeQuiz?.questions || [];
  const currentQ = questions[currentIdx];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">AI Quiz Generator</h2>
          </div>

          <form onSubmit={handleGenerate} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Source PDF</label>
              <select
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                disabled={docs.length === 0}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              >
                {docs.length === 0 ? (
                  <option value="">No completed PDFs yet</option>
                ) : (
                  docs.map((d) => (
                    <option key={d.id} value={d.id}>{d.title}</option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Topic (optional)</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Sorting Algorithms"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Questions</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-slate-400">Question Types</label>
              <div className="flex flex-wrap gap-2">
                {Q_TYPES.map((qt) => (
                  <button
                    key={qt.id}
                    type="button"
                    onClick={() => toggleType(qt.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      questionTypes.includes(qt.id)
                        ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {qt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!selectedDocId || generating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? 'Generating Quiz...' : 'Generate Quiz'}
            </button>
          </form>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {quizzes.length > 0 && (
            <div className="border-t border-slate-800 pt-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                Recent Quizzes
              </p>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {quizzes.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleOpenQuiz(q.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-left text-xs text-slate-300 hover:border-indigo-500/40"
                  >
                    <span className="truncate">{q.title}</span>
                    <span className="shrink-0 text-[11px] text-slate-500">{q.question_count} Qs</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="flex min-h-[460px] flex-col rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 lg:col-span-8">
          {result ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/30 bg-indigo-950/40 p-5">
                <div className="flex items-center gap-3">
                  <Award className="h-9 w-9 text-indigo-400" />
                  <div>
                    <h3 className="text-xl font-bold text-white">
                      Score: {result.score} / {result.total_questions} ({result.percentage}%)
                    </h3>
                    <p className="text-xs text-slate-400">{activeQuiz?.title}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setAnswers({});
                    setCurrentIdx(0);
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  Retake Quiz
                </button>
              </div>

              <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                {result.feedback.map((f, idx) => (
                  <div
                    key={f.question_id}
                    className={`rounded-xl border p-4 text-sm ${
                      f.is_correct
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-rose-500/30 bg-rose-500/5'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {f.is_correct ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div className="space-y-1">
                        <p className="font-medium text-white">
                          Q{idx + 1}. {questions[idx]?.question_text}
                        </p>
                        <p className="text-xs text-slate-300">
                          Your answer: <span className="font-medium">{f.user_answer || '—'}</span> · Correct:{' '}
                          <span className="font-medium text-emerald-300">{f.correct_answer}</span>
                        </p>
                        {!f.is_correct && f.explanation && (
                          <p className="text-xs text-slate-400">{f.explanation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : currentQ ? (
            <div className="flex flex-1 flex-col justify-between gap-6">
              <div>
                <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Question {currentIdx + 1} of {questions.length}
                  </span>
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-indigo-300 uppercase">
                    {currentQ.question_type.replace('_', ' ')}
                  </span>
                </div>
                <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-indigo-500 transition-all"
                    style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                  />
                </div>

                <h3 className="mb-5 text-lg font-semibold text-white">{currentQ.question_text}</h3>

                {currentQ.question_type === 'fill_blank' ? (
                  <input
                    type="text"
                    value={answers[currentQ.id] || ''}
                    onChange={(e) => setAnswers((p) => ({ ...p, [currentQ.id]: e.target.value }))}
                    placeholder="Type your answer..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                ) : (
                  <div className="space-y-2.5">
                    {(currentQ.options || []).map((opt) => {
                      const picked = answers[currentQ.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, [currentQ.id]: opt }))}
                          className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition ${
                            picked
                              ? 'border-indigo-500 bg-indigo-600/20 text-white'
                              : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    Next
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    Submit Quiz
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <HelpCircle className="mb-3 h-10 w-10 text-indigo-400/60" />
              <p className="text-sm font-medium text-slate-200">No active quiz</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Generate a quiz from your uploaded PDFs or select a recent quiz on the left to start practicing.
              </p>
            </div>
          )}
        </section>
      </div>

      {performance && (
        <section className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
          <h3 className="mb-3 text-sm font-semibold text-white">Performance Overview</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs text-slate-400">Quizzes Taken</p>
              <p className="mt-1 text-2xl font-bold text-white">{performance.total_attempts}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs text-slate-400">Average Score</p>
              <p className="mt-1 text-2xl font-bold text-indigo-300">
                {performance.average_percentage}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs text-slate-400">Weak Topics (&lt;60%)</p>
              <p className="mt-1 text-xs text-amber-300">
                {performance.weak_topics?.length > 0
                  ? performance.weak_topics.join(', ')
                  : 'None yet'}
              </p>
            </div>
          </div>
          {performance.recommendations?.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-slate-400">
              {performance.recommendations.map((rec, i) => (
                <li key={i}>• {rec}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
