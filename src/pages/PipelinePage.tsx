import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  DollarSign,
  Flag,
  GripVertical,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  ModuleHeader,
  SummaryRibbon,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  formatCurrency,
  formatShortDate,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { DealRiskInspectionModal } from '../components/deals/DealRiskInspectionModal';
import { useAuth } from '../context/AuthContext';
import type {
  Deal,
  DealAiRiskAssessment,
  DealRiskLevel,
  DealStage,
  DealTelemetrySignals,
} from '../types/crm';

type SwimlaneMode = 'none' | 'rep' | 'priority' | 'source';

const SWIMLANE_STORAGE_KEY = 'sosapient_pipeline_swimlane';

const PIPELINE_COLUMNS: Array<{ stage: DealStage; accent: string }> = [
  { stage: 'Qualification', accent: 'bg-sky-500' },
  { stage: 'Needs Analysis', accent: 'bg-[#635BDB]' },
  { stage: 'Proposal', accent: 'bg-violet-500' },
  { stage: 'Negotiation', accent: 'bg-amber-500' },
  { stage: 'Contract Sent', accent: 'bg-cyan-500' },
  { stage: 'Closed Won', accent: 'bg-emerald-500' },
  { stage: 'Closed Lost', accent: 'bg-rose-500' },
];

const PRIORITY_ORDER: Array<Deal['priority']> = ['Urgent', 'High', 'Medium', 'Low'];

const PRIORITY_DOT_CLASS: Record<Deal['priority'], string> = {
  Urgent: 'bg-rose-500',
  High: 'bg-amber-500',
  Medium: 'bg-sky-500',
  Low: 'bg-slate-400',
};

const SOURCE_PALETTE = [
  'bg-[#635BDB]',
  'bg-emerald-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-cyan-500',
  'bg-rose-500',
];

interface SwimlaneBucket {
  key: string;
  label: string;
  deals: Deal[];
  totalValue: number;
  weightedValue: number;
  avatarColor?: string;
  dotClass?: string;
}

function getStoredSwimlaneMode(): SwimlaneMode {
  try {
    const raw = localStorage.getItem(SWIMLANE_STORAGE_KEY);
    if (raw === 'none' || raw === 'rep' || raw === 'priority' || raw === 'source') {
      return raw;
    }
  } catch {
    // Ignore storage read issues
  }
  return 'none';
}

function getEffectiveDealRisk(deal: Deal): {
  level: DealRiskLevel;
  score: number;
  isStalled: boolean;
  headline: string;
  isAiAssessed: boolean;
  daysInStage: number;
  overdueCount: number;
} {
  const ai = deal.ai_risk_assessment;
  const tel = deal.telemetry_signals;
  if (ai && ai.assessed_at) {
    return {
      level: ai.risk_level || 'Low',
      score: Number(ai.risk_score) || 0,
      isStalled: Boolean(ai.is_stalled),
      headline: ai.headline || tel?.baseline_headline || 'AI risk assessed',
      isAiAssessed: true,
      daysInStage: tel?.days_in_stage ?? ai.days_in_stage ?? 0,
      overdueCount: tel?.overdue_activities ?? ai.overdue_activities ?? 0,
    };
  }
  const fallbackLevel: DealRiskLevel =
    tel?.baseline_risk_level ||
    (deal.health_status === 'At Risk'
      ? 'High'
      : deal.health_status === 'Need Attention'
        ? 'Medium'
        : 'Low');
  return {
    level: fallbackLevel,
    score: tel?.baseline_risk_score ?? 0,
    isStalled: Boolean(tel?.is_stalled),
    headline: tel?.baseline_headline || 'Click to run AI risk scan',
    isAiAssessed: false,
    daysInStage: tel?.days_in_stage ?? 0,
    overdueCount: tel?.overdue_activities ?? 0,
  };
}

function isDealRiskFlagged(deal: Deal): boolean {
  if (deal.pipeline_stage === 'Closed Won' || deal.pipeline_stage === 'Closed Lost') return false;
  const eff = getEffectiveDealRisk(deal);
  return eff.isStalled || eff.level === 'High' || eff.level === 'Critical' || eff.level === 'Medium';
}

function KanbanDealCard({
  deal,
  canMove,
  onQuickStage,
  onInspectRisk,
}: {
  deal: Deal;
  canMove: boolean;
  onQuickStage: (id: string, stage: DealStage) => void;
  onInspectRisk: (deal: Deal) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: deal.id,
    disabled: !canMove,
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.55 : 1,
    zIndex: isDragging ? 30 : 'auto',
  };

  const priority = deal.priority || 'Medium';
  const leadSource = deal.lead_source?.trim() || 'Direct Deal';
  const isClosed = deal.pipeline_stage === 'Closed Won' || deal.pipeline_stage === 'Closed Lost';
  const risk = getEffectiveDealRisk(deal);

  const riskStripClass =
    risk.level === 'Critical' || risk.level === 'High'
      ? 'border-l-rose-500 bg-rose-50/65 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/50 text-rose-800 dark:text-rose-200'
      : risk.level === 'Medium' || risk.isStalled
        ? 'border-l-amber-500 bg-amber-50/65 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-900/50 text-amber-800 dark:text-amber-200'
        : 'border-l-emerald-500 bg-slate-50/80 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300';

  const riskDotClass =
    risk.level === 'Critical' || risk.level === 'High'
      ? 'bg-rose-500'
      : risk.level === 'Medium' || risk.isStalled
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 transition-all hover:border-[#635BDB]/50 hover:shadow-xs"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-display font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {deal.deal_title}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {deal.company_name} · {deal.contact_person}
          </p>
        </div>
        {canMove && (
          <button
            type="button"
            {...listeners}
            {...attributes}
            className="p-1 text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] cursor-grab active:cursor-grabbing shrink-0"
            aria-label={`Drag ${deal.deal_title}`}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-0.5 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
          <DollarSign className="h-3 w-3 text-slate-400" />
          {formatCurrency(deal.deal_value).replace('$', '')}
        </span>
        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <Calendar className="h-3 w-3" />
          {formatShortDate(deal.expected_closing_date)}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${PRIORITY_DOT_CLASS[priority]}`} />
          <span className="font-medium text-slate-700 dark:text-slate-300">{priority}</span>
        </span>
        <span className="truncate max-w-[130px] text-right">{leadSource}</span>
      </div>

      {/* AI-Powered Deal Risk & Bottleneck Indicator */}
      {!isClosed && (
        <button
          type="button"
          onClick={() => onInspectRisk(deal)}
          className={`mt-2.5 w-full text-left rounded-md border border-l-[3px] px-2.5 py-2 transition-colors hover:brightness-95 dark:hover:brightness-110 ${riskStripClass}`}
          title="Inspect deal bottlenecks and run AI risk analysis"
        >
          <div className="flex items-center justify-between gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold min-w-0 truncate">
              <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${riskDotClass}`} />
              <span className="truncate">
                {risk.isAiAssessed ? `AI ${risk.level} Risk` : `${risk.level} Risk`}
                {risk.isStalled ? ' · Stalled' : ''}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold shrink-0">
              <Sparkles className="h-3 w-3 opacity-80" />
              {risk.score}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] opacity-90 line-clamp-1 leading-snug">
            {risk.headline}
          </p>
          {(risk.daysInStage > 0 || risk.overdueCount > 0) && (
            <p className="mt-1 text-[10px] font-mono tabular-nums opacity-75">
              {risk.daysInStage}d in stage
              {risk.overdueCount > 0 ? ` · ${risk.overdueCount} overdue` : ''}
            </p>
          )}
        </button>
      )}

      {/* Subtle probability progress line */}
      <div className="mt-2.5 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#635BDB]"
          style={{ width: `${Math.max(5, Math.min(100, Number(deal.probability || 0)))}%` }}
        />
      </div>

      <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Avatar name={deal.owner_name || 'Unassigned'} color={deal.owner_color} size="xs" />
          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
            {deal.owner_name ? deal.owner_name.split(' ')[0] : 'Unassigned'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {deal.probability}%
          </span>
          <StatusLabel status={deal.health_status} />
        </div>
      </div>

      {canMove && (
        <div className="mt-2.5">
          <select
            value={deal.pipeline_stage}
            onChange={(e) => onQuickStage(deal.id, e.target.value as DealStage)}
            aria-label={`Move ${deal.deal_title} stage`}
            className="w-full h-7 px-2 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[#635BDB]"
          >
            {PIPELINE_COLUMNS.map((c) => (
              <option key={c.stage} value={c.stage}>
                Stage: {c.stage}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

function KanbanColumn({
  column,
  deals,
  canMove,
  onQuickStage,
  onInspectRisk,
}: {
  column: (typeof PIPELINE_COLUMNS)[number];
  deals: Deal[];
  canMove: boolean;
  onQuickStage: (id: string, stage: DealStage) => void;
  onInspectRisk: (deal: Deal) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.stage,
    data: { stage: column.stage },
  });
  const stageValue = deals.reduce((acc, d) => acc + Number(d.deal_value || 0), 0);

  return (
    <div
      ref={setNodeRef}
      className={`w-[288px] shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 overflow-hidden flex flex-col transition-all ${
        isOver ? 'ring-2 ring-[#635BDB] bg-[#635BDB]/5 dark:bg-[#635BDB]/10' : ''
      }`}
    >
      <div className={`h-[3px] w-full ${column.accent}`} aria-hidden="true" />
      <div className="px-3.5 py-3 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-display font-bold text-slate-900 dark:text-slate-100 truncate">
              {column.stage}
            </h2>
            <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
              ({deals.length})
            </span>
          </div>
          <p className="text-xs font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC] mt-0.5">
            {formatCurrency(stageValue)}
          </p>
        </div>
      </div>

      <div className="p-2.5 space-y-2.5 flex-1 min-h-[260px]">
        {deals.length === 0 ? (
          <div className="h-24 rounded-lg border border-dashed border-slate-300/80 dark:border-slate-700 flex items-center justify-center text-[11px] text-slate-400">
            Drop deal here
          </div>
        ) : (
          deals.map((deal) => (
            <KanbanDealCard
              key={deal.id}
              deal={deal}
              canMove={canMove}
              onQuickStage={onQuickStage}
              onInspectRisk={onInspectRisk}
            />
          ))
        )}
      </div>
    </div>
  );
}

function SwimlaneStageCell({
  laneKey,
  stage,
  deals,
  canMove,
  onQuickStage,
  onInspectRisk,
}: {
  laneKey: string;
  stage: DealStage;
  deals: Deal[];
  canMove: boolean;
  onQuickStage: (id: string, stage: DealStage) => void;
  onInspectRisk: (deal: Deal) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${laneKey}::${stage}`,
    data: { stage, laneKey },
  });

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[124px] rounded-lg border p-2 space-y-2 transition-all ${
        isOver
          ? 'border-[#635BDB] ring-2 ring-[#635BDB]/50 bg-[#635BDB]/5 dark:bg-[#635BDB]/10'
          : 'border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40'
      }`}
    >
      {deals.length === 0 ? (
        <div className="h-24 rounded-md border border-dashed border-slate-300/70 dark:border-slate-700/70 flex items-center justify-center text-[11px] text-slate-400 dark:text-slate-500">
          Drop deal
        </div>
      ) : (
        deals.map((deal) => (
          <KanbanDealCard
            key={deal.id}
            deal={deal}
            canMove={canMove}
            onQuickStage={onQuickStage}
            onInspectRisk={onInspectRisk}
          />
        ))
      )}
    </div>
  );
}

export function PipelinePage({ onQuickAddDeal }: { onQuickAddDeal: () => void }) {
  const { hasPermission } = useAuth();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanningRisk, setScanningRisk] = useState(false);
  const [onlyRiskFlagged, setOnlyRiskFlagged] = useState(false);
  const [inspectingDealId, setInspectingDealId] = useState<string | null>(null);
  const [swimlaneBy, setSwimlaneBy] = useState<SwimlaneMode>(() => getStoredSwimlaneMode());
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const loadDeals = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: Deal[] }>('/deals?limit=150');
      setDeals(res.items || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load pipeline.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeals();
  }, []);

  const handleSwimlaneChange = (mode: SwimlaneMode) => {
    setSwimlaneBy(mode);
    setCollapsedLanes({});
    try {
      localStorage.setItem(SWIMLANE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors
    }
  };

  const handleDealRiskUpdated = (
    dealId: string,
    assessment: DealAiRiskAssessment,
    telemetry?: DealTelemetrySignals | null
  ) => {
    setDeals((curr) =>
      curr.map((d) =>
        d.id === dealId
          ? {
              ...d,
              ai_risk_assessment: assessment,
              ...(telemetry ? { telemetry_signals: telemetry } : {}),
            }
          : d
      )
    );
  };

  const handleBatchAiRiskScan = async () => {
    const openIds = deals
      .filter((d) => d.pipeline_stage !== 'Closed Won' && d.pipeline_stage !== 'Closed Lost')
      .slice(0, 20)
      .map((d) => d.id);

    if (openIds.length === 0) {
      toast.info('No open deals on the pipeline board to scan.');
      return;
    }

    setScanningRisk(true);
    try {
      const res = await apiFetch<{
        assessedCount: number;
        results: Array<{
          dealId: string;
          ai_risk_assessment: DealAiRiskAssessment;
          telemetry_signals?: DealTelemetrySignals | null;
        }>;
      }>('/deals/ai-risk-batch', {
        method: 'POST',
        body: JSON.stringify({ dealIds: openIds }),
      });

      const byId = new Map(res.results.map((r) => [r.dealId, r]));
      setDeals((curr) =>
        curr.map((d) => {
          const hit = byId.get(d.id);
          if (!hit) return d;
          return {
            ...d,
            ai_risk_assessment: hit.ai_risk_assessment,
            ...(hit.telemetry_signals ? { telemetry_signals: hit.telemetry_signals } : {}),
          };
        })
      );
      toast.success(`AI risk scan completed for ${res.assessedCount} open deal(s).`);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to run AI deal risk scan.');
    } finally {
      setScanningRisk(false);
    }
  };

  const moveDealToStage = async (dealId: string, nextStage: DealStage) => {
    const existing = deals.find((d) => d.id === dealId);
    if (!existing || existing.pipeline_stage === nextStage) return;

    const prevDeals = deals;
    setDeals((curr) =>
      curr.map((d) => (d.id === dealId ? { ...d, pipeline_stage: nextStage } : d))
    );

    try {
      const updated = await apiFetch<Deal>(`/deals/${dealId}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ pipeline_stage: nextStage }),
      });
      setDeals((curr) =>
        curr.map((d) => (d.id === dealId ? { ...d, ...updated } : d))
      );
      toast.success(`Moved "${existing.deal_title}" to ${nextStage}`);
    } catch (err: any) {
      setDeals(prevDeals);
      toast.error(err?.message || 'Unable to move deal.');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const dealId = String(active.id);
    const stageFromData = over.data.current?.stage as DealStage | undefined;
    const nextStage =
      stageFromData ||
      (PIPELINE_COLUMNS.some((c) => c.stage === over.id) ? (over.id as DealStage) : undefined);

    if (!nextStage) return;
    moveDealToStage(dealId, nextStage);
  };

  const visibleDeals = useMemo(() => {
    if (!onlyRiskFlagged) return deals;
    return deals.filter(isDealRiskFlagged);
  }, [deals, onlyRiskFlagged]);

  const swimlanes = useMemo<SwimlaneBucket[]>(() => {
    if (swimlaneBy === 'none') return [];

    const summarize = (bucketDeals: Deal[]) => {
      const totalValue = bucketDeals.reduce((sum, d) => sum + Number(d.deal_value || 0), 0);
      const weightedValue = bucketDeals.reduce(
        (sum, d) => sum + (Number(d.deal_value || 0) * Number(d.probability || 0)) / 100,
        0
      );
      return { totalValue, weightedValue };
    };

    if (swimlaneBy === 'priority') {
      return PRIORITY_ORDER.map((priority) => {
        const bucketDeals = visibleDeals.filter((d) => (d.priority || 'Medium') === priority);
        const { totalValue, weightedValue } = summarize(bucketDeals);
        return {
          key: `priority:${priority}`,
          label: `${priority} Priority`,
          deals: bucketDeals,
          totalValue,
          weightedValue,
          dotClass: PRIORITY_DOT_CLASS[priority],
        };
      });
    }

    if (swimlaneBy === 'rep') {
      const grouped = new Map<
        string,
        { label: string; color?: string; deals: Deal[] }
      >();

      visibleDeals.forEach((deal) => {
        const repName = deal.owner_name?.trim() || 'Unassigned';
        const key = deal.assigned_to ? `rep:${deal.assigned_to}` : `rep:${repName}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.deals.push(deal);
        } else {
          grouped.set(key, {
            label: repName,
            color: deal.owner_color,
            deals: [deal],
          });
        }
      });

      return Array.from(grouped.entries())
        .map(([key, group]) => {
          const { totalValue, weightedValue } = summarize(group.deals);
          return {
            key,
            label: group.label,
            deals: group.deals,
            totalValue,
            weightedValue,
            avatarColor: group.color || '#635BDB',
          };
        })
        .sort((a, b) => {
          if (a.label === 'Unassigned') return 1;
          if (b.label === 'Unassigned') return -1;
          return b.totalValue - a.totalValue;
        });
    }

    // Group by lead source
    const grouped = new Map<string, Deal[]>();
    visibleDeals.forEach((deal) => {
      const source = deal.lead_source?.trim() || 'Direct Deal';
      const arr = grouped.get(source);
      if (arr) {
        arr.push(deal);
      } else {
        grouped.set(source, [deal]);
      }
    });

    return Array.from(grouped.entries())
      .map(([source, bucketDeals], idx) => {
        const { totalValue, weightedValue } = summarize(bucketDeals);
        return {
          key: `source:${source}`,
          label: source,
          deals: bucketDeals,
          totalValue,
          weightedValue,
          dotClass: SOURCE_PALETTE[idx % SOURCE_PALETTE.length],
        };
      })
      .sort((a, b) => {
        if (a.label === 'Direct Deal') return 1;
        if (b.label === 'Direct Deal') return -1;
        return b.totalValue - a.totalValue;
      });
  }, [visibleDeals, swimlaneBy]);

  const toggleLane = (laneKey: string) => {
    setCollapsedLanes((prev) => ({ ...prev, [laneKey]: !prev[laneKey] }));
  };

  const allLanesCollapsed =
    swimlanes.length > 0 && swimlanes.every((lane) => Boolean(collapsedLanes[lane.key]));

  const toggleAllLanes = () => {
    if (allLanesCollapsed) {
      setCollapsedLanes({});
      return;
    }
    const next: Record<string, boolean> = {};
    swimlanes.forEach((lane) => {
      next[lane.key] = true;
    });
    setCollapsedLanes(next);
  };

  const openDeals = deals.filter(
    (d) => d.pipeline_stage !== 'Closed Won' && d.pipeline_stage !== 'Closed Lost'
  );
  const wonDeals = deals.filter((d) => d.pipeline_stage === 'Closed Won');
  const flaggedRiskDeals = openDeals.filter(isDealRiskFlagged);
  const openPipelineVal = openDeals.reduce((acc, d) => acc + Number(d.deal_value || 0), 0);
  const weightedForecast = openDeals.reduce(
    (acc, d) => acc + (Number(d.deal_value || 0) * Number(d.probability || 0)) / 100,
    0
  );
  const wonVal = wonDeals.reduce((acc, d) => acc + Number(d.deal_value || 0), 0);
  const canMoveDeals = hasPermission('deals:stage');
  const inspectingDeal = deals.find((d) => d.id === inspectingDealId) || null;

  const swimlaneOptions: Array<{
    id: SwimlaneMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'none', label: 'Standard Board', icon: Layers },
    { id: 'rep', label: 'Sales Rep', icon: Users },
    { id: 'priority', label: 'Priority', icon: Flag },
    { id: 'source', label: 'Lead Source', icon: Compass },
  ];

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Sales Pipeline"
        count={deals.length}
        countLabel={deals.length === 1 ? 'deal' : 'deals'}
        subtitle="Drag opportunities across stages, inspect AI deal risk indicators, and group swimlanes by rep, priority, or source."
        actions={
          <>
            <button
              type="button"
              onClick={handleBatchAiRiskScan}
              disabled={scanningRisk || openDeals.length === 0}
              className={CRM_BTN_SECONDARY}
            >
              <Sparkles className={`h-3.5 w-3.5 text-[#635BDB] ${scanningRisk ? 'animate-pulse' : ''}`} />
              <span>{scanningRisk ? 'Scanning Risk...' : 'AI Risk Scan'}</span>
            </button>
            <button type="button" onClick={loadDeals} className={CRM_BTN_SECONDARY}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {hasPermission('deals:create') && (
              <button type="button" onClick={onQuickAddDeal} className={CRM_BTN_PRIMARY}>
                <Plus className="h-3.5 w-3.5" />
                <span>New Deal</span>
              </button>
            )}
          </>
        }
      />

      <SummaryRibbon
        items={[
          {
            label: 'Active Pipeline',
            value: formatCurrency(openPipelineVal),
            subtext: `${openDeals.length} open opportunities`,
            tone: 'brand',
          },
          {
            label: 'Weighted Forecast',
            value: formatCurrency(weightedForecast),
            subtext: 'Probability-adjusted value',
            tone: 'sky',
          },
          {
            label: 'Stalled / Risk Flagged',
            value: flaggedRiskDeals.length,
            subtext: 'Open deals needing intervention',
            tone: flaggedRiskDeals.length > 0 ? 'amber' : 'emerald',
          },
          {
            label: 'Closed Won',
            value: formatCurrency(wonVal),
            subtext: `${wonDeals.length} deals won`,
            tone: 'emerald',
          },
        ]}
      />

      {/* Swimlane & Risk Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap shrink-0">
            <Layers className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" />
            Group swimlanes by:
          </span>
          <div
            role="group"
            aria-label="Swimlane grouping"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-1"
          >
            {swimlaneOptions.map((opt) => {
              const Icon = opt.icon;
              const active = swimlaneBy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSwimlaneChange(opt.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#635BDB] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setOnlyRiskFlagged((v) => !v)}
            aria-pressed={onlyRiskFlagged}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyRiskFlagged
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            <span>Stalled / Risk Only</span>
            <span className="font-mono tabular-nums text-[11px]">({flaggedRiskDeals.length})</span>
          </button>

          {swimlaneBy !== 'none' && swimlanes.length > 0 && (
            <>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {swimlanes.length} {swimlanes.length === 1 ? 'lane' : 'lanes'}
              </span>
              <button
                type="button"
                onClick={toggleAllLanes}
                className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline whitespace-nowrap shrink-0"
              >
                {allLanesCollapsed ? 'Expand all' : 'Collapse all'}
              </button>
            </>
          )}
        </div>
      </div>

      {loading && deals.length === 0 ? (
        <SkeletonRows rows={6} />
      ) : (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          {swimlaneBy === 'none' ? (
            <div className="flex items-start gap-3.5 overflow-x-auto pb-4">
              {PIPELINE_COLUMNS.map((col) => (
                <KanbanColumn
                  key={col.stage}
                  column={col}
                  deals={visibleDeals.filter((d) => d.pipeline_stage === col.stage)}
                  canMove={canMoveDeals}
                  onQuickStage={moveDealToStage}
                  onInspectRisk={(d) => setInspectingDealId(d.id)}
                />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto pb-4">
              <div className="min-w-[1860px] space-y-3">
                {/* Global Stage Header Row */}
                <div className="grid grid-cols-7 gap-3">
                  {PIPELINE_COLUMNS.map((col) => {
                    const stageDeals = visibleDeals.filter((d) => d.pipeline_stage === col.stage);
                    const stageTotal = stageDeals.reduce(
                      (sum, d) => sum + Number(d.deal_value || 0),
                      0
                    );
                    return (
                      <div
                        key={col.stage}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
                      >
                        <div className={`h-[3px] w-full ${col.accent}`} aria-hidden="true" />
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h2 className="text-xs font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                                {col.stage}
                              </h2>
                              <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
                                ({stageDeals.length})
                              </span>
                            </div>
                            <p className="text-xs font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC] mt-0.5">
                              {formatCurrency(stageTotal)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Swimlanes */}
                {swimlanes.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    No deals match the current swimlane view.
                  </div>
                ) : (
                  swimlanes.map((lane) => {
                    const isCollapsed = Boolean(collapsedLanes[lane.key]);
                    return (
                      <section
                        key={lane.key}
                        aria-label={`Swimlane ${lane.label}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
                      >
                        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70">
                          <div className="sticky left-3.5 inline-flex flex-wrap items-center gap-4 max-w-[calc(100vw-6rem)]">
                            <button
                              type="button"
                              onClick={() => toggleLane(lane.key)}
                              aria-expanded={!isCollapsed}
                              className="inline-flex items-center gap-2 text-left group"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-[#635BDB]" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-[#635BDB]" />
                              )}
                              {lane.avatarColor ? (
                                <Avatar name={lane.label} color={lane.avatarColor} size="xs" />
                              ) : (
                                <span
                                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                                    lane.dotClass || 'bg-[#635BDB]'
                                  }`}
                                />
                              )}
                              <span className="text-xs font-display font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC]">
                                {lane.label}
                              </span>
                            </button>

                            <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              <span>
                                <strong className="text-slate-800 dark:text-slate-200">
                                  {lane.deals.length}
                                </strong>{' '}
                                {lane.deals.length === 1 ? 'deal' : 'deals'}
                              </span>
                              <span>
                                Value:{' '}
                                <strong className="text-slate-900 dark:text-slate-100">
                                  {formatCurrency(lane.totalValue)}
                                </strong>
                              </span>
                              <span>
                                Weighted:{' '}
                                <strong className="text-[#635BDB] dark:text-[#A5B4FC]">
                                  {formatCurrency(lane.weightedValue)}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        {!isCollapsed && (
                          <div className="p-2.5 grid grid-cols-7 gap-3 bg-slate-100/40 dark:bg-slate-950/30">
                            {PIPELINE_COLUMNS.map((col) => (
                              <SwimlaneStageCell
                                key={`${lane.key}::${col.stage}`}
                                laneKey={lane.key}
                                stage={col.stage}
                                deals={lane.deals.filter((d) => d.pipeline_stage === col.stage)}
                                canMove={canMoveDeals}
                                onQuickStage={moveDealToStage}
                                onInspectRisk={(d) => setInspectingDealId(d.id)}
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </DndContext>
      )}

      <DealRiskInspectionModal
        deal={inspectingDeal}
        onClose={() => setInspectingDealId(null)}
        onUpdated={handleDealRiskUpdated}
      />
    </div>
  );
}
