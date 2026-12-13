import React, { useEffect, useState } from 'react';
import { Calendar, DollarSign, GripVertical, Plus, RefreshCw } from 'lucide-react';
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
import { useAuth } from '../context/AuthContext';
import type { Deal, DealStage } from '../types/crm';

const PIPELINE_COLUMNS: Array<{ stage: DealStage; accent: string }> = [
  { stage: 'Qualification', accent: 'bg-sky-500' },
  { stage: 'Needs Analysis', accent: 'bg-[#635BDB]' },
  { stage: 'Proposal', accent: 'bg-violet-500' },
  { stage: 'Negotiation', accent: 'bg-amber-500' },
  { stage: 'Contract Sent', accent: 'bg-cyan-500' },
  { stage: 'Closed Won', accent: 'bg-emerald-500' },
  { stage: 'Closed Lost', accent: 'bg-rose-500' },
];

function KanbanDealCard({
  deal,
  canMove,
  onQuickStage,
}: {
  deal: Deal;
  canMove: boolean;
  onQuickStage: (id: string, stage: DealStage) => void;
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

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-0.5 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
          <DollarSign className="h-3 w-3 text-slate-400" />
          {formatCurrency(deal.deal_value).replace('$', '')}
        </span>
        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <Calendar className="h-3 w-3" />
          {formatShortDate(deal.expected_closing_date)}
        </span>
      </div>

      {/* Subtle probability progress line */}
      <div className="mt-2.5 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#635BDB]"
          style={{ width: `${Math.max(5, Math.min(100, Number(deal.probability || 0)))}%` }}
        />
      </div>

      <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Avatar name={deal.owner_name || 'U'} color={deal.owner_color} size="xs" />
          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
            {deal.owner_name?.split(' ')[0]}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono tabular-nums text-slate-400">{deal.probability}%</span>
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
}: {
  column: (typeof PIPELINE_COLUMNS)[number];
  deals: Deal[];
  canMove: boolean;
  onQuickStage: (id: string, stage: DealStage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.stage });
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
            />
          ))
        )}
      </div>
    </div>
  );
}

export function PipelinePage({ onQuickAddDeal }: { onQuickAddDeal: () => void }) {
  const { hasPermission } = useAuth();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);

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
    const nextStage = String(over.id) as DealStage;
    moveDealToStage(dealId, nextStage);
  };

  const openDeals = deals.filter(
    (d) => d.pipeline_stage !== 'Closed Won' && d.pipeline_stage !== 'Closed Lost'
  );
  const wonDeals = deals.filter((d) => d.pipeline_stage === 'Closed Won');
  const openPipelineVal = openDeals.reduce((acc, d) => acc + Number(d.deal_value || 0), 0);
  const weightedForecast = openDeals.reduce(
    (acc, d) => acc + (Number(d.deal_value || 0) * Number(d.probability || 0)) / 100,
    0
  );
  const wonVal = wonDeals.reduce((acc, d) => acc + Number(d.deal_value || 0), 0);

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Sales Pipeline"
        count={deals.length}
        countLabel={deals.length === 1 ? 'deal' : 'deals'}
        subtitle="Drag opportunities across stages to update forecasts, probability, and audit history in real time."
        actions={
          <>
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
            label: 'Closed Won',
            value: formatCurrency(wonVal),
            subtext: `${wonDeals.length} deals won`,
            tone: 'emerald',
          },
        ]}
      />

      {loading && deals.length === 0 ? (
        <SkeletonRows rows={6} />
      ) : (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="flex items-start gap-3.5 overflow-x-auto pb-4">
            {PIPELINE_COLUMNS.map((col) => (
              <KanbanColumn
                key={col.stage}
                column={col}
                deals={deals.filter((d) => d.pipeline_stage === col.stage)}
                canMove={hasPermission('deals:stage')}
                onQuickStage={moveDealToStage}
              />
            ))}
          </div>
        </DndContext>
      )}
    </div>
  );
}
