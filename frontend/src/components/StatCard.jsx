export default function StatCard({ label, value, icon: Icon, hint, loading = false }) {
  return (
    <div className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 transition hover:border-indigo-500/40 hover:bg-slate-900/90">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          {loading ? (
            <div className="mt-2 h-8 w-16 animate-pulse rounded-lg bg-slate-800" />
          ) : (
            <p className="mt-1.5 text-3xl font-bold tracking-tight text-white">{value}</p>
          )}
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 ring-1 ring-indigo-500/20 transition group-hover:bg-indigo-500/20">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {hint && <p className="mt-3 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
