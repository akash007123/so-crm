import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Columns2,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Monitor,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  DashboardCustomizeModal,
  getDefaultLayout,
  HR_WIDGET_CATALOG,
  moveItemByOffset,
  reorderList,
  SALES_WIDGET_CATALOG,
  spanToColClass,
  type DashboardLayoutConfig,
  type WidgetSpan,
} from '../components/dashboard/DashboardCustomizeModal';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_SELECT,
  ModuleHeader,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  formatCurrency,
  formatShortDate,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { AiDailyBriefCard } from '../components/ai-assistant/AiDailyBriefCard';
import { PipelineMonthlyForecastChart } from '../components/dashboard/PipelineMonthlyForecastChart';
import { RevenueForecastWidget } from '../components/dashboard/RevenueForecastWidget';
import { SalesTargetProgressCard } from '../components/dashboard/SalesTargetProgressCard';
import { subscribeCrmSocketEvents } from '../services/socketClient';
import type { NotificationItem, PageId } from '../types/crm';

const STATUS_BAR_COLORS = ['#635BDB', '#0EA5E9', '#10B981', '#F59E0B', '#F97316', '#16A34A', '#EF4444'];
const SOURCE_COLORS = ['#635BDB', '#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

const SPAN_CYCLE: WidgetSpan[] = ['5', '6', '7', '12'];
const SPAN_LABELS: Record<WidgetSpan, string> = {
  '5': 'Compact',
  '6': 'Half',
  '7': 'Wide',
  '12': 'Full',
};

export function DashboardPage({
  onNavigate,
  onOpenNotification,
}: {
  onNavigate: (page: PageId) => void;
  onOpenNotification?: (notif: Pick<NotificationItem, 'entity_type' | 'entity_id'>) => void;
}) {
  const { user, theme, hasPermission } = useAuth();
  const [scope, setScope] = useState<string>(() => {
    if (user?.role === 'HR') return 'hr';
    if (user?.role === 'Admin') return 'company';
    if (user?.role === 'Manager') return 'team';
    return 'personal';
  });
  const [range, setRange] = useState<string>('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const layoutScope: 'sales' | 'hr' = scope === 'hr' || data?.mode === 'hr' ? 'hr' : 'sales';
  const [layout, setLayout] = useState<DashboardLayoutConfig>(() => getDefaultLayout(layoutScope));
  const [customizeMode, setCustomizeMode] = useState(false);
  const [customizeModalOpen, setCustomizeModalOpen] = useState(false);

  const [draggingKpiId, setDraggingKpiId] = useState<string | null>(null);
  const [dragOverKpiId, setDragOverKpiId] = useState<string | null>(null);
  const [draggingWidgetId, setDraggingWidgetId] = useState<string | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<string | null>(null);
  const [liveCelebration, setLiveCelebration] = useState<{
    id: string;
    title: string;
    message: string;
    targetId?: string;
    pct?: number;
    createdAt?: string;
  } | null>(null);

  const loadDashboard = async (s = scope, r = range) => {
    setLoading(true);
    try {
      const res = await apiFetch(
        `/dashboard/overview?scope=${encodeURIComponent(s)}&range=${encodeURIComponent(r)}`
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(scope, range);
  }, [scope, range]);

  useEffect(() => {
    const unsubscribe = subscribeCrmSocketEvents({
      onCrmActivity: (activity) => {
        if (!activity?.id || user?.role !== 'Admin') return;
        setData((prev: any) => {
          if (!prev) return prev;
          const existing = prev.recentCrmActivities || [];
          if (existing.some((x: any) => x.id === activity.id)) return prev;
          return {
            ...prev,
            recentCrmActivities: [activity, ...existing].slice(0, 10),
          };
        });
      },
      onNotificationNew: ({ notification }) => {
        if (!notification?.id) return;
        if (notification.event_type === 'TARGET_MILESTONE_REACHED') {
          setLiveCelebration({
            id: notification.id,
            title: notification.title,
            message: notification.message,
            targetId: notification.metadata?.targetId || notification.entity_id,
            pct: notification.metadata?.pct,
            createdAt: notification.created_at,
          });
          void loadDashboard(scope, range);
        }
        if (user?.role === 'Admin') {
          setData((prev: any) => {
            if (!prev) return prev;
            const existing = prev.recentCrmActivities || [];
            if (existing.some((x: any) => x.id === notification.id)) return prev;
            return {
              ...prev,
              recentCrmActivities: [notification, ...existing].slice(0, 10),
            };
          });
        }
      },
    });
    return () => unsubscribe();
  }, [user?.role, scope, range]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<{ layout: DashboardLayoutConfig }>(
          `/dashboard/layout?scope=${layoutScope}`
        );
        if (!cancelled && res?.layout) {
          const def = getDefaultLayout(layoutScope);
          const mergedWidgetOrder = Array.from(
            new Set([...(res.layout.widgetOrder || []), ...def.widgetOrder])
          );
          setLayout({
            ...def,
            ...res.layout,
            widgetOrder: mergedWidgetOrder,
            widgetSpans: { ...def.widgetSpans, ...(res.layout.widgetSpans || {}) },
          });
        }
      } catch {
        if (!cancelled) setLayout(getDefaultLayout(layoutScope));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [layoutScope, user?.id]);

  const persistLayout = async (nextLayout: DashboardLayoutConfig, silent = true) => {
    setLayout(nextLayout);
    try {
      await apiFetch('/dashboard/layout', {
        method: 'PUT',
        body: JSON.stringify({ scope: layoutScope, ...nextLayout }),
      });
      if (!silent) toast.success('Dashboard layout saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save dashboard layout.');
    }
  };

  const handleResetLayout = async () => {
    const def = getDefaultLayout(layoutScope);
    setLayout(def);
    try {
      await apiFetch(`/dashboard/layout?scope=${layoutScope}`, { method: 'DELETE' });
      toast.success('Dashboard restored to default layout.');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to reset layout.');
    }
  };

  const handleToggleKpi = (id: string) => {
    const isHidden = layout.hiddenKpis.includes(id);
    const nextHidden = isHidden
      ? layout.hiddenKpis.filter((x) => x !== id)
      : [...layout.hiddenKpis, id];
    persistLayout({ ...layout, hiddenKpis: nextHidden });
  };

  const handleToggleWidget = (id: string) => {
    const isHidden = layout.hiddenWidgets.includes(id);
    const nextHidden = isHidden
      ? layout.hiddenWidgets.filter((x) => x !== id)
      : [...layout.hiddenWidgets, id];
    persistLayout({ ...layout, hiddenWidgets: nextHidden });
  };

  const handleCycleWidgetSpan = (id: string, defaultSpan: WidgetSpan = '6') => {
    const current = (layout.widgetSpans[id] || defaultSpan) as WidgetSpan;
    const idx = SPAN_CYCLE.indexOf(current);
    const nextSpan = SPAN_CYCLE[(idx + 1) % SPAN_CYCLE.length];
    persistLayout({
      ...layout,
      widgetSpans: { ...layout.widgetSpans, [id]: nextSpan },
    });
  };

  const handleDropKpi = (targetId: string) => {
    if (!draggingKpiId || draggingKpiId === targetId) {
      setDraggingKpiId(null);
      setDragOverKpiId(null);
      return;
    }
    const nextOrder = reorderList(layout.kpiOrder, draggingKpiId, targetId);
    setDraggingKpiId(null);
    setDragOverKpiId(null);
    persistLayout({ ...layout, kpiOrder: nextOrder });
  };

  const handleDropWidget = (targetId: string) => {
    if (!draggingWidgetId || draggingWidgetId === targetId) {
      setDraggingWidgetId(null);
      setDragOverWidgetId(null);
      return;
    }
    const nextOrder = reorderList(layout.widgetOrder, draggingWidgetId, targetId);
    setDraggingWidgetId(null);
    setDragOverWidgetId(null);
    persistLayout({ ...layout, widgetOrder: nextOrder });
  };

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
    borderRadius: '10px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
  };

  const scopeLabelMap: Record<string, string> = {
    company: 'Executive Overview',
    team: 'Team Performance Home',
    personal: 'My Sales Home',
    hr: 'HR & People Overview',
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-16 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <SkeletonRows rows={6} />
      </div>
    );
  }

  const renderCustomizeBanner = () =>
    customizeMode ? (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#635BDB]/10 dark:bg-[#635BDB]/15 border border-[#635BDB]/30 text-xs">
        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
          <GripVertical className="h-4 w-4 text-[#635BDB] shrink-0" />
          <span>
            <span className="font-semibold">Customize Mode:</span> Drag any KPI tile or widget to reorder, resize widget widths, or toggle visibility.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizeModalOpen(true)}
            className={CRM_BTN_SECONDARY}
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[#635BDB]" />
            <span>Show / Hide Items</span>
          </button>
          <button type="button" onClick={handleResetLayout} className={CRM_BTN_SECONDARY}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Default</span>
          </button>
          <button type="button" onClick={() => setCustomizeMode(false)} className={CRM_BTN_PRIMARY}>
            <Check className="h-3.5 w-3.5" />
            <span>Done</span>
          </button>
        </div>
      </div>
    ) : null;

  const renderDraggableKpi = (
    id: string,
    index: number,
    totalVisible: number,
    topAccent: string,
    content: React.ReactNode
  ) => {
    const isDragging = draggingKpiId === id;
    const isDragOver = dragOverKpiId === id && draggingKpiId !== id;
    return (
      <div
        key={id}
        draggable
        onDragStart={(e) => {
          setDraggingKpiId(id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        }}
        onDragOver={(e) => {
          if (!draggingKpiId) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverKpiId !== id) setDragOverKpiId(id);
        }}
        onDragLeave={() => {
          if (dragOverKpiId === id) setDragOverKpiId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          handleDropKpi(id);
        }}
        onDragEnd={() => {
          setDraggingKpiId(null);
          setDragOverKpiId(null);
        }}
        className={`relative group rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden transition-all select-none cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-700 ${
          isDragging ? 'opacity-45 scale-[0.98]' : ''
        } ${isDragOver ? 'ring-2 ring-[#635BDB] ring-offset-2 dark:ring-offset-[#0B1120]' : ''}`}
      >
        <div className={`h-[3px] w-full ${topAccent}`} aria-hidden="true" />
        <div className="p-4">
          <div
            className={`absolute top-2.5 right-2.5 flex items-center gap-1 transition-opacity ${
              customizeMode ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {customizeMode && (
              <>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    persistLayout({
                      ...layout,
                      kpiOrder: moveItemByOffset(layout.kpiOrder, id, -1),
                    });
                  }}
                  className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] disabled:opacity-30"
                  title="Move earlier"
                  aria-label="Move card earlier"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={index === totalVisible - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    persistLayout({
                      ...layout,
                      kpiOrder: moveItemByOffset(layout.kpiOrder, id, 1),
                    });
                  }}
                  className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] disabled:opacity-30"
                  title="Move later"
                  aria-label="Move card later"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleKpi(id);
                  }}
                  className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600"
                  title="Hide metric card"
                  aria-label="Hide metric card"
                >
                  <EyeOff className="h-3 w-3" />
                </button>
              </>
            )}
            <span
              className="p-1 rounded text-slate-400 dark:text-slate-500"
              title="Drag to reorder metric card"
              aria-hidden="true"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>
          </div>
          {content}
        </div>
      </div>
    );
  };

  const renderDraggableWidget = (
    id: string,
    index: number,
    totalVisible: number,
    defaultSpan: WidgetSpan,
    title: string,
    subtitle: string | null,
    headerAction: React.ReactNode,
    body: React.ReactNode,
    noBodyPadding = false
  ) => {
    const span = (layout.widgetSpans[id] || defaultSpan) as WidgetSpan;
    const isDragging = draggingWidgetId === id;
    const isDragOver = dragOverWidgetId === id && draggingWidgetId !== id;

    return (
      <section
        key={id}
        draggable
        onDragStart={(e) => {
          setDraggingWidgetId(id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        }}
        onDragOver={(e) => {
          if (!draggingWidgetId) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverWidgetId !== id) setDragOverWidgetId(id);
        }}
        onDragLeave={() => {
          if (dragOverWidgetId === id) setDragOverWidgetId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          handleDropWidget(id);
        }}
        onDragEnd={() => {
          setDraggingWidgetId(null);
          setDragOverWidgetId(null);
        }}
        className={`${spanToColClass(span)} group bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-all ${
          isDragging ? 'opacity-45 scale-[0.99]' : ''
        } ${isDragOver ? 'ring-2 ring-[#635BDB] ring-offset-2 dark:ring-offset-[#0B1120]' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800 cursor-grab active:cursor-grabbing">
          <div className="flex items-start gap-2 min-w-0">
            <GripVertical
              className={`h-4 w-4 mt-0.5 shrink-0 transition-colors ${
                customizeMode
                  ? 'text-[#635BDB]'
                  : 'text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400'
              }`}
            />
            <div className="min-w-0">
              <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {customizeMode ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCycleWidgetSpan(id, defaultSpan)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-[#635BDB] hover:text-[#635BDB]"
                  title="Cycle widget width"
                >
                  <Columns2 className="h-3 w-3" />
                  <span>{SPAN_LABELS[span]}</span>
                </button>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() =>
                    persistLayout({
                      ...layout,
                      widgetOrder: moveItemByOffset(layout.widgetOrder, id, -1),
                    })
                  }
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] disabled:opacity-30"
                  title="Move widget up"
                  aria-label={`Move ${title} up`}
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={index === totalVisible - 1}
                  onClick={() =>
                    persistLayout({
                      ...layout,
                      widgetOrder: moveItemByOffset(layout.widgetOrder, id, 1),
                    })
                  }
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] disabled:opacity-30"
                  title="Move widget down"
                  aria-label={`Move ${title} down`}
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleWidget(id)}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-rose-600"
                  title="Hide widget"
                  aria-label={`Hide ${title}`}
                >
                  <EyeOff className="h-3 w-3" />
                </button>
              </div>
            ) : (
              headerAction
            )}
          </div>
        </div>
        <div className={noBodyPadding ? '' : 'p-4 sm:p-5'}>{body}</div>
      </section>
    );
  };

  // ======================== DEDICATED HR DASHBOARD VIEW ========================
  if (data?.mode === 'hr') {
    const k = data.kpis;
    const visibleHrKpis = layout.kpiOrder.filter((id) => !layout.hiddenKpis.includes(id));
    const visibleHrWidgets = layout.widgetOrder.filter((id) => !layout.hiddenWidgets.includes(id));

    const hrKpiRenderers: Record<string, { accent: string; node: React.ReactNode }> = {
      hr_kpi_total: {
        accent: 'bg-[#635BDB]',
        node: (
          <>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Employees</p>
            <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
              {k.totalEmployees}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Active rate · <span className="font-mono font-semibold text-[#635BDB] dark:text-[#A5B4FC]">{k.activeRate}%</span>
            </p>
          </>
        ),
      },
      hr_kpi_active: {
        accent: 'bg-emerald-500',
        node: (
          <>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Employees</p>
            <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
              {k.activeEmployees}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">Currently active on roster</p>
          </>
        ),
      },
      hr_kpi_onboarding: {
        accent: 'bg-sky-500',
        node: (
          <>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Onboarding</p>
            <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400 mt-1.5">
              {k.onboardingEmployees}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">In IT setup or CRM training</p>
          </>
        ),
      },
      hr_kpi_leave: {
        accent: 'bg-rose-500',
        node: (
          <>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">On Leave / Inactive</p>
            <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-1.5">
              {k.onLeaveEmployees + k.inactiveEmployees}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              {k.onLeaveEmployees} on leave · {k.inactiveEmployees} inactive
            </p>
          </>
        ),
      },
    };

    const renderHrWidgetById = (id: string, idx: number) => {
      const meta = HR_WIDGET_CATALOG.find((w) => w.id === id);
      const defaultSpan = meta?.defaultSpan || '6';

      if (id === 'hr_w_departments') {
        return renderDraggableWidget(
          id,
          idx,
          visibleHrWidgets.length,
          defaultSpan,
          'Department Distribution',
          'Active employee headcount across departments',
          null,
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.departments} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Employees" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {data.departments.map((_: any, i: number) => (
                    <Cell key={i} fill={STATUS_BAR_COLORS[i % STATUS_BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );
      }

      if (id === 'hr_w_status') {
        return renderDraggableWidget(
          id,
          idx,
          visibleHrWidgets.length,
          defaultSpan,
          'Employment Status Breakdown',
          'Active, onboarding, and leave proportions',
          null,
          <>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusBreakdown}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {data.statusBreakdown.map((_: any, i: number) => (
                      <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {data.statusBreakdown.map((s: any, i: number) => (
                <div key={s.name} className="flex items-center justify-between text-xs px-2 py-1">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: SOURCE_COLORS[i % SOURCE_COLORS.length] }}
                    />
                    {s.name}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">{s.count}</span>
                </div>
              ))}
            </div>
          </>
        );
      }

      if (id === 'hr_w_joiners') {
        return renderDraggableWidget(
          id,
          idx,
          visibleHrWidgets.length,
          defaultSpan,
          'Recent Joiners & Onboarding',
          null,
          <button
            type="button"
            onClick={() => onNavigate('lead-assignments')}
            className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
          >
            Lead Assignments
          </button>,
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Employee</th>
                  <th className="py-2.5 px-4">Department</th>
                  <th className="py-2.5 px-4">Designation</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Onboarding</th>
                  <th className="py-2.5 px-5 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {data.recentJoiners.map((emp: any) => (
                  <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {emp.first_name} {emp.last_name}
                      <span className="ml-2 text-[11px] font-mono text-slate-400">{emp.employee_code}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{emp.department}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{emp.designation}</td>
                    <td className="py-3 px-4"><StatusLabel status={emp.employment_status} /></td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{emp.onboarding_stage}</td>
                    <td className="py-3 px-5 font-mono tabular-nums text-slate-500 text-right">
                      {formatShortDate(emp.joining_date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
          true
        );
      }

      return null;
    };

    return (
      <div className="space-y-4">
        <ModuleHeader
          title="HR & Employee Dashboard"
          subtitle="Headcount, onboarding pipeline, and departmental distribution across the company."
          actions={
            <>
              {user?.role === 'Admin' && (
                <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700">
                  {(['company', 'team', 'personal', 'hr'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScope(sc)}
                      className={`px-2.5 h-8 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        scope === sc
                          ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {sc === 'company' ? 'Company' : sc === 'team' ? 'Team' : sc === 'personal' ? 'Personal' : 'HR'}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setCustomizeMode((c) => !c)}
                className={customizeMode ? CRM_BTN_PRIMARY : CRM_BTN_SECONDARY}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{customizeMode ? 'Done Editing' : 'Customize'}</span>
              </button>
            </>
          }
        />

        {renderCustomizeBanner()}

        {visibleHrKpis.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {visibleHrKpis.map((id, idx) => {
              const card = hrKpiRenderers[id];
              if (!card) return null;
              return renderDraggableKpi(id, idx, visibleHrKpis.length, card.accent, card.node);
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {visibleHrWidgets.map((id, idx) => renderHrWidgetById(id, idx))}
        </div>

        <DashboardCustomizeModal
          open={customizeModalOpen}
          onClose={() => setCustomizeModalOpen(false)}
          scope="hr"
          layout={layout}
          onToggleKpi={handleToggleKpi}
          onToggleWidget={handleToggleWidget}
          onReset={handleResetLayout}
        />
      </div>
    );
  }

  // ======================== SALES DASHBOARD (Company / Team / Personal) ========================
  const k = data?.kpis || {};
  const allowedScopes: string[] = data?.allowedScopes || ['personal'];

  const visibleSalesKpis = layout.kpiOrder.filter((id) => !layout.hiddenKpis.includes(id));
  const visibleSalesWidgets = layout.widgetOrder.filter((id) => {
    if (layout.hiddenWidgets.includes(id)) return false;
    if (id === 'w_exec_perf' && !(data?.executivePerformance || []).length) return false;
    if (
      id === 'w_recent_crm_activity' &&
      user?.role !== 'Admin' &&
      !(data?.recentCrmActivities || []).length
    ) {
      return false;
    }
    return true;
  });

  const salesKpiRenderers: Record<string, { accent: string; node: React.ReactNode }> = {
    kpi_total_leads: {
      accent: 'bg-[#635BDB]',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Leads</p>
          <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {k.totalLeads}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
            {k.newLeads} new · {k.activeLeads} active · {k.convertedLeads} converted
          </p>
        </>
      ),
    },
    kpi_won_revenue: {
      accent: 'bg-emerald-500',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Closed Won Revenue</p>
          <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {formatCurrency(k.totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 inline-flex items-center gap-1">
            {k.revenueGrowthPct >= 0 ? (
              <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            )}
            <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {k.revenueGrowthPct >= 0 ? '+' : ''}
              {k.revenueGrowthPct}%
            </span>
            <span>30d momentum</span>
          </p>
        </>
      ),
    },
    kpi_conversion_rate: {
      accent: 'bg-amber-500',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Lead Conversion Rate</p>
          <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {k.conversionRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
            Win rate · <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">{k.winRate}%</span> ({k.wonDeals}W / {k.lostDeals}L)
          </p>
        </>
      ),
    },
    kpi_target_achievement: {
      accent: 'bg-sky-500',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Target Attainment</p>
          <p className="text-2xl sm:text-3xl font-display font-bold font-mono tabular-nums text-[#635BDB] dark:text-[#A5B4FC] mt-1.5">
            {k.targetAchievementPct}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
            Avg deal · <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(k.avgDealValue)}</span>
          </p>
        </>
      ),
    },
    kpi_open_pipeline: {
      accent: 'bg-slate-300 dark:bg-slate-700',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Open Pipeline Value</p>
          <p className="text-xl sm:text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {formatCurrency(k.openPipelineValue)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">Active opportunities in flight</p>
        </>
      ),
    },
    kpi_open_deals: {
      accent: 'bg-slate-300 dark:bg-slate-700',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Open Deals</p>
          <p className="text-xl sm:text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {k.openDeals} <span className="text-xs font-normal text-slate-400">of {k.totalDeals}</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">Currently progressing stages</p>
        </>
      ),
    },
    kpi_monthly_revenue: {
      accent: 'bg-slate-300 dark:bg-slate-700',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Last 30d Won Revenue</p>
          <p className="text-xl sm:text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {formatCurrency(k.monthlyRevenue)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">Trailing 30-day closed deals</p>
        </>
      ),
    },
    kpi_active_quota: {
      accent: 'bg-slate-300 dark:bg-slate-700',
      node: (
        <>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Quota Target</p>
          <p className="text-xl sm:text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {formatCurrency(k.targetAmount)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">Current period target goal</p>
        </>
      ),
    },
  };

  const renderSalesWidgetById = (id: string, idx: number) => {
    const meta = SALES_WIDGET_CATALOG.find((w) => w.id === id);
    const defaultSpan = meta?.defaultSpan || '6';

    if (id === 'w_target_progress') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Sales Target Progress & Team Goal Attainment',
        'Live revenue quota progress, expected time pace, and individual contributor breakdown',
        <div className="flex items-center gap-3 whitespace-nowrap">
          <button
            type="button"
            onClick={() => onNavigate('targets')}
            className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
          >
            Manage Targets
          </button>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('deals')}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
          >
            Closed Deals
          </button>
        </div>,
        <SalesTargetProgressCard
          progress={data?.teamTargetProgress}
          canManageTargets={hasPermission('targets:manage')}
          theme={theme}
          liveCelebration={liveCelebration}
          onDismissCelebration={() => setLiveCelebration(null)}
          onNavigate={onNavigate}
          onTargetUpdated={() => loadDashboard(scope, range)}
        />
      );
    }

    if (id === 'w_pipeline_forecast') {
      const startLabel = data?.pipelineForecast?.startMonth || '';
      const endLabel = data?.pipelineForecast?.endMonth || '';
      const subtitleRange =
        startLabel && endLabel
          ? `Expected weighted & unweighted pipeline by close month (${startLabel} – ${endLabel})`
          : 'Expected weighted & unweighted pipeline values projected by month';
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Forecasted Pipeline Revenue by Month',
        subtitleRange,
        <div className="flex items-center gap-3 whitespace-nowrap">
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
          >
            Open Pipeline
          </button>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
          >
            Full Forecast
          </button>
        </div>,
        <PipelineMonthlyForecastChart
          forecast={data?.pipelineForecast}
          theme={theme}
          onNavigate={onNavigate}
        />
      );
    }

    if (id === 'w_revenue_forecast') {
      const fy = data?.revenueForecast?.fiscalYear || new Date().getFullYear();
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        `Q3 & Q4 Revenue Forecast Milestones (FY ${fy})`,
        'Closed-won revenue plus probability-weighted open pipeline against Q3 and Q4 targets',
        <div className="flex items-center gap-3 whitespace-nowrap">
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
          >
            Open Pipeline
          </button>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('targets')}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
          >
            Targets
          </button>
        </div>,
        <RevenueForecastWidget
          forecast={data?.revenueForecast}
          theme={theme}
          onNavigate={onNavigate}
        />
      );
    }

    if (id === 'w_revenue_trend') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Revenue & Pipeline Performance (6 Months)',
        'Closed Won revenue compared against total monthly deal volume',
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
        >
          View Reports
        </button>,
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.monthlySeries || []} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#635BDB" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#635BDB" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v) => formatCurrency(v, true)}
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => formatCurrency(Number(v))} />
              <Area
                type="monotone"
                dataKey="pipeline"
                name="Total Deal Volume"
                stroke="#94A3B8"
                strokeDasharray="4 4"
                fill="transparent"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Won Revenue"
                stroke="#635BDB"
                fill="url(#revFill)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (id === 'w_leads_status') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Leads by Status',
        'Current funnel distribution across stages',
        <button
          type="button"
          onClick={() => onNavigate('leads')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
        >
          Manage Leads
        </button>,
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.leadsByStatus || []} margin={{ top: 10, right: 8, left: -18, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="status"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                angle={-22}
                textAnchor="end"
              />
              <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="Leads" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {(data?.leadsByStatus || []).map((_: any, i: number) => (
                  <Cell key={i} fill={STATUS_BAR_COLORS[i % STATUS_BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (id === 'w_lead_sources') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Lead Source Distribution',
        'Share across acquisition channels',
        null,
        <>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.leadsBySource || []}
                  dataKey="count"
                  nameKey="source"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {(data?.leadsBySource || []).map((_: any, i: number) => (
                    <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2">
            {(data?.leadsBySource || []).map((s: any, i: number) => (
              <div key={s.source} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: SOURCE_COLORS[i % SOURCE_COLORS.length] }}
                  />
                  <span className="truncate">{s.source}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium">
                  {s.count} ({s.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </>
      );
    }

    if (id === 'w_deals_pipeline') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Deals Pipeline Value by Stage',
        'Total deal value across Kanban stages',
        <button
          type="button"
          onClick={() => onNavigate('pipeline')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
        >
          Open Kanban
        </button>,
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.dealsPipeline || []} margin={{ top: 10, right: 12, left: 4, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="stage"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                angle={-18}
                textAnchor="end"
              />
              <YAxis
                tickFormatter={(v) => formatCurrency(v, true)}
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => formatCurrency(Number(v))} />
              <Bar dataKey="value" name="Stage Value" fill="#635BDB" radius={[6, 6, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (id === 'w_exec_perf') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Sales Executive Performance',
        'Leads converted, won deals, revenue, and quota attainment',
        <button
          type="button"
          onClick={() => onNavigate('targets')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
        >
          Manage Targets
        </button>,
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">Sales Executive</th>
                <th className="py-2.5 px-4 text-right">Leads</th>
                <th className="py-2.5 px-4 text-right">Converted</th>
                <th className="py-2.5 px-4 text-right">Conv. Rate</th>
                <th className="py-2.5 px-4 text-right">Won Deals</th>
                <th className="py-2.5 px-4 text-right">Revenue</th>
                <th className="py-2.5 px-5 text-right">Quota Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {data.executivePerformance.map((rep: any) => (
                <tr key={rep.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={rep.name} color={rep.avatar_color} size="xs" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{rep.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{rep.designation}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{rep.leadsAssigned}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{rep.leadsConverted}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{rep.conversionRate}%</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{rep.dealsClosed}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatCurrency(rep.revenue)}
                  </td>
                  <td className="py-3 px-5 text-right">
                    <div className="inline-flex items-center gap-2.5 justify-end">
                      <div className="w-24 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#635BDB] rounded-full"
                          style={{ width: `${Math.min(100, rep.targetAchievement)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums font-medium w-10 text-right">
                        {rep.targetAchievement}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
        true
      );
    }

    if (id === 'w_recent_leads') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Recent Leads',
        null,
        <button
          type="button"
          onClick={() => onNavigate('leads')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
        >
          View all leads
        </button>,
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">Lead</th>
                <th className="py-2.5 px-4">Company</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Budget</th>
                <th className="py-2.5 px-5">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {(data?.recentLeads || []).map((l: any) => (
                <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5 font-semibold text-slate-900 dark:text-slate-100">
                    {l.first_name} {l.last_name}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{l.company_name}</td>
                  <td className="py-3 px-4"><StatusLabel status={l.lead_status} /></td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                    {formatCurrency(l.estimated_budget)}
                  </td>
                  <td className="py-3 px-5 text-slate-600 dark:text-slate-300">{l.owner_name || 'Unassigned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
        true
      );
    }

    if (id === 'w_follow_ups') {
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Upcoming & Overdue Follow-ups',
        null,
        <button
          type="button"
          onClick={() => onNavigate('activities')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
        >
          Open Calendar
        </button>,
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(data?.upcomingActivities || []).length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">No scheduled follow-ups.</p>
          ) : (
            (data?.upcomingActivities || []).map((act: any) => (
              <div key={act.id} className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {act.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {act.activity_type} · {act.owner_name}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <StatusLabel status={act.status} />
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    {formatShortDate(act.due_date)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>,
        true
      );
    }

    if (id === 'w_recent_crm_activity') {
      const feed: any[] = data?.recentCrmActivities || [];
      return renderDraggableWidget(
        id,
        idx,
        visibleSalesWidgets.length,
        defaultSpan,
        'Recent CRM Activity',
        'Live lead status updates, conversions, and team assignments',
        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap"
        >
          All Alerts
        </button>,
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {feed.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">
              No recent CRM lead activity recorded yet.
            </p>
          ) : (
            feed.map((act: any) => {
              const meta = act.metadata || {};
              const prevStatus = meta.previousStatus || meta.oldStatus;
              const transition =
                prevStatus && meta.newStatus
                  ? `${prevStatus} → ${meta.newStatus}`
                  : act.event_type === 'LEAD_CONVERTED'
                    ? 'Converted to Deal'
                    : null;
              const clickable = Boolean(act.entity_id && onOpenNotification);
              return (
                <div
                  key={act.id}
                  onClick={() => {
                    if (clickable) {
                      onOpenNotification?.({
                        entity_type: act.entity_type,
                        entity_id: act.entity_id,
                      });
                    }
                  }}
                  className={`px-5 py-3 flex items-start justify-between gap-4 ${
                    clickable
                      ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {act.title}
                      </p>
                      {transition && (
                        <span className="text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                          {transition}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                      {act.message}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {act.actor_name && (
                      <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {act.actor_name}
                      </p>
                    )}
                    <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5 whitespace-nowrap">
                      {formatShortDate(act.created_at)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>,
        true
      );
    }

    return null;
  };

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={scopeLabelMap[data?.mode || 'personal']}
        subtitle={`Welcome back, ${user?.first_name || 'User'} · Drag KPI tiles or widgets to customize your workspace.`}
        actions={
          <>
            {allowedScopes.length > 1 && (
              <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700">
                {allowedScopes.map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setScope(sc)}
                    className={`px-2.5 h-8 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      scope === sc
                        ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {sc === 'company' ? 'Company' : sc === 'team' ? 'Team' : sc === 'personal' ? 'My Sales' : 'HR'}
                  </button>
                ))}
              </div>
            )}

            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Date range filter"
              className={CRM_SELECT}
            >
              <option value="all">All Time</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="1y">Last 12 Months</option>
            </select>

            <button
              type="button"
              onClick={() => loadDashboard(scope, range)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setCustomizeMode((c) => !c)}
              className={customizeMode ? CRM_BTN_PRIMARY : CRM_BTN_SECONDARY}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{customizeMode ? 'Done Editing' : 'Customize'}</span>
            </button>

            {hasPermission('dashboard:tv') && (
              <button
                type="button"
                onClick={() => onNavigate('tv')}
                className={CRM_BTN_SECONDARY}
              >
                <Monitor className="h-3.5 w-3.5 text-[#635BDB]" />
                <span>TV Overview</span>
              </button>
            )}
          </>
        }
      />

      {renderCustomizeBanner()}

      {/* AI Daily Work & Follow-Up Briefing */}
      <AiDailyBriefCard onNavigate={onNavigate} />

      {/* Drag-and-Drop Reorderable KPI Metric Cards */}
      {visibleSalesKpis.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {visibleSalesKpis.map((id, idx) => {
            const card = salesKpiRenderers[id];
            if (!card) return null;
            return renderDraggableKpi(id, idx, visibleSalesKpis.length, card.accent, card.node);
          })}
        </div>
      )}

      {/* Drag-and-Drop Reorderable & Resizable Widgets Grid */}
      {visibleSalesWidgets.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {visibleSalesWidgets.map((id, idx) => renderSalesWidgetById(id, idx))}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            All dashboard widgets are currently hidden.
          </p>
          <button
            type="button"
            onClick={() => setCustomizeModalOpen(true)}
            className={CRM_BTN_PRIMARY}
          >
            Show Widgets
          </button>
        </div>
      )}

      <DashboardCustomizeModal
        open={customizeModalOpen}
        onClose={() => setCustomizeModalOpen(false)}
        scope="sales"
        layout={layout}
        onToggleKpi={handleToggleKpi}
        onToggleWidget={handleToggleWidget}
        onReset={handleResetLayout}
      />
    </div>
  );
}
