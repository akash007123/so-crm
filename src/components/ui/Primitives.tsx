import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { formatINR, formatINRCompact } from '../../utils/currency';

export { formatINR, formatINRCompact };

export function formatCurrency(amount: number | null | undefined, compact = false): string {
  if (compact) return formatINRCompact(amount);
  return formatINR(amount);
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function Avatar({
  name,
  color = '#635BDB',
  size = 'sm',
}: {
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const parts = (name || '?').trim().split(/\s+/);
  const initials = ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-9 w-9 text-sm',
    lg: 'h-11 w-11 text-base',
  };
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-display font-semibold text-white shrink-0 select-none ${sizes[size]}`}
      style={{ backgroundColor: color || '#635BDB' }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function StatusLabel({ status }: { status: string }) {
  const map: Record<string, { text: string; dot: string }> = {
    New: { text: 'text-[#635BDB] dark:text-[#A5B4FC]', dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]' },
    Contacted: { text: 'text-sky-700 dark:text-sky-400', dot: 'bg-sky-500' },
    Qualified: { text: 'text-teal-700 dark:text-teal-400', dot: 'bg-teal-500' },
    'Proposal Sent': { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Negotiation: { text: 'text-orange-700 dark:text-orange-400', dot: 'bg-orange-500' },
    Converted: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    'Closed Won': { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Won: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    'On Track': { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Active: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    active: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Completed: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Lost: { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
    'Closed Lost': { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
    'At Risk': { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
    Overdue: { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
    Inactive: { text: 'text-slate-500 dark:text-slate-400', dot: 'bg-slate-400' },
    inactive: { text: 'text-slate-500 dark:text-slate-400', dot: 'bg-slate-400' },
    'Need Attention': { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Onboarding: { text: 'text-sky-700 dark:text-sky-400', dot: 'bg-sky-500' },
    'On Leave': { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    pending: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Scheduled: { text: 'text-[#635BDB] dark:text-[#A5B4FC]', dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]' },
    Urgent: { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
    High: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Medium: { text: 'text-slate-700 dark:text-slate-300', dot: 'bg-slate-400' },
    Low: { text: 'text-slate-500 dark:text-slate-400', dot: 'bg-slate-300 dark:bg-slate-600' },
    Sent: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Replied: { text: 'text-sky-700 dark:text-sky-400', dot: 'bg-sky-500' },
    Logged: { text: 'text-[#635BDB] dark:text-[#A5B4FC]', dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]' },
    Draft: { text: 'text-slate-500 dark:text-slate-400', dot: 'bg-slate-400' },
    Outbound: { text: 'text-[#635BDB] dark:text-[#A5B4FC]', dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]' },
    Inbound: { text: 'text-teal-700 dark:text-teal-400', dot: 'bg-teal-500' },
    Hot: { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
    Warm: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Cold: { text: 'text-slate-500 dark:text-slate-400', dot: 'bg-slate-400' },
    UNASSIGNED: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Unassigned: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    ASSIGNED: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    Assigned: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
    REASSIGNED: { text: 'text-[#635BDB] dark:text-[#A5B4FC]', dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]' },
    Reassigned: { text: 'text-[#635BDB] dark:text-[#A5B4FC]', dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]' },
    Paused: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
    Cancelled: { text: 'text-slate-500 dark:text-slate-400', dot: 'bg-slate-400' },
    Critical: { text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
  };

  const style = map[status] || { text: 'text-slate-700 dark:text-slate-300', dot: 'bg-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium text-xs whitespace-nowrap ${style.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90dvh] flex flex-col bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  headerActions,
  maxWidth = 'max-w-3xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} h-[100dvh] flex flex-col bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-slate-800 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-[#F8FAFC]/50 dark:bg-[#0B1120]/30">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-12 px-6 text-center bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl">
      <div className="mx-auto mb-3 h-10 w-10 rounded-xl bg-[#635BDB]/10 dark:bg-[#635BDB]/20 flex items-center justify-center">
        <span className="h-2.5 w-2.5 rounded-full bg-[#635BDB]" aria-hidden="true" />
      </div>
      <h3 className="text-sm sm:text-base font-display font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center h-9 px-4 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-xs"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 py-4 px-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
        />
      ))}
    </div>
  );
}
