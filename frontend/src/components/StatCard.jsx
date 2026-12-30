import { useState } from 'react';

export default function StatCard({ label, value, icon: Icon, hint, loading = false }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 10, y: px * 10 });
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      style={{
        transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) translateZ(0)`,
        transition: tilt.x === 0 && tilt.y === 0 ? 'transform 0.35s ease' : 'transform 0.08s ease-out',
      }}
      className="clay-card group rounded-3xl border border-slate-800/80 bg-slate-900/60 p-5 will-change-transform"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          {loading ? (
            <div className="mt-2 h-8 w-16 animate-pulse rounded-lg bg-slate-800" />
          ) : (
            <p className="mt-1.5 text-3xl font-bold tracking-tight text-white">{value}</p>
          )}
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 shadow-inner ring-1 ring-indigo-500/20 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {hint && <p className="mt-3 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
