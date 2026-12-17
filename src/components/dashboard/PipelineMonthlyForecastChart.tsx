import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CalendarRange } from 'lucide-react';
import { formatCurrency } from '../ui/Primitives';
import type { PageId } from '../../types/crm';

export interface MonthlyPipelineForecastPoint {
  monthKey: string;
  month: string;
  shortMonth: string;
  label: string;
  quarter: string;
  actualWon: number;
  weightedPipeline: number;
  unweightedPipeline: number;
  upsideRemaining: number;
  commitPipeline: number;
  projectedRevenue: number;
  monthlyTarget: number;
  cumulativeProjected: number;
  cumulativePipelineCeiling: number;
  cumulativeCommit: number;
  cumulativeWon: number;
  cumulativeTarget: number;
  openDealsCount: number;
  wonDealsCount: number;
  overdueOrUnscheduledCount: number;
  avgWinProbability: number;
}

export interface PipelineMonthlyForecastPayload {
  startMonth: string;
  endMonth: string;
  months: MonthlyPipelineForecastPoint[];
  summary: {
    totalWeightedPipeline: number;
    totalUnweightedPipeline: number;
    totalCommitPipeline: number;
    totalProjectedRevenue: number;
    totalClosedWonInHorizon: number;
    openDealsCount: number;
    overdueOrUnscheduledCount: number;
    beyondHorizonPipeline: number;
    beyondHorizonCount: number;
    avgWinProbability: number;
    monthlyQuotaPace: number;
    peakMonthLabel: string;
    peakMonthValue: number;
  };
}

interface PipelineMonthlyForecastChartProps {
  forecast?: PipelineMonthlyForecastPayload | null;
  theme: 'light' | 'dark';
  onNavigate: (page: PageId) => void;
}

type HorizonMonths = 6 | 12;
type ChartMode = 'monthly' | 'cumulative';

export function PipelineMonthlyForecastChart({
  forecast,
  theme,
  onNavigate,
}: PipelineMonthlyForecastChartProps) {
  const [horizon, setHorizon] = useState<HorizonMonths>(6);
  const [chartMode, setChartMode] = useState<ChartMode>('monthly');
  const [showUpside, setShowUpside] = useState<boolean>(true);

  const visibleMonths = useMemo(() => {
    const all = forecast?.months || [];
    return all.slice(0, horizon);
  }, [forecast, horizon]);

  const horizonMetrics = useMemo(() => {
    let weighted = 0;
    let unweighted = 0;
    let commit = 0;
    let won = 0;
    let projected = 0;
    let openDeals = 0;
    let probWeightedSum = 0;
    let overdueOrUnscheduled = 0;
    let hasTargets = false;
    let peakLabel = visibleMonths[0]?.label || '—';
    let peakValue = 0;

    for (const m of visibleMonths) {
      weighted += m.weightedPipeline;
      unweighted += m.unweightedPipeline;
      commit += m.commitPipeline;
      won += m.actualWon;
      projected += m.projectedRevenue;
      openDeals += m.openDealsCount;
      probWeightedSum += m.avgWinProbability * m.openDealsCount;
      overdueOrUnscheduled += m.overdueOrUnscheduledCount;
      if (m.monthlyTarget > 0) hasTargets = true;
      if (m.weightedPipeline > peakValue) {
        peakValue = m.weightedPipeline;
        peakLabel = m.label;
      }
    }

    return {
      weighted,
      unweighted,
      commit,
      won,
      projected,
      openDeals,
      avgProb: openDeals > 0 ? Math.round(probWeightedSum / openDeals) : 0,
      overdueOrUnscheduled,
      hasTargets,
      peakLabel,
      peakValue,
    };
  }, [visibleMonths]);

  const hasChartValues = useMemo(
    () =>
      visibleMonths.some(
        (m) =>
          m.actualWon > 0 ||
          m.weightedPipeline > 0 ||
          m.unweightedPipeline > 0 ||
          m.monthlyTarget > 0
      ),
    [visibleMonths]
  );

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const wonColor = '#10B981';
  const weightedColor = '#635BDB';
  const upsideColor = theme === 'dark' ? '#334155' : '#CBD5E1';
  const commitLineColor = theme === 'dark' ? '#38BDF8' : '#0284C7';
  const targetLineColor = theme === 'dark' ? '#FBBF24' : '#D97706';

  if (!forecast || visibleMonths.length === 0) {
    return (
      <div className="py-10 px-4 text-center space-y-3">
        <CalendarRange className="h-7 w-7 text-slate-400 mx-auto" />
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          No monthly pipeline forecast data available yet
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Create open deals with expected closing dates to project expected pipeline values month by month.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('pipeline')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-medium"
        >
          <span>Open Pipeline</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Hairline-Divided Horizon Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="pb-3 lg:pb-0 lg:pr-5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Expected Pipeline (Weighted)
          </p>
          <p className="text-lg font-display font-bold font-mono tabular-nums text-[#635BDB] dark:text-[#A5B4FC] mt-0.5">
            {formatCurrency(horizonMetrics.weighted)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {horizonMetrics.openDeals} open deals · {horizonMetrics.avgProb}% avg win prob
          </p>
        </div>

        <div className="pb-3 lg:pb-0 lg:px-5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Open Pipeline
          </p>
          <p className="text-lg font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatCurrency(horizonMetrics.unweighted)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {visibleMonths[0]?.shortMonth} – {visibleMonths[visibleMonths.length - 1]?.label}
          </p>
        </div>

        <div className="pt-3 lg:pt-0 lg:px-5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            High-Confidence Commit
          </p>
          <p className="text-lg font-display font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">
            {formatCurrency(horizonMetrics.commit)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            ≥70% win prob or Negotiation+
          </p>
        </div>

        <div className="pt-3 lg:pt-0 lg:pl-5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Peak Expected Month
          </p>
          <p className="text-lg font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {horizonMetrics.peakValue > 0 ? formatCurrency(horizonMetrics.peakValue) : '—'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {horizonMetrics.peakValue > 0 ? horizonMetrics.peakLabel : 'No weighted open deals'}
          </p>
        </div>
      </div>

      {/* Controls & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: wonColor }} />
            <span>Closed Won</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: weightedColor }} />
            <span>Weighted Expected</span>
          </span>
          {showUpside && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: upsideColor }} />
              <span>Unweighted Upside</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-0.5 w-3.5 shrink-0" style={{ backgroundColor: commitLineColor }} />
            <span>Commit Pipeline</span>
          </span>
          {horizonMetrics.hasTargets && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-0.5 w-3.5 shrink-0" style={{ backgroundColor: targetLineColor }} />
              <span>Monthly Quota</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={showUpside}
            onClick={() => setShowUpside((v) => !v)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showUpside
                ? 'border-[#635BDB]/40 bg-[#635BDB]/8 text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300'
            }`}
          >
            Full Pipeline Upside
          </button>

          <div
            role="group"
            aria-label="Forecast horizon"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700"
          >
            {([6, 12] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  horizon === h
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {h} Months
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Forecast chart mode"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700"
          >
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'cumulative', label: 'Cumulative' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setChartMode(mode.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === mode.id
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Recharts Forecasted Pipeline Visualization */}
      {!hasChartValues ? (
        <div className="h-64 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center px-4">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            No open pipeline or closed revenue scheduled for the next {horizon} months.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="mt-2.5 text-xs font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
          >
            Assign expected closing dates in Pipeline
          </button>
        </div>
      ) : (
        <div className="h-76">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={visibleMonths} margin={{ top: 12, right: 12, left: 0, bottom: 2 }}>
              <defs>
                <linearGradient id="pipelineExpectedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#635BDB" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#635BDB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatCurrency(v, true)}
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const pt = payload[0]?.payload as MonthlyPipelineForecastPoint | undefined;
                  if (!pt) return null;

                  const expectedTotal =
                    chartMode === 'cumulative' ? pt.cumulativeProjected : pt.projectedRevenue;
                  const pipelineTotal =
                    chartMode === 'cumulative'
                      ? pt.cumulativePipelineCeiling
                      : pt.actualWon + pt.unweightedPipeline;
                  const targetVal =
                    chartMode === 'cumulative' ? pt.cumulativeTarget : pt.monthlyTarget;
                  const variance = expectedTotal - targetVal;

                  return (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[250px]">
                      <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                        <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                          {pt.label} · {pt.quarter}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {chartMode === 'cumulative' ? 'Cumulative' : 'Monthly'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">Closed Won</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(
                            chartMode === 'cumulative' ? pt.cumulativeWon : pt.actualWon
                          )}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">
                          Weighted Pipeline ({pt.openDealsCount} deals · {pt.avgWinProbability}%)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                          {formatCurrency(pt.weightedPipeline)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">
                          Total Open Pipeline
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(pt.unweightedPipeline)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">
                          Commit Pipeline
                        </span>
                        <span className="font-mono tabular-nums font-medium text-sky-600 dark:text-sky-400">
                          {formatCurrency(
                            chartMode === 'cumulative' ? pt.cumulativeCommit : pt.commitPipeline
                          )}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-slate-600 dark:text-slate-300 font-medium">
                          Forecasted Revenue
                        </span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                          {formatCurrency(expectedTotal)}
                        </span>
                      </div>

                      {showUpside && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-500 dark:text-slate-400">
                            Best-Case Ceiling
                          </span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {formatCurrency(pipelineTotal)}
                          </span>
                        </div>
                      )}

                      {targetVal > 0 && (
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500 dark:text-slate-400">
                            Quota Variance
                          </span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              variance >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {variance >= 0 ? '+' : ''}
                            {formatCurrency(variance)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />

              {chartMode === 'monthly' ? (
                <>
                  <Bar
                    dataKey="actualWon"
                    name="Closed Won"
                    stackId="pipeline"
                    fill={wonColor}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="weightedPipeline"
                    name="Weighted Expected Pipeline"
                    stackId="pipeline"
                    fill={weightedColor}
                    radius={showUpside ? [0, 0, 0, 0] : [5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                  {showUpside && (
                    <Bar
                      dataKey="upsideRemaining"
                      name="Unweighted Pipeline Upside"
                      stackId="pipeline"
                      fill={upsideColor}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={36}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="commitPipeline"
                    name="Commit Pipeline"
                    stroke={commitLineColor}
                    strokeWidth={2}
                    dot={{ r: 3, fill: commitLineColor }}
                  />
                  {horizonMetrics.hasTargets && (
                    <Line
                      type="monotone"
                      dataKey="monthlyTarget"
                      name="Monthly Quota"
                      stroke={targetLineColor}
                      strokeDasharray="5 4"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                </>
              ) : (
                <>
                  {showUpside && (
                    <Line
                      type="monotone"
                      dataKey="cumulativePipelineCeiling"
                      name="Cumulative Pipeline Ceiling"
                      stroke={upsideColor}
                      strokeDasharray="4 4"
                      strokeWidth={1.75}
                      dot={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="cumulativeProjected"
                    name="Cumulative Forecasted Revenue"
                    stroke={weightedColor}
                    strokeWidth={2.5}
                    fill="url(#pipelineExpectedFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeCommit"
                    name="Cumulative Commit"
                    stroke={commitLineColor}
                    strokeWidth={1.75}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeWon"
                    name="Cumulative Closed Won"
                    stroke={wonColor}
                    strokeWidth={2}
                    dot={{ r: 3, fill: wonColor }}
                  />
                  {horizonMetrics.hasTargets && (
                    <Line
                      type="monotone"
                      dataKey="cumulativeTarget"
                      name="Cumulative Quota"
                      stroke={targetLineColor}
                      strokeDasharray="5 4"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {(horizonMetrics.overdueOrUnscheduled > 0 || forecast.summary.beyondHorizonCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
          <span>
            {horizonMetrics.overdueOrUnscheduled > 0
              ? `${horizonMetrics.overdueOrUnscheduled} open deal(s) without a future closing date are included in ${visibleMonths[0]?.label}.`
              : ''}
            {horizonMetrics.overdueOrUnscheduled > 0 && forecast.summary.beyondHorizonCount > 0
              ? ' · '
              : ''}
            {forecast.summary.beyondHorizonCount > 0
              ? `${forecast.summary.beyondHorizonCount} deal(s) (${formatCurrency(
                  forecast.summary.beyondHorizonPipeline,
                  true
                )}) close beyond the 12-month window.`
              : ''}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="text-[#635BDB] dark:text-[#A5B4FC] font-medium hover:underline whitespace-nowrap"
          >
            Review Closing Dates
          </button>
        </div>
      )}
    </div>
  );
}
