import React from 'react';
import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import { Modal } from '../ui/Primitives';

export type WidgetSpan = '5' | '6' | '7' | '12';

export interface DashboardLayoutConfig {
  kpiOrder: string[];
  hiddenKpis: string[];
  widgetOrder: string[];
  hiddenWidgets: string[];
  widgetSpans: Record<string, WidgetSpan>;
}

export interface DashboardItemMeta {
  id: string;
  label: string;
  description: string;
  defaultSpan?: WidgetSpan;
}

export const SALES_KPI_CATALOG: DashboardItemMeta[] = [
  { id: 'kpi_total_leads', label: 'Total Leads', description: 'New, active, and converted lead volume' },
  { id: 'kpi_won_revenue', label: 'Closed Won Revenue', description: 'Total closed-won revenue with 30-day trend' },
  { id: 'kpi_conversion_rate', label: 'Lead Conversion Rate', description: 'Lead conversion & deal win rate ratio' },
  { id: 'kpi_target_achievement', label: 'Target Achievement', description: 'Quota attainment & average deal size' },
  { id: 'kpi_open_pipeline', label: 'Open Pipeline Value', description: 'Total dollar value across open deals' },
  { id: 'kpi_open_deals', label: 'Open Deals Count', description: 'Active deals compared to total deals' },
  { id: 'kpi_monthly_revenue', label: 'Last 30d Won Revenue', description: 'Trailing 30-day closed-won revenue' },
  { id: 'kpi_active_quota', label: 'Active Quota Target', description: 'Current sales quota target amount' },
];

export const SALES_WIDGET_CATALOG: DashboardItemMeta[] = [
  {
    id: 'w_target_progress',
    label: 'Sales Target Progress & Team Goal Attainment',
    description: 'Interactive quota progress gauge, pace benchmark, pipeline projection toggle, and rep attainment breakdown',
    defaultSpan: '12',
  },
  {
    id: 'w_pipeline_forecast',
    label: 'Forecasted Revenue by Month',
    description: 'Forward monthly Recharts forecast of weighted & open pipeline values by expected close date',
    defaultSpan: '12',
  },
  {
    id: 'w_revenue_forecast',
    label: 'Q3 & Q4 Revenue Forecast Milestones',
    description: 'Projected closed-won, probability-weighted pipeline, and Q3/Q4 target milestones',
    defaultSpan: '12',
  },
  {
    id: 'w_revenue_trend',
    label: 'Revenue & Pipeline Performance',
    description: '6-month area chart comparing won revenue vs total deal volume',
    defaultSpan: '7',
  },
  {
    id: 'w_leads_status',
    label: 'Leads by Status',
    description: 'Funnel stage bar chart across all lead statuses',
    defaultSpan: '5',
  },
  {
    id: 'w_lead_sources',
    label: 'Lead Source Distribution',
    description: 'Donut breakdown of lead acquisition channels',
    defaultSpan: '5',
  },
  {
    id: 'w_deals_pipeline',
    label: 'Deals Pipeline Value by Stage',
    description: 'Bar chart of total pipeline value sitting in each stage',
    defaultSpan: '7',
  },
  {
    id: 'w_exec_perf',
    label: 'Sales Executive Performance',
    description: 'Team leaderboard with conversion rate, revenue, and quota progress',
    defaultSpan: '12',
  },
  {
    id: 'w_recent_leads',
    label: 'Recent Leads',
    description: 'Latest leads table with status, budget, and assigned owner',
    defaultSpan: '7',
  },
  {
    id: 'w_follow_ups',
    label: 'Upcoming & Overdue Follow-ups',
    description: 'Scheduled and overdue calls, demos, and follow-up activities',
    defaultSpan: '5',
  },
  {
    id: 'w_recent_crm_activity',
    label: 'Recent CRM Activity (Real-Time)',
    description: 'Live feed of Sales Executive lead status updates, conversions, and assignments',
    defaultSpan: '12',
  },
];

export const HR_KPI_CATALOG: DashboardItemMeta[] = [
  { id: 'hr_kpi_total', label: 'Total Employees', description: 'Total headcount and active workforce rate' },
  { id: 'hr_kpi_active', label: 'Active Employees', description: 'Employees currently active on roster' },
  { id: 'hr_kpi_onboarding', label: 'Onboarding', description: 'New hires in IT setup or CRM training' },
  { id: 'hr_kpi_leave', label: 'On Leave / Inactive', description: 'Employees on leave or inactive' },
];

export const HR_WIDGET_CATALOG: DashboardItemMeta[] = [
  {
    id: 'hr_w_departments',
    label: 'Department Distribution',
    description: 'Employee count breakdown across departments',
    defaultSpan: '7',
  },
  {
    id: 'hr_w_status',
    label: 'Employment Status Breakdown',
    description: 'Donut chart of active, onboarding, and leave ratios',
    defaultSpan: '5',
  },
  {
    id: 'hr_w_joiners',
    label: 'Recent Joiners & Onboarding',
    description: 'Latest hires table with department, role, and join date',
    defaultSpan: '12',
  },
];

export function getDefaultLayout(scope: 'sales' | 'hr'): DashboardLayoutConfig {
  const kpis = scope === 'hr' ? HR_KPI_CATALOG : SALES_KPI_CATALOG;
  const widgets = scope === 'hr' ? HR_WIDGET_CATALOG : SALES_WIDGET_CATALOG;
  const widgetSpans: Record<string, WidgetSpan> = {};
  for (const w of widgets) {
    if (w.defaultSpan) widgetSpans[w.id] = w.defaultSpan;
  }
  return {
    kpiOrder: kpis.map((k) => k.id),
    hiddenKpis: [],
    widgetOrder: widgets.map((w) => w.id),
    hiddenWidgets: [],
    widgetSpans,
  };
}

export function reorderList(list: string[], fromId: string, toId: string): string[] {
  if (fromId === toId) return list;
  const fromIdx = list.indexOf(fromId);
  const toIdx = list.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function moveItemByOffset(list: string[], id: string, offset: -1 | 1): string[] {
  const idx = list.indexOf(id);
  if (idx === -1) return list;
  const target = idx + offset;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return next;
}

export function spanToColClass(span: WidgetSpan): string {
  switch (span) {
    case '5':
      return 'lg:col-span-5';
    case '6':
      return 'lg:col-span-6';
    case '7':
      return 'lg:col-span-7';
    case '12':
    default:
      return 'lg:col-span-12';
  }
}

interface DashboardCustomizeModalProps {
  open: boolean;
  onClose: () => void;
  scope: 'sales' | 'hr';
  layout: DashboardLayoutConfig;
  onToggleKpi: (id: string) => void;
  onToggleWidget: (id: string) => void;
  onReset: () => void;
}

export function DashboardCustomizeModal({
  open,
  onClose,
  scope,
  layout,
  onToggleKpi,
  onToggleWidget,
  onReset,
}: DashboardCustomizeModalProps) {
  const kpiCatalog = scope === 'hr' ? HR_KPI_CATALOG : SALES_KPI_CATALOG;
  const widgetCatalog = scope === 'hr' ? HR_WIDGET_CATALOG : SALES_WIDGET_CATALOG;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Customize Dashboard Cards & Widgets"
      subtitle="Show or hide metric cards and widgets. Drag any item directly on the dashboard to reorder."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            Metric Cards ({kpiCatalog.length - layout.hiddenKpis.length} of {kpiCatalog.length} visible)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {kpiCatalog.map((item) => {
              const hidden = layout.hiddenKpis.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleKpi(item.id)}
                  className={`flex items-start justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                    hidden
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 opacity-65'
                      : 'border-[#635BDB]/40 bg-[#635BDB]/5 dark:bg-[#635BDB]/10'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.description}</p>
                  </div>
                  <span
                    className={`shrink-0 p-1 rounded-md ${
                      hidden
                        ? 'text-slate-400'
                        : 'text-[#635BDB] dark:text-[#A5B4FC]'
                    }`}
                  >
                    {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            Dashboard Widgets ({widgetCatalog.length - layout.hiddenWidgets.length} of {widgetCatalog.length} visible)
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {widgetCatalog.map((item) => {
              const hidden = layout.hiddenWidgets.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#111827]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleWidget(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors ${
                      hidden
                        ? 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        : 'bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC] hover:bg-[#635BDB]/20'
                    }`}
                  >
                    {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{hidden ? 'Hidden' : 'Visible'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Default Layout</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
