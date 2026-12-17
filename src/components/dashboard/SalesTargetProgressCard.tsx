import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Check, CheckCircle2, Flag, Pencil, Target, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import { CRM_BTN_PRIMARY, CRM_INPUT, CRM_SELECT } from '../ui/CrmDesignSystem';
import { Avatar, formatCurrency } from '../ui/Primitives';
import type { PageId } from '../../types/crm';

export interface SalesGoalMilestone {
  pct: number;
  label: string;
  thresholdAmount: number;
  reached: boolean;
  projectedReached: boolean;
  reachedMonthKey: string | null;
  reachedMonthLabel: string | null;
  projectedMonthKey: string | null;
  projectedMonthLabel: string | null;
}

export interface SalesGoalMonthlyPoint {
  monthKey: string;
  month: string;
  shortMonth: string;
  label: string;
  quarter: string;
  monthlyTarget: number;
  actualWon: number;
  weightedPipeline: number;
  unweightedPipeline: number;
  projectedTotal: number;
  cumulativeWon: number;
  cumulativeProjected: number;
  cumulativeTarget: number;
  wonDealsCount: number;
  openDealsCount: number;
  monthlyAttainmentPct: number;
  monthlyProjectedPct: number;
  cumulativeAttainmentPct: number;
  cumulativeProjectedPct: number;
  monthlyQuotaMet: boolean;
  crossedMilestones: number[];
  projectedMilestones: number[];
  isCurrentMonth: boolean;
  isFutureMonth: boolean;
}

export interface SalesGoalProgressItem {
  id: string;
  title: string;
  scope: 'Company' | 'Team' | 'Individual';
  period: 'Monthly' | 'Quarterly' | 'Yearly';
  periodLabel: string;
  startDate: string;
  endDate: string;
  ownerId: string;
  ownerName: string;
  targetAmount: number;
  achievedAmount: number;
  openPipelineAmount: number;
  weightedPipelineAmount: number;
  projectedTotal: number;
  remainingAmount: number;
  attainmentPct: number;
  projectedPct: number;
  expectedPacePct: number;
  paceDeltaPct: number;
  daysRemaining: number;
  wonDealsCount: number;
  openDealsCount: number;
  status: 'Achieved' | 'On Track' | 'Need Attention' | 'At Risk' | 'No Target';
  milestones?: SalesGoalMilestone[];
  monthlyBreakdown?: SalesGoalMonthlyPoint[];
}

export interface TeamMemberTargetProgress {
  id: string;
  name: string;
  designation: string;
  avatarColor?: string;
  targetAmount: number;
  achievedAmount: number;
  weightedPipeline: number;
  openPipeline: number;
  wonDeals: number;
  openDeals: number;
  attainmentPct: number;
  projectedPct: number;
  gapAmount: number;
  status: 'Achieved' | 'On Track' | 'Need Attention' | 'At Risk' | 'No Target';
}

export interface TeamTargetProgressPayload {
  goals: SalesGoalProgressItem[];
  members: TeamMemberTargetProgress[];
  summary: {
    primaryGoalId: string | null;
    totalTargetAmount: number;
    totalAchievedAmount: number;
    totalWeightedPipeline: number;
    attainmentPct: number;
    projectedPct: number;
    expectedPacePct: number;
    onTrackMembersCount: number;
    quotaHoldersCount: number;
    totalMembersCount: number;
  };
}

interface SalesTargetProgressCardProps {
  progress?: TeamTargetProgressPayload | null;
  canManageTargets: boolean;
  theme?: 'light' | 'dark';
  onNavigate: (page: PageId) => void;
  onTargetUpdated: () => Promise<void> | void;
}

type ViewMode = 'overview' | 'monthly';
type MonthlyChartMode = 'monthly' | 'cumulative';
type MemberFilter = 'all' | 'on_track' | 'needs_push';
type MemberSort = 'attainment' | 'revenue' | 'gap';

const STATUS_TEXT_CLASS: Record<string, string> = {
  Achieved: 'text-emerald-700 dark:text-emerald-400',
  'On Track': 'text-[#635BDB] dark:text-[#A5B4FC]',
  'Need Attention': 'text-amber-700 dark:text-amber-400',
  'At Risk': 'text-rose-700 dark:text-rose-400',
  'No Target': 'text-slate-500 dark:text-slate-400',
};

const MILESTONE_THRESHOLDS = [25, 50, 75, 100];

export function SalesTargetProgressCard({
  progress,
  canManageTargets,
  theme,
  onNavigate,
  onTargetUpdated,
}: SalesTargetProgressCardProps) {
  const goals = progress?.goals || [];
  const members = progress?.members || [];
  const summary = progress?.summary;

  const [selectedGoalId, setSelectedGoalId] = useState<string>(summary?.primaryGoalId || '');
  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [monthlyChartMode, setMonthlyChartMode] = useState<MonthlyChartMode>('monthly');
  const [includeWeighted, setIncludeWeighted] = useState<boolean>(false);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');
  const [memberSort, setMemberSort] = useState<MemberSort>('attainment');
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);

  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState<string>('');
  const [savingGoal, setSavingGoal] = useState<boolean>(false);

  const isDark =
    theme === 'dark' ||
    (theme === undefined &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));

  useEffect(() => {
    if (goals.length === 0) {
      setSelectedGoalId('');
      return;
    }
    if (!goals.some((g) => g.id === selectedGoalId)) {
      setSelectedGoalId(summary?.primaryGoalId || goals[0].id);
    }
  }, [goals, selectedGoalId, summary?.primaryGoalId]);

  const activeGoal = useMemo(
    () => goals.find((g) => g.id === selectedGoalId) || goals[0] || null,
    [goals, selectedGoalId]
  );

  useEffect(() => {
    setSelectedMonthKey(null);
  }, [activeGoal?.id]);

  const filteredMembers = useMemo(() => {
    const filtered = members.filter((m) => {
      if (memberFilter === 'on_track') {
        return m.status === 'Achieved' || m.status === 'On Track';
      }
      if (memberFilter === 'needs_push') {
        return m.status === 'Need Attention' || m.status === 'At Risk';
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (memberSort === 'revenue') {
        return b.achievedAmount - a.achievedAmount;
      }
      if (memberSort === 'gap') {
        return b.gapAmount - a.gapAmount;
      }
      const aPct = includeWeighted ? a.projectedPct : a.attainmentPct;
      const bPct = includeWeighted ? b.projectedPct : b.attainmentPct;
      if (bPct !== aPct) return bPct - aPct;
      return b.achievedAmount - a.achievedAmount;
    });
  }, [members, memberFilter, memberSort, includeWeighted]);

  const beginEditGoal = (goal: SalesGoalProgressItem) => {
    setEditingGoalId(goal.id);
    setDraftAmount(String(goal.targetAmount));
  };

  const handleSaveGoalAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoalId) return;
    const numeric = Number(draftAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error('Please enter a valid positive target amount.');
      return;
    }

    setSavingGoal(true);
    try {
      await apiFetch(`/targets/${editingGoalId}`, {
        method: 'PATCH',
        body: JSON.stringify({ target_amount: numeric }),
      });
      toast.success('Sales target updated.');
      setEditingGoalId(null);
      await onTargetUpdated();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update sales target.');
    } finally {
      setSavingGoal(false);
    }
  };

  if (!activeGoal && members.length === 0) {
    return (
      <div className="py-8 text-center space-y-3">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          No sales targets configured for this scope yet.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Configure company, team, or individual quotas to track live revenue attainment and pace.
        </p>
        {canManageTargets && (
          <button
            type="button"
            onClick={() => onNavigate('targets')}
            className={CRM_BTN_PRIMARY}
          >
            <Target className="h-3.5 w-3.5" />
            <span>Configure Sales Targets</span>
          </button>
        )}
      </div>
    );
  }

  const targetAmt = activeGoal ? activeGoal.targetAmount : summary?.totalTargetAmount || 0;
  const achievedAmt = activeGoal ? activeGoal.achievedAmount : summary?.totalAchievedAmount || 0;
  const weightedAmt = activeGoal ? activeGoal.weightedPipelineAmount : summary?.totalWeightedPipeline || 0;
  const openPipeAmt = activeGoal ? activeGoal.openPipelineAmount : 0;
  const realizedPct = activeGoal ? activeGoal.attainmentPct : summary?.attainmentPct || 0;
  const projectedPct = activeGoal ? activeGoal.projectedPct : summary?.projectedPct || 0;
  const expectedPacePct = activeGoal ? activeGoal.expectedPacePct : summary?.expectedPacePct || 0;
  const displayValue = includeWeighted ? achievedAmt + weightedAmt : achievedAmt;
  const displayPct = includeWeighted ? projectedPct : realizedPct;
  const remainingAmt = Math.max(0, targetAmt - displayValue);
  const surplusAmt = Math.max(0, displayValue - targetAmt);
  const paceDelta = Number((displayPct - expectedPacePct).toFixed(1));

  const realizedBarWidth = Math.min(100, Math.max(0, realizedPct));
  const weightedExtraWidth = includeWeighted
    ? Math.min(100 - realizedBarWidth, Math.max(0, projectedPct - realizedBarWidth))
    : 0;

  const monthlyBreakdown = activeGoal?.monthlyBreakdown || [];
  const milestones: SalesGoalMilestone[] = useMemo(() => {
    if (activeGoal?.milestones && activeGoal.milestones.length > 0) {
      return activeGoal.milestones;
    }
    return MILESTONE_THRESHOLDS.map((pct) => ({
      pct,
      label: `${pct}% Milestone`,
      thresholdAmount: Math.round((targetAmt * pct) / 100),
      reached: realizedPct >= pct && targetAmt > 0,
      projectedReached: projectedPct >= pct && targetAmt > 0,
      reachedMonthKey: null,
      reachedMonthLabel: null,
      projectedMonthKey: null,
      projectedMonthLabel: null,
    }));
  }, [activeGoal?.milestones, targetAmt, realizedPct, projectedPct]);

  const activeMonthPoint = useMemo(
    () =>
      monthlyBreakdown.find((m) => m.monthKey === selectedMonthKey) ||
      monthlyBreakdown.find((m) => m.isCurrentMonth) ||
      monthlyBreakdown[0] ||
      null,
    [monthlyBreakdown, selectedMonthKey]
  );

  const monthsMeetingQuota = useMemo(
    () => monthlyBreakdown.filter((m) => m.monthlyQuotaMet).length,
    [monthlyBreakdown]
  );

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const quotaLineColor = isDark ? '#FBBF24' : '#D97706';

  return (
    <div className="space-y-4">
      {/* Interactive Top Control Bar: Goal Switcher + View Mode + Realized/Pipeline Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {goals.length > 0 && goals.length <= 4 ? (
            <div
              role="group"
              aria-label="Active sales goal selector"
              className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700"
            >
              {goals.map((g) => {
                const isSelected = activeGoal?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGoalId(g.id);
                      setEditingGoalId(null);
                    }}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                      isSelected
                        ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <span>{g.scope}</span>
                    <span className="mx-1 text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span>{g.periodLabel}</span>
                  </button>
                );
              })}
            </div>
          ) : goals.length > 4 ? (
            <select
              value={activeGoal?.id || ''}
              onChange={(e) => {
                setSelectedGoalId(e.target.value);
                setEditingGoalId(null);
              }}
              aria-label="Select sales goal"
              className={CRM_SELECT}
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.scope} · {g.periodLabel})
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {monthlyBreakdown.length > 0 && (
            <div
              role="group"
              aria-label="Target widget view mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700"
            >
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                  viewMode === 'overview'
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Team Overview
              </button>
              <button
                type="button"
                onClick={() => setViewMode('monthly')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                  viewMode === 'monthly'
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Monthly Breakdown
              </button>
            </div>
          )}

          <div
            role="group"
            aria-label="Attainment calculation mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setIncludeWeighted(false)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                !includeWeighted
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Closed Won
            </button>
            <button
              type="button"
              onClick={() => setIncludeWeighted(true)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                includeWeighted
                  ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              + Weighted Pipeline
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'monthly' && activeGoal ? (
        <div className="space-y-5">
          {/* Goal Header + Milestone Progress Strip */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                  {activeGoal.title}
                </h3>
                <span className="text-[11px] text-slate-400" aria-hidden="true">·</span>
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {displayPct}% of {formatCurrency(targetAmt, true)}
                </span>
                <span className="text-[11px] text-slate-400" aria-hidden="true">·</span>
                <span className={`text-xs font-semibold ${STATUS_TEXT_CLASS[activeGoal.status] || ''}`}>
                  {activeGoal.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {monthsMeetingQuota} of {monthlyBreakdown.length} months met monthly quota benchmark ({formatCurrency(Math.round(targetAmt / Math.max(1, monthlyBreakdown.length)), true)}/mo)
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                role="group"
                aria-label="Monthly chart perspective"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700"
              >
                <button
                  type="button"
                  onClick={() => setMonthlyChartMode('monthly')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                    monthlyChartMode === 'monthly'
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Monthly Pace
                </button>
                <button
                  type="button"
                  onClick={() => setMonthlyChartMode('cumulative')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                    monthlyChartMode === 'cumulative'
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Cumulative Curve
                </button>
              </div>
            </div>
          </div>

          {/* 4-Column Hairline Milestone Achievement Markers */}
          <div
            aria-label="Goal milestone achievement markers"
            className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 py-3"
          >
            {milestones.map((m, idx) => {
              const isProjected = includeWeighted && !m.reached && m.projectedReached;
              const gapToMilestone = Math.max(0, m.thresholdAmount - displayValue);
              return (
                <div
                  key={m.pct}
                  className={`${idx === 0 ? 'pr-3' : idx === 3 ? 'pl-0 md:pl-4 pt-2 md:pt-0' : 'md:px-4 pt-2 md:pt-0 pr-3'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {m.reached ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      ) : isProjected ? (
                        <Flag className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                      ) : (
                        <span
                          className="h-2.5 w-2.5 rounded-full border-2 border-slate-300 dark:border-slate-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-mono tabular-nums">{m.pct}% Milestone</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatCurrency(m.thresholdAmount, true)}
                    </span>
                  </div>
                  <div className="mt-1 pl-5 text-[11px] font-mono tabular-nums">
                    {m.reached ? (
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        Achieved{m.reachedMonthLabel ? ` · ${m.reachedMonthLabel}` : ''}
                      </span>
                    ) : isProjected ? (
                      <span className="font-medium text-sky-600 dark:text-sky-400">
                        Projected{m.projectedMonthLabel ? ` · ${m.projectedMonthLabel}` : ''}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">
                        {formatCurrency(gapToMilestone, true)} to reach
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Monthly Recharts Trajectory + Selected Month Breakdown Table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7 space-y-2.5">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={monthlyBreakdown}
                    margin={{ top: 14, right: 16, left: 0, bottom: 2 }}
                    onClick={(state: any) => {
                      const clickedKey = state?.activePayload?.[0]?.payload?.monthKey;
                      if (clickedKey) {
                        setSelectedMonthKey((prev) => (prev === clickedKey ? null : clickedKey));
                      }
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey={monthlyBreakdown.length > 8 ? 'shortMonth' : 'month'}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => formatCurrency(Number(v || 0), true)}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(99,91,219,0.05)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0]?.payload as SalesGoalMonthlyPoint | undefined;
                        if (!row) return null;
                        const rowMilestones = includeWeighted
                          ? Array.from(new Set([...row.crossedMilestones, ...row.projectedMilestones])).sort(
                              (a, b) => a - b
                            )
                          : row.crossedMilestones;

                        return (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[210px]">
                            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-1">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {row.label} ({row.quarter})
                              </span>
                              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                                {includeWeighted ? row.cumulativeProjectedPct : row.cumulativeAttainmentPct}% goal
                              </span>
                            </div>
                            <div className="space-y-1 font-mono tabular-nums">
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500 dark:text-slate-400">Closed Won</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  {formatCurrency(row.actualWon)}
                                </span>
                              </div>
                              {includeWeighted && (
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-500 dark:text-slate-400">Weighted Pipe</span>
                                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                                    +{formatCurrency(row.weightedPipeline)}
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500 dark:text-slate-400">Monthly Quota</span>
                                <span className="text-amber-600 dark:text-amber-400">
                                  {formatCurrency(row.monthlyTarget)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400">Cumulative</span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {formatCurrency(includeWeighted ? row.cumulativeProjected : row.cumulativeWon)}
                                </span>
                              </div>
                            </div>
                            {(row.monthlyQuotaMet || rowMilestones.length > 0) && (
                              <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                                {row.monthlyQuotaMet && <div>✓ Monthly Quota Benchmark Met</div>}
                                {rowMilestones.length > 0 && (
                                  <div>◆ Reached {rowMilestones.map((p) => `${p}%`).join(', ')} Goal Milestone</div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />

                    {monthlyChartMode === 'monthly' ? (
                      <>
                        <Bar dataKey="actualWon" stackId="rev" name="Closed Won" radius={[3, 3, 0, 0]} maxBarSize={32}>
                          {monthlyBreakdown.map((entry) => {
                            const hasWonMilestone = entry.crossedMilestones.length > 0;
                            const fill = entry.monthlyQuotaMet
                              ? '#10B981'
                              : hasWonMilestone
                                ? '#4F46E5'
                                : '#635BDB';
                            return (
                              <Cell
                                key={entry.monthKey}
                                fill={fill}
                                fillOpacity={selectedMonthKey && selectedMonthKey !== entry.monthKey ? 0.45 : 1}
                              />
                            );
                          })}
                        </Bar>
                        {includeWeighted && (
                          <Bar
                            dataKey="weightedPipeline"
                            stackId="rev"
                            name="Weighted Pipeline"
                            fill="#38BDF8"
                            radius={[3, 3, 0, 0]}
                            maxBarSize={32}
                          />
                        )}
                        <Line
                          type="monotone"
                          dataKey="monthlyTarget"
                          name="Monthly Quota"
                          stroke={quotaLineColor}
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          dot={(dotProps: any) => {
                            const row = dotProps?.payload as SalesGoalMonthlyPoint | undefined;
                            if (!row) return <g key={dotProps.index} />;
                            const hitMilestone =
                              row.crossedMilestones.length > 0 ||
                              (includeWeighted && row.projectedMilestones.length > 0);
                            if (!hitMilestone) return <g key={dotProps.index} />;
                            return (
                              <circle
                                key={dotProps.index}
                                cx={dotProps.cx}
                                cy={dotProps.cy}
                                r={4.5}
                                fill={row.crossedMilestones.length > 0 ? '#10B981' : '#38BDF8'}
                                stroke={isDark ? '#111827' : '#FFFFFF'}
                                strokeWidth={1.5}
                              />
                            );
                          }}
                        />
                      </>
                    ) : (
                      <>
                        {MILESTONE_THRESHOLDS.map((pct) => {
                          const yVal = Math.round((targetAmt * pct) / 100);
                          if (yVal <= 0) return null;
                          return (
                            <ReferenceLine
                              key={pct}
                              y={yVal}
                              stroke={pct === 100 ? '#10B981' : axisColor}
                              strokeOpacity={pct === 100 ? 0.65 : 0.28}
                              strokeDasharray="3 3"
                              label={{
                                value: `${pct}%`,
                                position: 'insideTopRight',
                                fill: pct === 100 ? '#10B981' : axisColor,
                                fontSize: 10,
                              }}
                            />
                          );
                        })}
                        <Bar
                          dataKey="cumulativeWon"
                          name="Cumulative Won"
                          fill="#635BDB"
                          radius={[3, 3, 0, 0]}
                          maxBarSize={28}
                        />
                        {includeWeighted && (
                          <Line
                            type="monotone"
                            dataKey="cumulativeProjected"
                            name="Projected Cumulative"
                            stroke="#38BDF8"
                            strokeWidth={2}
                            dot={{ r: 2.5, fill: '#38BDF8' }}
                          />
                        )}
                        <Line
                          type="monotone"
                          dataKey="cumulativeTarget"
                          name="Cumulative Pace Target"
                          stroke={quotaLineColor}
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </>
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-[#635BDB]" aria-hidden="true" />
                    <span>Closed Won</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-emerald-500" aria-hidden="true" />
                    <span>Monthly Quota Met / Milestone</span>
                  </span>
                  {includeWeighted && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-xs bg-sky-400" aria-hidden="true" />
                      <span>Weighted Pipeline</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 border-t-2 border-dashed border-amber-500" aria-hidden="true" />
                    <span>Quota Pace</span>
                  </span>
                </div>
                {activeMonthPoint && (
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {activeMonthPoint.month}: {activeMonthPoint.wonDealsCount} won · {activeMonthPoint.openDealsCount} open
                  </span>
                )}
              </div>
            </div>

            {/* Interactive Monthly Breakdown Table */}
            <div className="xl:col-span-5 xl:border-l xl:border-slate-200 xl:dark:border-slate-800 xl:pl-6">
              <div className="overflow-x-auto max-h-64 overflow-y-auto border-t border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2 pr-2 font-medium">Month</th>
                      <th className="py-2 px-2 text-right font-medium">Quota</th>
                      <th className="py-2 px-2 text-right font-medium">
                        {includeWeighted ? 'Projected' : 'Won'}
                      </th>
                      <th className="py-2 px-2 text-right font-medium">Cum. %</th>
                      <th className="py-2 pl-2 text-right font-medium">Milestones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {monthlyBreakdown.map((m) => {
                      const isSelected = selectedMonthKey === m.monthKey;
                      const monthVal = includeWeighted ? m.projectedTotal : m.actualWon;
                      const cumPct = includeWeighted ? m.cumulativeProjectedPct : m.cumulativeAttainmentPct;
                      const wonHits = m.crossedMilestones;
                      const projHits = includeWeighted
                        ? m.projectedMilestones.filter((p) => !wonHits.includes(p))
                        : [];

                      return (
                        <tr
                          key={m.monthKey}
                          onClick={() =>
                            setSelectedMonthKey((prev) => (prev === m.monthKey ? null : m.monthKey))
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#635BDB]/8 dark:bg-[#635BDB]/15'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="py-2 pr-2 whitespace-nowrap">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {m.month}
                            </span>
                            {m.isCurrentMonth && (
                              <span className="ml-1.5 text-[10px] font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                                Now
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatCurrency(m.monthlyTarget, true)}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              m.monthlyQuotaMet
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : monthVal > 0
                                  ? 'text-slate-900 dark:text-slate-100'
                                  : 'text-slate-400 dark:text-slate-600'
                            }`}
                          >
                            {formatCurrency(monthVal, true)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {cumPct}%
                          </td>
                          <td className="py-2 pl-2 text-right whitespace-nowrap text-[11px] font-mono tabular-nums">
                            {wonHits.length > 0 ? (
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                                <Award className="h-3 w-3" />
                                {wonHits.map((p) => `${p}%`).join(' · ')}
                              </span>
                            ) : projHits.length > 0 ? (
                              <span className="font-medium text-sky-600 dark:text-sky-400">
                                Proj. {projHits.map((p) => `${p}%`).join(' · ')}
                              </span>
                            ) : m.monthlyQuotaMet ? (
                              <span className="text-emerald-600 dark:text-emerald-400">✓ Quota</span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Team Overview Split: Left = Active Goal Attainment Bar & Milestone Markers; Right = Team Member Quota Breakdown */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Goal Progress Overview */}
          <div className="xl:col-span-5 space-y-4">
            {activeGoal && (
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {activeGoal.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>{activeGoal.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeGoal.period}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{activeGoal.daysRemaining}d left</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${STATUS_TEXT_CLASS[activeGoal.status] || ''}`}>
                        {activeGoal.status}
                      </span>
                    </div>
                  </div>

                  {canManageTargets && editingGoalId !== activeGoal.id && (
                    <button
                      type="button"
                      onClick={() => beginEditGoal(activeGoal)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] hover:border-[#635BDB]/50 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB]"
                      title="Adjust quota target amount"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Adjust</span>
                    </button>
                  )}
                </div>

                {editingGoalId === activeGoal.id && (
                  <form
                    onSubmit={handleSaveGoalAmount}
                    className="pt-2 flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="number"
                      min={1}
                      step="1000"
                      value={draftAmount}
                      onChange={(e) => setDraftAmount(e.target.value)}
                      aria-label="Target quota amount"
                      className={`${CRM_INPUT} max-w-[180px] h-8 text-xs font-mono tabular-nums`}
                    />
                    <button
                      type="submit"
                      disabled={savingGoal}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savingGoal ? 'Saving...' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGoalId(null)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Hero Attainment Readout */}
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <div className="text-3xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {displayPct}%
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                  {formatCurrency(displayValue)} of {formatCurrency(targetAmt)} quota
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`text-xs font-semibold font-mono tabular-nums ${
                    paceDelta >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {paceDelta >= 0 ? `+${paceDelta}% ahead` : `${paceDelta}% vs pace`}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Period pace: {expectedPacePct}%
                </div>
              </div>
            </div>

            {/* Progress Bar with Time Pace Benchmark & 25/50/75/100% Milestone Ticks */}
            <div className="space-y-1.5">
              <div
                className="relative h-3.5 w-full rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden flex"
                role="progressbar"
                aria-valuenow={Math.min(100, Math.round(displayPct))}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Sales target attainment"
              >
                <div
                  className={`h-full transition-all duration-500 ${
                    realizedPct >= 100
                      ? 'bg-emerald-500'
                      : paceDelta >= 0
                        ? 'bg-[#635BDB]'
                        : 'bg-amber-500'
                  }`}
                  style={{ width: `${realizedBarWidth}%` }}
                  title={`Closed Won: ${formatCurrency(achievedAmt)} (${realizedPct}%)`}
                />
                {weightedExtraWidth > 0 && (
                  <div
                    className="h-full bg-sky-400/80 dark:bg-sky-400/65 transition-all duration-500"
                    style={{ width: `${weightedExtraWidth}%` }}
                    title={`Weighted Pipeline: +${formatCurrency(weightedAmt)}`}
                  />
                )}
                {[25, 50, 75].map((tickPct) => (
                  <div
                    key={tickPct}
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-px bg-white/60 dark:bg-slate-900/50"
                    style={{ left: `${tickPct}%` }}
                  />
                ))}
                {expectedPacePct > 0 && expectedPacePct < 100 && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-900/75 dark:bg-white/85"
                    style={{ left: `${expectedPacePct}%` }}
                    title={`Expected time pace (${expectedPacePct}%)`}
                  />
                )}
              </div>

              {/* Milestone Achievement Markers Strip */}
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums pt-0.5">
                {milestones.map((m) => {
                  const isProjected = includeWeighted && !m.reached && m.projectedReached;
                  return (
                    <span
                      key={m.pct}
                      title={`${m.label} (${formatCurrency(m.thresholdAmount)})`}
                      className={`inline-flex items-center gap-1 ${
                        m.reached
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : isProjected
                            ? 'text-sky-600 dark:text-sky-400 font-medium'
                            : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {m.reached && <Check className="h-3 w-3" />}
                      <span>{m.pct}%</span>
                      {m.reachedMonthLabel && (
                        <span className="hidden sm:inline text-[10px] opacity-80">
                          ({m.reachedMonthLabel})
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-[#635BDB]" aria-hidden="true" />
                    <span>Won ({formatCurrency(achievedAmt, true)})</span>
                  </span>
                  {includeWeighted && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-xs bg-sky-400" aria-hidden="true" />
                      <span>Weighted (+{formatCurrency(weightedAmt, true)})</span>
                    </span>
                  )}
                </div>
                <span className="font-mono tabular-nums">
                  {surplusAmt > 0
                    ? `+${formatCurrency(surplusAmt)} above goal`
                    : `${formatCurrency(remainingAmt)} remaining`}
                </span>
              </div>
            </div>

            {/* 3-Column Hairline Metrics Breakdown */}
            <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="pr-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Closed Won</div>
                <div className="text-sm font-display font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {formatCurrency(achievedAmt, true)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {activeGoal?.wonDealsCount ?? 0} deals
                </div>
              </div>
              <div className="px-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Weighted Pipe</div>
                <div className="text-sm font-display font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">
                  {formatCurrency(weightedAmt, true)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {activeGoal?.openDealsCount ?? 0} open ({formatCurrency(openPipeAmt, true)})
                </div>
              </div>
              <div className="pl-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Reps On Pace</div>
                <div className="text-sm font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {summary?.onTrackMembersCount ?? 0}
                  <span className="text-xs font-normal text-slate-400">
                    /{summary?.quotaHoldersCount || summary?.totalMembersCount || 0}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {summary?.quotaHoldersCount ? 'with quotas' : 'contributors'}
                </div>
              </div>
            </div>
          </div>

          {/* Team Member Quota Breakdown */}
          <div className="xl:col-span-7 xl:border-l xl:border-slate-200 xl:dark:border-slate-800 xl:pl-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
                {(
                  [
                    { id: 'all', label: `All (${members.length})` },
                    { id: 'on_track', label: 'On Pace' },
                    { id: 'needs_push', label: 'Needs Push' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMemberFilter(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                      memberFilter === tab.id
                        ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="target-member-sort" className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sort:
                </label>
                <select
                  id="target-member-sort"
                  value={memberSort}
                  onChange={(e) => setMemberSort(e.target.value as MemberSort)}
                  className={`${CRM_SELECT} h-7 text-[11px] py-0 px-2`}
                >
                  <option value="attainment">Attainment %</option>
                  <option value="revenue">Revenue Won</option>
                  <option value="gap">Largest Gap</option>
                </select>
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                No sales team members match the selected filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 max-h-64 overflow-y-auto pr-1">
                {filteredMembers.map((member) => {
                  const isExpanded = expandedMemberId === member.id;
                  const memberPct = includeWeighted ? member.projectedPct : member.attainmentPct;
                  const memberVal = includeWeighted
                    ? member.achievedAmount + member.weightedPipeline
                    : member.achievedAmount;
                  const barBase = Math.min(100, Math.max(0, member.attainmentPct));
                  const barExtra = includeWeighted
                    ? Math.min(100 - barBase, Math.max(0, member.projectedPct - barBase))
                    : 0;

                  return (
                    <div key={member.id} className="py-2.5">
                      <button
                        type="button"
                        onClick={() => setExpandedMemberId(isExpanded ? null : member.id)}
                        className="w-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] rounded-md"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={member.name} color={member.avatarColor} size="xs" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC] transition-colors">
                                {member.name}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {member.designation}
                                {member.targetAmount > 0 && (
                                  <>
                                    <span className="mx-1" aria-hidden="true">·</span>
                                    <span className={STATUS_TEXT_CLASS[member.status] || ''}>
                                      {member.status}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {member.targetAmount > 0 ? `${memberPct}%` : formatCurrency(memberVal, true)}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {member.targetAmount > 0
                                ? `${formatCurrency(memberVal, true)} / ${formatCurrency(member.targetAmount, true)}`
                                : `${member.wonDeals} won`}
                            </div>
                          </div>
                        </div>

                        {member.targetAmount > 0 && (
                          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                            <div
                              className={`h-full transition-all duration-300 ${
                                member.attainmentPct >= 100
                                  ? 'bg-emerald-500'
                                  : member.status === 'On Track'
                                    ? 'bg-[#635BDB]'
                                    : member.status === 'Need Attention'
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                              }`}
                              style={{ width: `${barBase}%` }}
                            />
                            {barExtra > 0 && (
                              <div
                                className="h-full bg-sky-400/75"
                                style={{ width: `${barExtra}%` }}
                              />
                            )}
                          </div>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 pl-8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          <span>
                            {member.wonDeals} won ({formatCurrency(member.achievedAmount, true)}) ·{' '}
                            {member.openDeals} open ({formatCurrency(member.weightedPipeline, true)} weighted)
                          </span>
                          {member.targetAmount > 0 && (
                            <span>
                              {member.gapAmount > 0
                                ? `Gap: ${formatCurrency(member.gapAmount, true)}`
                                : 'Quota met'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
