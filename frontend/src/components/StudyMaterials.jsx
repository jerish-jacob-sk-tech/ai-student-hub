import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  FileText,
  Loader2,
  Send,
  Trash2,
  Upload,
  User,
  XCircle,
} from 'lucide-react';
import {
  deleteDocument,
  listDocuments,
  processUploadedPdf,
  queryDocuments,
  uploadPdfDocument,
} from '../lib/api';
import { supabase } from '../lib/supabase';

const MAX_SIZE_MB = 10;

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }) {
  const styles = {
    completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    processing: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    pending: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
    failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${styles[status] || styles.pending}`}>
      {status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
      {status === 'processing' && <Loader2 className="h-3 w-3 animate-spin" />}
      {status === 'failed' && <XCircle className="h-3 w-3" />}
      {status}
    </span>
  );
}

export default function StudyMaterials({ accessToken }) {
  const [documents, setDocuments] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [docError, setDocError] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState('');
  const bottomRef = useRef(null);

  const loadDocs = useCallback(async () => {
    if (!accessToken) return;
    setLoadingDocs(true);
    setDocError('');
    try {
      const data = await listDocuments(accessToken);
      setDocuments(Array.isArray(data) ? data : []);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Unable to load documents.');
    } finally {
      setLoadingDocs(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, asking]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setDocError('');
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setDocError('Only PDF files are supported.');
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setDocError(`File exceeds maximum allowed size of ${MAX_SIZE_MB} MB.`);
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    try {
      let created;
      if (supabase) {
        const { data: authData } = await supabase.auth.getUser();
        const userId = authData?.user?.id;
        if (!userId) throw new Error('You must be signed in to upload PDFs.');
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
        const storagePath = `${userId}/${Date.now()}_${safeName}`;
        const { error: storageErr } = await supabase.storage
          .from('study-materials')
          .upload(storagePath, file, { contentType: 'application/pdf', upsert: false });
        if (storageErr) throw new Error(`Storage upload failed: ${storageErr.message}`);
        setUploadProgress(100);
        const title = file.name.replace(/\.pdf$/i, '').replace(/_/g, ' ').trim() || 'Untitled PDF';
        created = await processUploadedPdf(accessToken, {
          title,
          file_name: safeName,
          storage_path: storagePath,
          file_size: file.size,
        });
      } else {
        created = await uploadPdfDocument(accessToken, file, (pct) => {
          setUploadProgress(pct);
        });
      }
      setDocuments((prev) => [created, ...prev]);
      if (created.status === 'completed') {
        setSelectedIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      }
      if (created.status === 'failed') {
        setDocError(created.error_message || 'PDF processing failed.');
      }
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (docId) => {
    setDocError('');
    try {
      await deleteDocument(accessToken, docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setSelectedIds((prev) => prev.filter((id) => id !== docId));
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const toggleSelect = (docId) => {
    setSelectedIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    const text = question.trim();
    if (!text || asking) return;

    setChatError('');
    const historyPayload = messages.slice(-10).map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, { id: `${Date.now()}-u`, role: 'user', content: text }]);
    setQuestion('');
    setAsking(true);

    try {
      const res = await queryDocuments(accessToken, text, selectedIds, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          content: res.answer,
          sources: res.sources || [],
          grounded: res.grounded,
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to query documents.');
    } finally {
      setAsking(false);
    }
  };

  const completedCount = documents.filter((d) => d.status === 'completed').length;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: PDF Upload & Document Library */}
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Study Materials (PDF)</h2>
            <p className="text-xs text-slate-400">
              {completedCount} indexed · Max {MAX_SIZE_MB} MB per PDF
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Upload PDF
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {uploading && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs text-indigo-200">
              <span>{uploadProgress < 100 ? 'Uploading PDF...' : 'Extracting text & generating embeddings...'}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {docError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{docError}</span>
          </div>
        )}

        <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
          {loadingDocs ? (
            <div className="space-y-2.5">
              <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
              <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-10 text-center">
              <FileText className="mx-auto mb-2 h-7 w-7 text-slate-600" />
              <p className="text-sm font-medium text-slate-300">No PDFs uploaded yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload lecture notes or textbooks to ask grounded questions with page citations.
              </p>
            </div>
          ) : (
            documents.map((doc) => {
              const isSelected = selectedIds.includes(doc.id);
              const isReady = doc.status === 'completed';
              return (
                <div
                  key={doc.id}
                  className={`rounded-xl border p-3.5 transition ${
                    isSelected
                      ? 'border-indigo-500/50 bg-indigo-950/30'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={!isReady}
                        onChange={() => toggleSelect(doc.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white" title={doc.title}>
                          {doc.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {formatBytes(doc.file_size)}
                          {doc.page_count > 0 ? ` · ${doc.page_count} pages` : ''}
                        </p>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                      title="Delete document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <StatusBadge status={doc.status} />
                    {doc.error_message && (
                      <span className="truncate text-[11px] text-rose-400" title={doc.error_message}>
                        {doc.error_message}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right: RAG Document Chat */}
      <section className="flex h-[580px] flex-col overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 lg:col-span-7">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/60 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Document Q&amp;A (RAG)</h2>
              <p className="text-xs text-slate-400">
                {selectedIds.length > 0
                  ? `Searching ${selectedIds.length} selected PDF(s)`
                  : 'Searching all completed PDFs'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={messages.length === 0 || asking}
            onClick={() => {
              setMessages([]);
              setChatError('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Bot className="mb-3 h-9 w-9 text-indigo-400/70" />
              <p className="text-sm font-medium text-slate-200">
                Ask questions grounded in your PDFs
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Select one or more completed PDFs on the left, then ask a question. Answers include source documents and page numbers.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div className={`max-w-[85%] space-y-2 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                  <div
                    className={`inline-block whitespace-pre-wrap rounded-2xl px-4 py-3 text-left text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-800 bg-slate-950/80 text-slate-200'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.sources?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.sources.map((src, idx) => (
                        <span
                          key={`${src.document_id}-${src.chunk_index}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[11px] text-indigo-300"
                          title={src.excerpt}
                        >
                          <FileText className="h-3 w-3" />
                          {src.document_title} · p. {src.page_number}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}
          {asking && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
              Searching study materials &amp; generating answer...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {chatError && (
          <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{chatError}</span>
          </div>
        )}

        <form onSubmit={handleAsk} className="border-t border-slate-800/80 bg-slate-950/70 p-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={asking}
              maxLength={2000}
              placeholder="Ask a question from your uploaded PDFs..."
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
