import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { History, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../ui/Primitives';
import type { RevenueForecastPayload } from '../dashboard/RevenueForecastWidget';

type ForecastScenario = 'conservative' | 'base' | 'optimistic';
type ForecastChartMode = 'monthly' | 'cumulative';

interface MonthlySeriesPoint {
  month: string;
  revenue: number;
  pipeline: number;
  dealsClosed?: number;
}

interface AnalyticsKpisSlice {
  totalRevenue?: number;
  openPipelineValue?: number;
  winRate?: number;
  avgDealValue?: number;
  targetAmount?: number;
}

interface PredictiveRevenueForecastChartProps {
  forecast?: RevenueForecastPayload | null;
  monthlySeries?: MonthlySeriesPoint[];
  kpis?: AnalyticsKpisSlice;
  theme: 'light' | 'dark';
  chartCaptureRef?: React.RefObject<HTMLDivElement | null>;
}

interface PredictivePoint {
  label: string;
  quarter: string;
  actualWon: number;
  weightedForecast: number;
  conservativeForecast: number;
  optimisticForecast: number;
  selectedForecast: number;
  previousYearWon: number;
  milestoneTarget: number;
  cumulativeActual: number;
  cumulativeSelected: number;
  cumulativeConservative: number;
  cumulativeOptimistic: number;
  cumulativeTarget: number;
  cumulativePreviousYear: number;
  avgWinProbability: number;
  openDealsCount: number;
}

function computeLinearSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return Math.round((n * sumXY - sumX * sumY) / denom);
}

export function PredictiveRevenueForecastChart({
  forecast,
  monthlySeries = [],
  kpis,
  theme,
  chartCaptureRef,
}: PredictiveRevenueForecastChartProps) {
  const [scenario, setScenario] = useState<ForecastScenario>('base');
  const [chartMode, setChartMode] = useState<ForecastChartMode>('monthly');
  const [showPreviousYear, setShowPreviousYear] = useState(true);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const prevYear =
    forecast?.previousFiscalYear ??
    (forecast?.fiscalYear ? forecast.fiscalYear - 1 : new Date().getFullYear() - 1);

  const historicalRevenues = useMemo(
    () => monthlySeries.map((m) => Math.max(0, Number(m.revenue || 0))),
    [monthlySeries]
  );

  const trendSlope = useMemo(
    () => computeLinearSlope(historicalRevenues),
    [historicalRevenues]
  );

  const avgHistoricalMonthly = useMemo(() => {
    if (historicalRevenues.length === 0) return 0;
    const total = historicalRevenues.reduce((s, v) => s + v, 0);
    return Math.round(total / historicalRevenues.length);
  }, [historicalRevenues]);

  const points: PredictivePoint[] = useMemo(() => {
    const milestones = forecast?.monthlyMilestones || [];
    const sourceRows =
      milestones.length > 0
        ? milestones.map((m) => ({
            label: m.month,
            quarter: m.quarter,
            actualWon: Math.max(0, Number(m.actualWon || 0)),
            weightedPipeline: Math.max(0, Number(m.weightedPipeline || 0)),
            unweightedPipeline: Math.max(0, Number(m.unweightedPipeline || 0)),
            commitTotal: Math.max(0, Number(m.commitTotal || 0)),
            previousYearWon: Math.max(0, Number(m.previousYearWon || 0)),
            milestoneTarget: Math.max(0, Number(m.milestoneTarget || 0)),
            avgWinProbability: Number(m.avgWinProbability || 0),
            openDealsCount: Number(m.openDealsCount || 0),
          }))
        : monthlySeries.map((m, idx) => {
            const rev = Math.max(0, Number(m.revenue || 0));
            const pipe = Math.max(0, Number(m.pipeline || 0));
            const winRatio = Math.min(0.85, Math.max(0.2, Number(kpis?.winRate || 35) / 100));
            const weighted = Math.round(pipe * winRatio);
            return {
              label: m.month,
              quarter: idx < 3 ? 'Prior' : 'Current',
              actualWon: rev,
              weightedPipeline: weighted,
              unweightedPipeline: pipe,
              commitTotal: rev + Math.round(weighted * 0.7),
              previousYearWon: 0,
              milestoneTarget:
                kpis?.targetAmount && monthlySeries.length > 0
                  ? Math.round(kpis.targetAmount / monthlySeries.length)
                  : 0,
              avgWinProbability: Math.round(winRatio * 100),
              openDealsCount: 0,
            };
          });

    let cumActual = 0;
    let cumSelected = 0;
    let cumConservative = 0;
    let cumOptimistic = 0;
    let cumTarget = 0;
    let cumPrev = 0;

    return sourceRows.map((row, idx) => {
      // Blend weighted pipeline with historical run-rate momentum when open pipeline is sparse
      const momentumFloor =
        row.weightedPipeline === 0 && row.actualWon === 0 && avgHistoricalMonthly > 0
          ? Math.max(0, avgHistoricalMonthly + Math.round(trendSlope * (idx * 0.25)))
          : 0;

      const weightedForecast = row.actualWon + row.weightedPipeline + momentumFloor;
      const conservativeBase =
        row.commitTotal > row.actualWon
          ? row.commitTotal
          : row.actualWon + Math.round((row.weightedPipeline + momentumFloor) * 0.72);
      const conservativeForecast = Math.min(weightedForecast, conservativeBase);
      const optimisticForecast = Math.max(
        weightedForecast,
        row.actualWon +
          Math.max(row.unweightedPipeline, row.weightedPipeline) +
          Math.round(momentumFloor * 1.15)
      );

      const selectedForecast =
        scenario === 'conservative'
          ? conservativeForecast
          : scenario === 'optimistic'
            ? optimisticForecast
            : weightedForecast;

      cumActual += row.actualWon;
      cumSelected += selectedForecast;
      cumConservative += conservativeForecast;
      cumOptimistic += optimisticForecast;
      cumTarget += row.milestoneTarget;
      cumPrev += row.previousYearWon;

      return {
        label: row.label,
        quarter: row.quarter,
        actualWon: row.actualWon,
        weightedForecast,
        conservativeForecast,
        optimisticForecast,
        selectedForecast,
        previousYearWon: row.previousYearWon,
        milestoneTarget: row.milestoneTarget,
        cumulativeActual: cumActual,
        cumulativeSelected: cumSelected,
        cumulativeConservative: cumConservative,
        cumulativeOptimistic: cumOptimistic,
        cumulativeTarget: cumTarget,
        cumulativePreviousYear: cumPrev,
        avgWinProbability: row.avgWinProbability,
        openDealsCount: row.openDealsCount,
      };
    });
  }, [forecast, monthlySeries, kpis?.winRate, kpis?.targetAmount, avgHistoricalMonthly, trendSlope, scenario]);

  const hasPreviousYearData = useMemo(
    () => points.some((p) => p.previousYearWon > 0),
    [points]
  );

  const summary = useMemo(() => {
    const projectedHorizon = points.reduce((s, p) => s + p.selectedForecast, 0);
    const realizedWon = points.reduce((s, p) => s + p.actualWon, 0);
    const horizonTarget = points.reduce((s, p) => s + p.milestoneTarget, 0);
    const effectiveQuota =
      horizonTarget > 0 ? horizonTarget : Number(forecast?.annualQuota?.target || kpis?.targetAmount || 0);
    const attainmentPct =
      effectiveQuota > 0 ? Number(((projectedHorizon / effectiveQuota) * 100).toFixed(1)) : 0;
    const quotaGap = projectedHorizon - effectiveQuota;
    return {
      projectedHorizon,
      realizedWon,
      effectiveQuota,
      attainmentPct,
      quotaGap,
    };
  }, [points, forecast?.annualQuota?.target, kpis?.targetAmount]);

  const monthlyTargetPace = useMemo(() => {
    const annual = Number(forecast?.annualQuota?.target || kpis?.targetAmount || 0);
    if (annual <= 0) return 0;
    return Math.round(annual / 12);
  }, [forecast?.annualQuota?.target, kpis?.targetAmount]);

  const hasChartValues = points.some(
    (p) =>
      p.actualWon > 0 ||
      p.selectedForecast > 0 ||
      p.optimisticForecast > 0 ||
      p.milestoneTarget > 0 ||
      p.previousYearWon > 0
  );

  const forecastSeriesKey =
    chartMode === 'cumulative' ? 'cumulativeSelected' : 'selectedForecast';
  const optimisticSeriesKey =
    chartMode === 'cumulative' ? 'cumulativeOptimistic' : 'optimisticForecast';
  const conservativeSeriesKey =
    chartMode === 'cumulative' ? 'cumulativeConservative' : 'conservativeForecast';
  const actualSeriesKey =
    chartMode === 'cumulative' ? 'cumulativeActual' : 'actualWon';
  const targetSeriesKey =
    chartMode === 'cumulative' ? 'cumulativeTarget' : 'milestoneTarget';
  const prevYearSeriesKey =
    chartMode === 'cumulative' ? 'cumulativePreviousYear' : 'previousYearWon';

  const scenarioLabel =
    scenario === 'conservative'
      ? 'Conservative Commit'
      : scenario === 'optimistic'
        ? 'Optimistic Upside'
        : 'Base Predictive Forecast';

  return (
    <section
      aria-label="Predictive revenue forecasting"
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-3.5 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#635BDB] dark:text-[#A5B4FC] shrink-0" />
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Predictive Revenue Forecasting
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Probability-weighted pipeline forecast blended with 6-month closing momentum and quota pace
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {/* Scenario Selector */}
          <div
            role="group"
            aria-label="Forecast scenario"
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700"
          >
            {(
              [
                { id: 'conservative', label: 'Conservative' },
                { id: 'base', label: 'Base' },
                { id: 'optimistic', label: 'Optimistic' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScenario(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scenario === opt.id
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Monthly vs Cumulative View */}
          <div
            role="group"
            aria-label="Chart aggregation mode"
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700"
          >
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'cumulative', label: 'Cumulative' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === opt.id
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {hasPreviousYearData && (
            <button
              type="button"
              aria-pressed={showPreviousYear}
              onClick={() => setShowPreviousYear((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showPreviousYear
                  ? 'border-[#635BDB]/50 bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>FY {prevYear}</span>
            </button>
          )}
        </div>
      </div>

      {/* Forecast Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
        <div className="px-5 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Projected Revenue ({scenario === 'base' ? 'Base' : scenario === 'conservative' ? 'Commit' : 'Upside'})
          </p>
          <p className="text-base font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatCurrency(summary.projectedHorizon)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {formatCurrency(summary.realizedWon, true)} closed won
          </p>
        </div>

        <div className="px-5 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Quota Attainment Projection
          </p>
          <p
            className={`text-base font-mono tabular-nums font-bold mt-0.5 ${
              summary.attainmentPct >= 100
                ? 'text-emerald-600 dark:text-emerald-400'
                : summary.attainmentPct >= 75
                  ? 'text-[#635BDB] dark:text-[#A5B4FC]'
                  : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {summary.effectiveQuota > 0 ? `${summary.attainmentPct}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {summary.effectiveQuota > 0
              ? `${summary.quotaGap >= 0 ? '+' : ''}${formatCurrency(summary.quotaGap, true)} vs ${formatCurrency(summary.effectiveQuota, true)}`
              : 'No period quota set'}
          </p>
        </div>

        <div className="px-5 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Active Open Pipeline
          </p>
          <p className="text-base font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatCurrency(Number(kpis?.openPipelineValue || 0))}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {kpis?.winRate !== undefined ? `${kpis.winRate}% historical win rate` : 'Weighted by stage'}
          </p>
        </div>

        <div className="px-5 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            6-Month Momentum Trend
          </p>
          <p
            className={`text-base font-mono tabular-nums font-bold mt-0.5 ${
              trendSlope >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {trendSlope >= 0 ? '+' : ''}
            {formatCurrency(trendSlope, true)}/mo
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Avg {formatCurrency(avgHistoricalMonthly, true)}/mo realized
          </p>
        </div>
      </div>

      {/* Chart Body */}
      <div className="p-5">
        {!hasChartValues ? (
          <div className="h-72 flex flex-col items-center justify-center text-center px-4 space-y-1.5">
            <TrendingUp className="h-7 w-7 text-slate-400" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No revenue or pipeline milestones to forecast yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
              Create deals with expected closing dates or closed-won amounts to populate predictive projections.
            </p>
          </div>
        ) : (
          <div ref={chartCaptureRef} className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="predictiveUpsideFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#635BDB" stopOpacity={theme === 'dark' ? 0.24 : 0.16} />
                    <stop offset="95%" stopColor="#635BDB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCurrency(Number(v), true)}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as PredictivePoint | undefined;
                    if (!row) return null;
                    const isCum = chartMode === 'cumulative';
                    return (
                      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl px-3.5 py-2.5 text-xs space-y-1.5 min-w-[220px]">
                        <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
                          {label} · {row.quarter} {isCum ? '(Cumulative)' : ''}
                        </p>
                        <div className="space-y-1 font-mono tabular-nums text-[11px]">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-emerald-600 dark:text-emerald-400">Closed Won</span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatCurrency(isCum ? row.cumulativeActual : row.actualWon)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#635BDB] dark:text-[#A5B4FC]">{scenarioLabel}</span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatCurrency(isCum ? row.cumulativeSelected : row.selectedForecast)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-sky-600 dark:text-sky-400">Upside Ceiling</span>
                            <span className="text-slate-700 dark:text-slate-200">
                              {formatCurrency(isCum ? row.cumulativeOptimistic : row.optimisticForecast)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-slate-500 dark:text-slate-400">Conservative Floor</span>
                            <span className="text-slate-700 dark:text-slate-200">
                              {formatCurrency(isCum ? row.cumulativeConservative : row.conservativeForecast)}
                            </span>
                          </div>
                          {(isCum ? row.cumulativeTarget : row.milestoneTarget) > 0 && (
                            <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                              <span className="text-amber-600 dark:text-amber-400">Quota Target</span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {formatCurrency(isCum ? row.cumulativeTarget : row.milestoneTarget)}
                              </span>
                            </div>
                          )}
                          {showPreviousYear && hasPreviousYearData && (
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-slate-500 dark:text-slate-400">FY {prevYear} Actual</span>
                              <span className="text-slate-700 dark:text-slate-200">
                                {formatCurrency(isCum ? row.cumulativePreviousYear : row.previousYearWon)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

                <Area
                  type="monotone"
                  dataKey={optimisticSeriesKey}
                  name="Upside Ceiling"
                  stroke="#0EA5E9"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  fill="url(#predictiveUpsideFill)"
                />

                <Bar
                  dataKey={actualSeriesKey}
                  name="Closed Won"
                  fill="#10B981"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={34}
                />

                {showPreviousYear && hasPreviousYearData && (
                  <Bar
                    dataKey={prevYearSeriesKey}
                    name={`FY ${prevYear} Actual`}
                    fill={theme === 'dark' ? '#475569' : '#CBD5E1'}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                )}

                <Line
                  type="monotone"
                  dataKey={forecastSeriesKey}
                  name={scenarioLabel}
                  stroke="#635BDB"
                  strokeWidth={2.75}
                  dot={{ r: 4, fill: '#635BDB' }}
                  activeDot={{ r: 6 }}
                />

                <Line
                  type="monotone"
                  dataKey={conservativeSeriesKey}
                  name="Conservative Floor"
                  stroke={theme === 'dark' ? '#94A3B8' : '#64748B'}
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                  dot={false}
                />

                <Line
                  type="monotone"
                  dataKey={targetSeriesKey}
                  name="Quota Target"
                  stroke={theme === 'dark' ? '#FBBF24' : '#D97706'}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />

                {chartMode === 'monthly' && monthlyTargetPace > 0 && (
                  <ReferenceLine
                    y={monthlyTargetPace}
                    stroke="#E11D48"
                    strokeDasharray="4 4"
                    label={{
                      value: `Pace ${formatCurrency(monthlyTargetPace, true)}/mo`,
                      position: 'insideTopRight',
                      fill: '#E11D48',
                      fontSize: 11,
                    }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
