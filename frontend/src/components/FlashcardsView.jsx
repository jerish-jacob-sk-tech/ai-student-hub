import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Bookmark,
  Layers,
  Loader2,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  deleteFlashcard,
  generateFlashcards,
  listDocuments,
  listFlashcards,
  updateFlashcard,
} from '../lib/api';

export default function FlashcardsView({ accessToken }) {
  const [docs, setDocs] = useState([]);
  const [cards, setCards] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(6);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [docList, cardList] = await Promise.all([
        listDocuments(accessToken),
        listFlashcards(accessToken),
      ]);
      const completed = (docList || []).filter((d) => d.status === 'completed');
      setDocs(completed);
      if (completed.length > 0) setSelectedDocId((prev) => prev || completed[0].id);
      setCards(cardList || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load flashcards.');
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
      const created = await generateFlashcards(accessToken, {
        document_id: selectedDocId,
        topic: topic.trim(),
        count: Number(count),
      });
      setCards((prev) => [...created, ...prev]);
      setIndex(0);
      setFlipped(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  };

  const activeCard = cards[index];

  const handleToggleRevision = async () => {
    if (!activeCard) return;
    try {
      const updated = await updateFlashcard(
        accessToken,
        activeCard.id,
        !activeCard.needs_revision
      );
      setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update flashcard.');
    }
  };

  const handleDelete = async () => {
    if (!activeCard) return;
    try {
      await deleteFlashcard(accessToken, activeCard.id);
      setCards((prev) => prev.filter((c) => c.id !== activeCard.id));
      setIndex((i) => Math.max(0, i - 1));
      setFlipped(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete flashcard.');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-4">
        <div className="flex items-center gap-2.5">
          <Layers className="h-5 w-5 text-indigo-400" />
          <h2 className="text-base font-semibold text-white">AI Flashcards</h2>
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
              placeholder="e.g., Operating Systems"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Number of Cards</label>
            <input
              type="number"
              min={1}
              max={15}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!selectedDocId || generating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Generating...' : 'Generate Flashcards'}
          </button>
        </form>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <p className="text-xs text-slate-500">
          Total cards: {cards.length} · Marked for revision:{' '}
          {cards.filter((c) => c.needs_revision).length}
        </p>
      </section>

      <section className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 lg:col-span-8">
        {activeCard ? (
          <div className="flex w-full max-w-xl flex-col gap-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Card {index + 1} of {cards.length}
                {activeCard.topic ? ` · ${activeCard.topic}` : ''}
              </span>
              {activeCard.page_number && <span>p. {activeCard.page_number}</span>}
            </div>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border p-8 text-center transition-all duration-300 ${
                flipped
                  ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-100'
                  : 'border-indigo-500/40 bg-indigo-950/25 text-white'
              }`}
            >
              <span className="mb-3 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[11px] uppercase tracking-wider text-slate-400">
                <RotateCw className="h-3 w-3" />
                {flipped ? 'Answer (click to flip)' : 'Question (click to flip)'}
              </span>
              <p className="text-lg font-medium leading-relaxed">
                {flipped ? activeCard.back : activeCard.front}
              </p>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => {
                    setIndex((i) => Math.max(0, i - 1));
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={index >= cards.length - 1}
                  onClick={() => {
                    setIndex((i) => Math.min(cards.length - 1, i + 1));
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleRevision}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    activeCard.needs_revision
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {activeCard.needs_revision ? (
                    <BookmarkCheck className="h-3.5 w-3.5" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" />
                  )}
                  {activeCard.needs_revision ? 'Marked for Revision' : 'Mark for Revision'}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-400 hover:text-rose-400"
                  title="Delete card"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <Layers className="mx-auto mb-3 h-10 w-10 text-indigo-400/60" />
            <p className="text-sm font-medium text-slate-200">No flashcards yet</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Generate interactive flip cards from any uploaded PDF to revise key concepts quickly.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
