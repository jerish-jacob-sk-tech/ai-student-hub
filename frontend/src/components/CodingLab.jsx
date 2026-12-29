import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  listCodingProblems,
  listCodingSubmissions,
  runCodingSandbox,
  saveCodingSubmission,
} from '../lib/api';

const LANGUAGES = [
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
];

export default function CodingLab({ accessToken }) {
  const [problems, setProblems] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [output, setOutput] = useState(null);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const activeProblem = problems.find((p) => p.id === selectedId) || problems[0] || null;

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setError('');
    try {
      const [probList, subList] = await Promise.all([
        listCodingProblems(accessToken),
        listCodingSubmissions(accessToken).catch(() => []),
      ]);
      setProblems(probList || []);
      setSubmissions(subList || []);
      if (probList?.length > 0) {
        setSelectedId((prev) => prev || probList[0].id);
        setCode((prev) => prev || probList[0].starter_code?.python || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Coding Lab.');
    }
  }, [accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectProblem = (problem) => {
    setSelectedId(problem.id);
    setCode(problem.starter_code?.[language] || '');
    setOutput(null);
    setError('');
    setStatusMsg('');
  };

  const handleLanguageChange = (langId) => {
    setLanguage(langId);
    if (activeProblem) {
      setCode(activeProblem.starter_code?.[langId] || '');
    }
  };

  const runPythonInBrowser = async (sourceCode, stdinText) => {
    if (!window.loadPyodide) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('Failed to load browser Python runtime (Pyodide).'));
        document.head.appendChild(script);
      });
    }
    if (!window._pyodideInstance) {
      window._pyodideInstance = await window.loadPyodide();
    }
    const py = window._pyodideInstance;
    const escapedCode = JSON.stringify(sourceCode);
    const escapedInput = JSON.stringify(stdinText);
    const resultJson = await py.runPythonAsync(`
import io, sys, json, contextlib
sys.stdin = io.StringIO(${escapedInput})
_out = io.StringIO()
_err = ""
try:
    with contextlib.redirect_stdout(_out):
        exec(${escapedCode}, {})
except Exception as _e:
    _err = f"{type(_e).__name__}: {_e}"
json.dumps({"stdout": _out.getvalue().strip(), "stderr": _err})
`);
    return JSON.parse(resultJson);
  };

  const handleRun = async () => {
    if (!activeProblem || running) return;
    setRunning(true);
    setError('');
    setOutput(null);
    try {
      if (language === 'python') {
        const { stdout, stderr } = await runPythonInBrowser(code, activeProblem.sample_input);
        const expected = activeProblem.expected_output;
        const passed = stdout === expected && !stderr;
        setOutput({
          status: passed ? 'passed' : stderr ? 'error' : 'failed',
          stdout,
          stderr,
          expected_output: expected,
          passed_tests: passed ? 1 : 0,
          total_tests: 1,
        });
        return;
      }

      const res = await runCodingSandbox(accessToken, {
        problem_id: activeProblem.id,
        language,
        code,
      });
      setOutput(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleSave = async () => {
    if (!activeProblem || saving) return;
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      const created = await saveCodingSubmission(accessToken, {
        problem_id: activeProblem.id,
        problem_title: activeProblem.title,
        language,
        code,
        status: output?.status || 'saved',
        passed_tests: output?.passed_tests || 0,
        total_tests: output?.total_tests || 1,
        output: output?.stdout || output?.stderr || '',
      });
      setSubmissions((prev) => [created, ...prev]);
      setStatusMsg('Submission saved to Supabase.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save submission.');
    } finally {
      setSaving(false);
    }
  };

  const solvedCount = new Set(submissions.filter((s) => s.status === 'passed').map((s) => s.problem_id)).size;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Coding Problems</h2>
          </div>
          <span className="text-xs text-slate-400">{solvedCount}/{problems.length} solved</span>
        </div>

        <div className="space-y-2">
          {problems.map((p) => {
            const isSelected = activeProblem?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectProblem(p)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-indigo-500/50 bg-indigo-950/30'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                }`}
              >
                <p className="text-sm font-medium text-white">{p.title}</p>
                <p className="mt-1 text-[11px] capitalize text-slate-400">
                  {p.difficulty} · {p.topic}
                </p>
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-800 pt-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
            Recent Submissions ({submissions.length})
          </p>
          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {submissions.length === 0 ? (
              <p className="text-slate-500">Saved submissions will appear here.</p>
            ) : (
              submissions.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-1.5">
                  <span className="truncate text-slate-300">{s.problem_title}</span>
                  <span className="shrink-0 uppercase text-[10px] text-indigo-300">{s.language}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-8">
        {activeProblem && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
            <h3 className="text-base font-semibold text-white">{activeProblem.title}</h3>
            <p className="mt-1 text-slate-300">{activeProblem.description}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-900 p-2.5 font-mono text-slate-300">
                <span className="block text-[10px] uppercase text-slate-500">Sample Input</span>
                {activeProblem.sample_input}
              </div>
              <div className="rounded-lg bg-slate-900 p-2.5 font-mono text-emerald-300">
                <span className="block text-[10px] uppercase text-slate-500">Expected Output</span>
                {activeProblem.expected_output}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCode(activeProblem?.starter_code?.[language] || '')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={() => setCode('')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
            >
              <Save className="h-3.5 w-3.5" /> Save
            </button>
            <button
              type="button"
              disabled={running}
              onClick={handleRun}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Run Tests
            </button>
          </div>
        </div>

        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          rows={13}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200 focus:border-indigo-500 focus:outline-none"
        />

        {statusMsg && (
          <p className="flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> {statusMsg}
          </p>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {output && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 font-mono text-xs">
            <p className={output.status === 'passed' ? 'text-emerald-400' : 'text-rose-400'}>
              Status: {output.status.toUpperCase()} ({output.passed_tests}/{output.total_tests} passed)
            </p>
            {output.stdout && <p className="mt-1 text-slate-200">Output: {output.stdout}</p>}
            {output.stderr && <p className="mt-1 text-rose-300">Error: {output.stderr}</p>}
          </div>
        )}
      </section>
    </div>
  );
}
