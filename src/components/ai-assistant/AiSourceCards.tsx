import React from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarClock,
  Users,
  Zap,
} from 'lucide-react';
import type { PageId } from '../../types/crm';

export interface AiSourceCard {
  type: 'lead' | 'deal' | 'activity' | 'employee' | 'customer' | 'analytics' | 'knowledge';
  id: string;
  code: string;
  title: string;
  subtitle: string;
  status: string;
  metric: string;
  route: string;
  searchQuery: string;
}

const ROUTE_TO_PAGE: Record<string, PageId> = {
  '/app/dashboard': 'dashboard',
  '/app/leads': 'leads',
  '/app/lead-assignments': 'lead-assignments',
  '/app/deals': 'deals',
  '/app/pipeline': 'pipeline',
  '/app/activities': 'activities',
  '/app/employees': 'lead-assignments',
  '/app/analytics': 'analytics',
  '/app/targets': 'targets',
};

const TYPE_META: Record<
  AiSourceCard['type'],
  { label: string; icon: React.ComponentType<{ className?: string }>; tint: string }
> = {
  lead: {
    label: 'Lead',
    icon: Zap,
    tint: 'bg-[#635BDB]/10 text-[#635BDB] dark:bg-[#635BDB]/20 dark:text-[#A5B4FC]',
  },
  deal: {
    label: 'Deal',
    icon: Briefcase,
    tint: 'bg-sky-500/10 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  },
  activity: {
    label: 'Activity',
    icon: CalendarClock,
    tint: 'bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  },
  employee: {
    label: 'Employee',
    icon: Users,
    tint: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  customer: {
    label: 'Account',
    icon: Briefcase,
    tint: 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  },
  analytics: {
    label: 'Analytics',
    icon: BarChart3,
    tint: 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  },
  knowledge: {
    label: 'Knowledge',
    icon: BookOpen,
    tint: 'bg-slate-500/10 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
  },
};

export function AiSourceCards({
  sources,
  expanded = false,
  onNavigate,
  onSelectSearch,
}: {
  sources: AiSourceCard[];
  expanded?: boolean;
  onNavigate: (page: PageId) => void;
  onSelectSearch: (q: string) => void;
}) {
  if (!Array.isArray(sources) || sources.length === 0) return null;

  const visibleSources = sources.slice(0, 6);

  return (
    <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-800/90">
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-[11px] font-semibold tracking-wide text-slate-500 dark:text-slate-400">
          Verified CRM Sources ({visibleSources.length})
        </p>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Click to open record
        </span>
      </div>
      <div className={`grid gap-2 ${expanded ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
        {visibleSources.map((card, idx) => {
          const meta = TYPE_META[card.type] || TYPE_META.knowledge;
          const Icon = meta.icon;
          const targetPage = ROUTE_TO_PAGE[card.route] || 'dashboard';
          return (
            <button
              key={`${card.type}-${card.id || card.code || idx}`}
              type="button"
              onClick={() => {
                if (card.searchQuery) onSelectSearch(card.searchQuery);
                onNavigate(targetPage);
              }}
              className="w-full min-h-[44px] text-left flex items-start gap-3 p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-[#635BDB]/70 dark:hover:border-[#818CF8]/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-all duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB]"
            >
              <div
                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.tint}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {card.title}
                  </p>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
                    aria-hidden="true"
                  />
                </div>

                {card.subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {card.subtitle}
                  </p>
                )}

                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {meta.label}
                  </span>
                  {card.code && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-mono tabular-nums font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                        {card.code}
                      </span>
                    </>
                  )}
                  {card.status && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="truncate">{card.status}</span>
                    </>
                  )}
                  {card.metric && (
                    <span className="ml-auto font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {card.metric}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
