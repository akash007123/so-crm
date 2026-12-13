import React from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Search, X } from 'lucide-react';

/**
 * Shared Zoho CRM-inspired Enterprise Design System tokens & components.
 * Preserves Vantage / SoSapient CRM brand palette strictly:
 * Primary: #635BDB (hover #5249C9, dark accent #A5B4FC)
 * Light surfaces: #F8FAFC canvas, #FFFFFF cards, slate-200 borders, #172033 ink
 * Dark surfaces: #0B1120 canvas, #111827 cards, slate-800 borders, slate-100 ink
 */

export const CRM_INPUT =
  'w-full h-9 px-3 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#635BDB]/35 focus:border-[#635BDB] transition-colors';

export const CRM_TEXTAREA =
  'w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#635BDB]/35 focus:border-[#635BDB] transition-colors';

export const CRM_SELECT =
  'h-9 px-3 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#635BDB]/35 focus:border-[#635BDB] transition-colors';

export const CRM_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs';

export const CRM_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed';

export const CRM_BTN_DANGER =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#111827] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed';

export const CRM_LABEL =
  'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5';

export function ModuleHeader({
  title,
  count,
  countLabel,
  subtitle,
  leading,
  actions,
}: {
  title: string;
  count?: number;
  countLabel?: string;
  subtitle?: string;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          {leading}
          <h1 className="text-lg sm:text-xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h1>
          {typeof count === 'number' && (
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 pl-2 border-l border-slate-200 dark:border-slate-700">
              {count.toLocaleString()} {countLabel || (count === 1 ? 'record' : 'records')}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export interface SummaryMetric {
  label: string;
  value: string | number;
  subtext?: string;
  tone?: 'default' | 'brand' | 'emerald' | 'amber' | 'rose' | 'sky';
  onClick?: () => void;
  active?: boolean;
}

export function SummaryRibbon({
  items,
  columns,
}: {
  items: SummaryMetric[];
  columns?: string;
}) {
  const toneClasses: Record<NonNullable<SummaryMetric['tone']>, string> = {
    default: 'text-slate-900 dark:text-slate-100',
    brand: 'text-[#635BDB] dark:text-[#A5B4FC]',
    emerald: 'text-emerald-700 dark:text-emerald-400',
    amber: 'text-amber-700 dark:text-amber-400',
    rose: 'text-rose-700 dark:text-rose-400',
    sky: 'text-sky-700 dark:text-sky-400',
  };

  const gridCols =
    columns ||
    (items.length <= 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : items.length === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5');

  return (
    <div
      className={`bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid ${gridCols} divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800`}
    >
      {items.map((item) => {
        const Wrapper = item.onClick ? 'button' : 'div';
        return (
          <Wrapper
            key={item.label}
            {...(item.onClick ? { type: 'button' as const, onClick: item.onClick } : {})}
            className={`px-4 py-3 text-left transition-colors ${
              item.onClick
                ? 'hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer'
                : ''
            } ${
              item.active
                ? 'bg-[#635BDB]/5 dark:bg-[#635BDB]/15'
                : ''
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {item.label}
            </p>
            <p
              className={`text-lg sm:text-xl font-display font-bold font-mono tabular-nums mt-0.5 truncate ${
                toneClasses[item.tone || 'default']
              }`}
            >
              {item.value}
            </p>
            {item.subtext && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {item.subtext}
              </p>
            )}
          </Wrapper>
        );
      })}
    </div>
  );
}

export interface ViewTabItem {
  id: string;
  label: string;
  count?: number;
}

export function ViewTabsBar({
  tabs,
  activeId,
  onChange,
  trailing,
}: {
  tabs: ViewTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-3 sm:px-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div
        role="tablist"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px"
      >
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-3 py-3 text-xs font-medium whitespace-nowrap transition-colors border-b-2 ${
                active
                  ? 'border-[#635BDB] text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    active
                      ? 'text-[#635BDB] dark:text-[#A5B4FC]'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {trailing && <div className="py-2 sm:py-1.5 shrink-0">{trailing}</div>}
    </div>
  );
}

export function FilterToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  hasActiveFilters,
  onResetFilters,
  children,
  trailing,
}: {
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  children?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-2.5">
      {onSearchChange !== undefined && (
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search || ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full h-9 pl-8.5 pr-8 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#635BDB]/35 focus:border-[#635BDB] transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {children}

      {hasActiveFilters && onResetFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      )}

      {trailing && (
        <div className="flex items-center gap-2 ml-auto shrink-0">{trailing}</div>
      )}
    </div>
  );
}

export function BulkActionBar({
  selectedCount,
  itemLabel = 'records',
  onClear,
  children,
}: {
  selectedCount: number;
  itemLabel?: string;
  onClear: () => void;
  children: React.ReactNode;
}) {
  if (selectedCount <= 0) return null;
  return (
    <div className="bg-[#635BDB]/8 dark:bg-[#635BDB]/15 border border-[#635BDB]/30 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex items-center gap-3 text-xs">
        <span className="font-semibold text-[#635BDB] dark:text-[#A5B4FC] font-mono tabular-nums">
          {selectedCount} {itemLabel} selected
        </span>
        <button
          type="button"
          onClick={onClear}
          className="text-slate-600 dark:text-slate-300 hover:underline font-medium"
        >
          Clear selection
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function DataTableShell({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">{children}</div>
      {footer}
    </div>
  );
}

export function TablePagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const start = total === 0 ? 0 : (page - 1) * (pageSize || 15) + 1;
  const end = pageSize ? Math.min(total, page * pageSize) : total;

  return (
    <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
      <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
        {pageSize
          ? `Showing ${start.toLocaleString()}–${end.toLocaleString()} of ${total.toLocaleString()} records`
          : `Page ${page} of ${safeTotalPages} · ${total.toLocaleString()} records`}
      </span>
      <div className="flex items-center gap-2">
        <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums hidden sm:inline">
          Page {page} / {safeTotalPages}
        </span>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function RecordDetailBanner({
  leading,
  title,
  meta,
  actions,
}: {
  leading?: React.ReactNode;
  title: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="pb-4 mb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        {leading}
        <div className="min-w-0">
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 truncate">
            {title}
          </h3>
          {meta && (
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              {meta}
            </div>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function RecordTabs({
  tabs,
  activeId,
  onChange,
}: {
  tabs: ViewTabItem[];
  activeId: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      role="tablist"
      className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 mb-5 overflow-x-auto no-scrollbar"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`px-3.5 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
              active
                ? 'border-[#635BDB] text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                ({tab.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function InfoSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <h4 className="text-xs font-display font-semibold text-slate-800 dark:text-slate-200">
          {title}
        </h4>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function InfoField({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd
        className={`text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5 break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value ?? '—'}
      </dd>
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="pb-1.5 border-b border-slate-200 dark:border-slate-800">
        <h3 className="text-xs font-display font-semibold tracking-wide text-slate-800 dark:text-slate-200">
          {title}
        </h3>
        {description && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
