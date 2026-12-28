import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  NotebookPen,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  deleteStudyNote,
  generateStudyNotes,
  listDocuments,
  listStudyNotes,
} from '../lib/api';

const NOTE_TYPES = [
  { value: 'concise', label: 'Concise Notes' },
  { value: 'detailed', label: 'Detailed Notes' },
  { value: 'chapter_wise', label: 'Chapter-wise' },
  { value: 'concepts', label: 'Key Concepts & Definitions' },
  { value: 'revision', label: 'Exam Revision' },
];

export default function NotesGenerator({ accessToken }) {
  const [docs, setDocs] = useState([]);
  const [notes, setNotes] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [noteType, setNoteType] = useState('concise');
  const [topic, setTopic] = useState('');
  const [activeNote, setActiveNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const [docList, noteList] = await Promise.all([
        listDocuments(accessToken),
        listStudyNotes(accessToken),
      ]);
      const completed = (docList || []).filter((d) => d.status === 'completed');
      setDocs(completed);
      if (completed.length > 0) setSelectedDocId((prev) => prev || completed[0].id);
      setNotes(noteList || []);
      if ((noteList || []).length > 0) setActiveNote((prev) => prev || noteList[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notes.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedDocId || generating) return;
    setGenerating(true);
    setError('');
    try {
      const created = await generateStudyNotes(accessToken, {
        document_id: selectedDocId,
        note_type: noteType,
        topic: topic.trim(),
      });
      setNotes((prev) => [created, ...prev]);
      setActiveNote(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!activeNote?.content) return;
    await navigator.clipboard.writeText(activeNote.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!activeNote) return;
    const blob = new Blob([`# ${activeNote.title}\n\n${activeNote.content}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeNote.title.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id) => {
    try {
      await deleteStudyNote(accessToken, id);
      setNotes((prev) => {
        const next = prev.filter((n) => n.id !== id);
        if (activeNote?.id === id) setActiveNote(next[0] || null);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-4">
        <div className="flex items-center gap-2.5">
          <NotebookPen className="h-5 w-5 text-indigo-400" />
          <h2 className="text-base font-semibold text-white">AI Notes Generator</h2>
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
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Note Style</label>
            <select
              value={noteType}
              onChange={(e) => setNoteType(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {NOTE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Topic / Chapter (optional)</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Chapter 2: Trees"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!selectedDocId || generating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Generating Notes...' : 'Generate Notes'}
          </button>
        </form>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="border-t border-slate-800 pt-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
            Saved Notes ({notes.length})
          </p>
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <div className="h-14 animate-pulse rounded-xl bg-slate-800/70" />
            ) : notes.length === 0 ? (
              <p className="text-xs text-slate-500">Generated notes will be saved here.</p>
            ) : (
              notes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => setActiveNote(n)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                    activeNote?.id === n.id
                      ? 'border-indigo-500/50 bg-indigo-950/30 text-white'
                      : 'border-slate-800 bg-slate-950/50 text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{n.title}</p>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {n.note_type.replace('_', ' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(n.id);
                    }}
                    className="rounded p-1 text-slate-500 hover:text-rose-400"
                    title="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="flex min-h-[480px] flex-col rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 lg:col-span-8">
        {activeNote ? (
          <>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-white">{activeNote.title}</h3>
                {activeNote.page_references?.length > 0 && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-indigo-300">
                    <FileText className="h-3.5 w-3.5" />
                    Source pages: {activeNote.page_references.join(', ')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/20 px-3 py-1.5 text-xs text-indigo-300 ring-1 ring-indigo-500/30 hover:bg-indigo-600/30"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {activeNote.content}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <NotebookPen className="mb-3 h-10 w-10 text-indigo-400/60" />
            <p className="text-sm font-medium text-slate-200">No note selected</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Choose an uploaded PDF and note style on the left to generate structured study notes.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
