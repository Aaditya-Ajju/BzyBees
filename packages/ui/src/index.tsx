import type { ReactNode } from 'react';

export interface StatusBadgeProps {
  status: 'ok' | 'degraded' | 'error' | 'neutral';
  label: string;
}

const STATUS_STYLES: Record<StatusBadgeProps['status'], string> = {
  ok: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  degraded: 'bg-amber-100 text-amber-800 border-amber-200',
  error: 'bg-rose-100 text-rose-800 border-rose-200',
  neutral: 'bg-slate-100 text-slate-800 border-slate-200',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {label}
    </span>
  );
}

export interface SurfaceCardProps {
  title: string;
  children: ReactNode;
}

export function SurfaceCard({ title, children }: SurfaceCardProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="mb-3 text-base font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}
