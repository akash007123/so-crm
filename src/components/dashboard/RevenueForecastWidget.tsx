import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CalendarRange, History, RotateCcw, SlidersHorizontal, Target } from 'lucide-react';
import { formatCurrency, StatusLabel } from '../ui/Primitives';
import type { PageId } from '../../types/crm';

export interface ForecastMonthPoint {
  month: string;
  label: string;
  quarter: 'Q3' | 'Q4';
  milestoneLabel: string;
  actualWon: number;
  previousYearWon?: number;
  previousYearWonCount?: number;
  weightedPipeline: number;
  unweightedPipeline: number;
  projectedTotal: number;
  bestCaseTotal: number;
  commitTotal: number;
  milestoneTarget: number;
  cumulativeWon: number;
  cumulativePreviousYearWon?: number;
  cumulativeProjected: number;
  cumulativeBestCase: number;
  cumulativeTarget: number;
  openDealsCount: number;
  wonDealsCount: number;
  avgWinProbability: number;
}

export interface ForecastQuarterSummary {
  quarter: string;
  periodRange: string;
  target: number;
  actualWon: number;
  previousYearActual?: number;
  yoyGrowthPct?: number | null;
  weightedPipeline: number;
  projectedTotal: number;
  bestCaseTotal: number;
  openDealsCount: number;
  attainmentPct: number;
  wonAttainmentPct: number;
  gap: number;
  status: string;
}

export interface ForecastAnnualQuota {
  target: number;
  hasExplicitAnnualTarget: boolean;
  monthlyRunRate: number;
  quarterlyRunRate: number;
  h2Benchmark: number;
  ytdClosedWon: number;
  ytdAttainmentPct: number;
}

export interface RevenueForecastPayload {
  fiscalYear: number;
  previousFiscalYear?: number;
  annualQuota?: ForecastAnnualQuota;
  monthlyMilestones: ForecastMonthPoint[];
  quarters: {
    q3: ForecastQuarterSummary;
    q4: ForecastQuarterSummary;
    combined: ForecastQuarterSummary;
  };
}

interface RevenueForecastWidgetProps {
  forecast?: RevenueForecastPayload | null;
  fallbackAnnualTarget?: number;
  scopeKey?: string;
  theme: 'light' | 'dark';
  onNavigate: (page: PageId) => void;
}

type QuarterFilter = 'all' | 'Q3' | 'Q4';
type ChartViewMode = 'monthly' | 'cumulative';
type BenchmarkScaleMode = 'auto' | 'full' | 'monthly_pace';
type BenchmarkLineStyle = 'dashed' | 'solid';

interface BenchmarkPrefs {
  enabled: boolean;
  useCustomValue: boolean;
  customAmount: number;
  label: string;
  color: string;
  lineStyle: BenchmarkLineStyle;
  scaleMode: BenchmarkScaleMode;
}

const BENCHMARK_COLORS = [
  { id: 'crimson', label: 'Crimson', value: '#E11D48' },
  { id: 'indigo', label: 'Indigo', value: '#635BDB' },
  { id: 'teal', label: 'Teal', value: '#0D9488' },
  { id: 'amber', label: 'Amber', value: '#D97706' },
];

const DEFAULT_BENCHMARK_PREFS: BenchmarkPrefs = {
  enabled: true,
  useCustomValue: false,
  customAmount: 0,
  label: 'Annual Quota',
  color: '#E11D48',
  lineStyle: 'dashed',
  scaleMode: 'auto',
};

function readSavedBenchmarkPrefs(storageKey: string): BenchmarkPrefs {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_BENCHMARK_PREFS;
    const parsed = JSON.parse(raw);
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      useCustomValue: typeof parsed.useCustomValue === 'boolean' ? parsed.useCustomValue : false,
      customAmount: Math.max(0, Number(parsed.customAmount) || 0),
      label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim().slice(0, 32) : 'Annual Quota',
      color: BENCHMARK_COLORS.some((c) => c.value === parsed.color) ? parsed.color : '#E11D48',
      lineStyle: parsed.lineStyle === 'solid' ? 'solid' : 'dashed',
      scaleMode: ['auto', 'full', 'monthly_pace'].includes(parsed.scaleMode)
        ? parsed.scaleMode
        : 'auto',
    };
  } catch {
    return DEFAULT_BENCHMARK_PREFS;
  }
}

export function RevenueForecastWidget({
  forecast,
  fallbackAnnualTarget = 0,
  scopeKey = 'default',
  theme,
  onNavigate,
}: RevenueForecastWidgetProps) {
  const [quarterFilter, setQuarterFilter] = useState<QuarterFilter>('all');
  const [viewMode, setViewMode] = useState<ChartViewMode>('monthly');
  const [comparePreviousYear, setComparePreviousYear] = useState<boolean>(false);
  const [customizerOpen, setCustomizerOpen] = useState<boolean>(false);

  const storageKey = `sosapient_forecast_benchmark_${scopeKey}`;
  const [prefs, setPrefs] = useState<BenchmarkPrefs>(() => readSavedBenchmarkPrefs(storageKey));

  useEffect(() => {
    setPrefs(readSavedBenchmarkPrefs(storageKey));
  }, [storageKey]);

  const updatePrefs = (patch: Partial<BenchmarkPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const prevYear =
    forecast?.previousFiscalYear ??
    (forecast?.fiscalYear ? forecast.fiscalYear - 1 : new Date().getFullYear() - 1);

  const crmAnnualQuota = Math.max(
    0,
    Number(forecast?.annualQuota?.target || fallbackAnnualTarget || 0)
  );
  const effectiveAnnualQuota = prefs.useCustomValue
    ? Math.max(0, prefs.customAmount)
    : crmAnnualQuota > 0
      ? crmAnnualQuota
      : Math.max(0, prefs.customAmount);

  const activeScaleMode: 'full' | 'monthly_pace' =
    prefs.scaleMode === 'auto'
      ? viewMode === 'monthly'
        ? 'monthly_pace'
        : 'full'
      : prefs.scaleMode;

  const activeReferenceValue =
    effectiveAnnualQuota > 0
      ? activeScaleMode === 'monthly_pace'
        ? Math.round(effectiveAnnualQuota / 12)
        : effectiveAnnualQuota
      : 0;

  const showReferenceLine = prefs.enabled && activeReferenceValue > 0;

  const referenceDisplayLabel = useMemo(() => {
    const base = prefs.label.trim() || 'Annual Quota';
    if (activeScaleMode === 'monthly_pace') {
      return `${base} Pace (${formatCurrency(activeReferenceValue, true)}/mo)`;
    }
    return `${base} (${formatCurrency(activeReferenceValue, true)})`;
  }, [prefs.label, activeScaleMode, activeReferenceValue]);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const wonBarColor = '#10B981';
  const weightedBarColor = '#635BDB';
  const prevYearColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const targetLineColor = theme === 'dark' ? '#FBBF24' : '#D97706';
  const bestCaseLineColor = theme === 'dark' ? '#38BDF8' : '#0284C7';

  const chartData = useMemo(() => {
    const raw = (forecast?.monthlyMilestones || []).map((m) => ({
      ...m,
      previousYearWon: Number(m.previousYearWon || 0),
      cumulativePreviousYearWon: Number(m.cumulativePreviousYearWon || 0),
    }));
    if (quarterFilter === 'all') return raw;

    const filtered = raw.filter((m) => m.quarter === quarterFilter);
    let cWon = 0;
    let cPrev = 0;
    let cProj = 0;
    let cBest = 0;
    let cTgt = 0;
    return filtered.map((m) => {
      cWon += m.actualWon;
      cPrev += m.previousYearWon;
      cProj += m.projectedTotal;
      cBest += m.bestCaseTotal;
      cTgt += m.milestoneTarget;
      return {
        ...m,
        cumulativeWon: cWon,
        cumulativePreviousYearWon: cPrev,
        cumulativeProjected: cProj,
        cumulativeBestCase: cBest,
        cumulativeTarget: cTgt,
      };
    });
  }, [forecast, quarterFilter]);

  const hasAnyValues = useMemo(
    () =>
      chartData.some(
        (m) =>
          m.actualWon > 0 ||
          (comparePreviousYear && (m.previousYearWon || 0) > 0) ||
          m.weightedPipeline > 0 ||
          m.unweightedPipeline > 0 ||
          m.milestoneTarget > 0
      ),
    [chartData, comparePreviousYear]
  );

  const hasPreviousYearDeals = useMemo(
    () => chartData.some((m) => (m.previousYearWon || 0) > 0),
    [chartData]
  );

  const q3 = forecast?.quarters?.q3;
  const q4 = forecast?.quarters?.q4;
  const combined = forecast?.quarters?.combined;

  const summaryCards = [
    q3
      ? {
          id: 'Q3',
          title: `Q3 Milestone · ${q3.periodRange}`,
          summary: q3,
        }
      : null,
    q4
      ? {
          id: 'Q4',
          title: `Q4 Milestone · ${q4.periodRange}`,
          summary: q4,
        }
      : null,
    combined
      ? {
          id: 'H2',
          title: `Combined Q3–Q4 · ${combined.periodRange}`,
          summary: combined,
        }
      : null,
  ].filter(Boolean) as Array<{ id: string; title: string; summary: ForecastQuarterSummary }>;

  if (!forecast || chartData.length === 0) {
    return (
      <div className="py-10 px-4 text-center space-y-3">
        <CalendarRange className="h-7 w-7 text-slate-400 mx-auto" />
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          No Q3–Q4 forecast data available yet
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Add open deals with expected closing dates or set quarterly sales targets to visualize projected Q3 and Q4 milestones.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-medium"
          >
            <span>Open Pipeline</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const h2QuotaCoveragePct =
    effectiveAnnualQuota > 0 && combined
      ? Number(((combined.projectedTotal / effectiveAnnualQuota) * 100).toFixed(1))
      : 0;

  return (
    <div className="space-y-4">
      {/* Controls & Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: wonBarColor }} />
            <span>Closed Won</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: weightedBarColor }} />
            <span>Weighted Pipeline</span>
          </span>
          {comparePreviousYear && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: prevYearColor }} />
              <span>FY {prevYear} Actual</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-0.5 w-3.5 shrink-0" style={{ backgroundColor: targetLineColor }} />
            <span>Milestone Target</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-0.5 w-3.5 shrink-0" style={{ backgroundColor: bestCaseLineColor }} />
            <span>Best-Case</span>
          </span>
          {showReferenceLine && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-slate-800 dark:text-slate-200">
              <span
                className="h-0.5 w-3.5 shrink-0"
                style={{
                  borderTopWidth: 2,
                  borderTopStyle: prefs.lineStyle === 'dashed' ? 'dashed' : 'solid',
                  borderColor: prefs.color,
                }}
              />
              <span className="font-mono tabular-nums">
                {prefs.label}: {formatCurrency(effectiveAnnualQuota, true)}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={prefs.enabled}
            onClick={() => updatePrefs({ enabled: !prefs.enabled })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              prefs.enabled
                ? 'border-rose-300 dark:border-rose-700/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Target className="h-3.5 w-3.5 shrink-0" />
            <span>Quota Overlay</span>
          </button>

          <button
            type="button"
            aria-expanded={customizerOpen}
            onClick={() => setCustomizerOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              customizerOpen
                ? 'border-[#635BDB]/50 bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
            title="Customize annual quota benchmark overlay"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>Benchmark</span>
          </button>

          <button
            type="button"
            aria-pressed={comparePreviousYear}
            onClick={() => setComparePreviousYear((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              comparePreviousYear
                ? 'border-[#635BDB]/50 bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            <span>vs FY {prevYear} Actual</span>
          </button>

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700">
            {(
              [
                { id: 'all', label: 'Q3 & Q4' },
                { id: 'Q3', label: 'Q3' },
                { id: 'Q4', label: 'Q4' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuarterFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  quarterFilter === opt.id
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700">
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'cumulative', label: 'Cumulative' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === mode.id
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

      {/* Customizable Annual Quota Benchmark Overlay Controls */}
      {customizerOpen && (
        <div className="py-3.5 px-4 bg-slate-50/80 dark:bg-slate-900/45 border-t border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Annual Quota Reference Benchmark
              </span>
              {crmAnnualQuota > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    CRM Annual Quota: {formatCurrency(crmAnnualQuota)}
                  </span>
                </>
              )}
              {effectiveAnnualQuota > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                  <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    H2 Forecast Coverage: {h2QuotaCoveragePct}%
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {crmAnnualQuota > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      updatePrefs({
                        enabled: true,
                        useCustomValue: false,
                        customAmount: crmAnnualQuota,
                        label: 'Annual Quota',
                      })
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#635BDB] whitespace-nowrap"
                  >
                    CRM Quota
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePrefs({
                        enabled: true,
                        useCustomValue: true,
                        customAmount: Math.round(crmAnnualQuota * 1.2),
                        label: 'Stretch Quota (+20%)',
                      })
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#635BDB] whitespace-nowrap"
                  >
                    +20% Stretch
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePrefs({
                        enabled: true,
                        useCustomValue: true,
                        customAmount: Math.round(crmAnnualQuota * 1.5),
                        label: 'Board Benchmark (+50%)',
                      })
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#635BDB] whitespace-nowrap"
                  >
                    +50% Board Goal
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  updatePrefs({
                    ...DEFAULT_BENCHMARK_PREFS,
                    customAmount: crmAnnualQuota,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="annual-quota-benchmark-amount"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Annual Quota Benchmark (₹ INR)
              </label>
              <input
                id="annual-quota-benchmark-amount"
                type="number"
                min={0}
                step={10000}
                value={effectiveAnnualQuota}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  updatePrefs({
                    enabled: true,
                    useCustomValue: true,
                    customAmount: val,
                  });
                }}
                className="w-full h-8 px-2.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#635BDB]"
              />
            </div>

            <div>
              <label
                htmlFor="annual-quota-benchmark-label"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Overlay Line Label
              </label>
              <input
                id="annual-quota-benchmark-label"
                type="text"
                maxLength={32}
                value={prefs.label}
                onChange={(e) => updatePrefs({ label: e.target.value })}
                placeholder="Annual Quota"
                className="w-full h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#635BDB]"
              />
            </div>

            <div>
              <label
                htmlFor="annual-quota-benchmark-scale"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Reference Scale Mode
              </label>
              <select
                id="annual-quota-benchmark-scale"
                value={prefs.scaleMode}
                onChange={(e) => updatePrefs({ scaleMode: e.target.value as BenchmarkScaleMode })}
                className="w-full h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#635BDB]"
              >
                <option value="auto">Auto (Monthly Pace / Full Annual)</option>
                <option value="full">Full Annual Quota ({formatCurrency(effectiveAnnualQuota, true)})</option>
                <option value="monthly_pace">Monthly Run-Rate (Annual ÷ 12)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Color
                </span>
                <div className="flex items-center gap-1.5 h-8">
                  {BENCHMARK_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updatePrefs({ color: c.value })}
                      aria-label={`Set benchmark line color ${c.label}`}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        prefs.color === c.value
                          ? 'ring-2 ring-offset-1 ring-slate-400 dark:ring-slate-500 scale-110 border-white'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Line Style
                </span>
                <div className="flex items-center gap-0.5 p-0.5 bg-white dark:bg-[#111827] rounded-lg border border-slate-200 dark:border-slate-700 h-8">
                  {(['dashed', 'solid'] as const).map((styleOpt) => (
                    <button
                      key={styleOpt}
                      type="button"
                      onClick={() => updatePrefs({ lineStyle: styleOpt })}
                      className={`px-2 py-1 text-[11px] font-medium rounded capitalize ${
                        prefs.lineStyle === styleOpt
                          ? 'bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC] font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {styleOpt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {prefs.enabled && effectiveAnnualQuota === 0 && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          No annual quota target is configured for this scope yet. Click <span className="font-semibold">Benchmark</span> to enter a custom annual quota reference line, or add a Yearly target in Sales Targets.
        </p>
      )}

      {comparePreviousYear && !hasPreviousYearDeals && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          No closed-won deals were recorded in Q3–Q4 of FY {prevYear} for this scope; baseline values display as ₹0.
        </p>
      )}

      {/* Main Recharts Forecast Visualization */}
      {!hasAnyValues ? (
        <div className="h-64 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center px-4">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            No closed deals, open pipeline, or targets recorded for {quarterFilter === 'all' ? 'Q3–Q4' : quarterFilter} {forecast.fiscalYear}.
          </p>
          <div className="flex items-center gap-3 mt-3">
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="text-xs font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
            >
              Add Deal in Pipeline
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              type="button"
              onClick={() => onNavigate('targets')}
              className="text-xs font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
            >
              Configure Targets
            </button>
          </div>
        </div>
      ) : (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 20, right: 14, left: 4, bottom: 4 }}>
              <defs>
                <linearGradient id="forecastProjFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#635BDB" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#635BDB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: axisColor, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val, idx) => {
                  const pt = chartData[idx];
                  return pt ? `${val} (${pt.quarter})` : val;
                }}
              />
              <YAxis
                tickFormatter={(v) => formatCurrency(v, true)}
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              {quarterFilter === 'all' && (
                <ReferenceLine
                  x="Oct"
                  stroke={gridColor}
                  strokeDasharray="4 4"
                  label={{
                    value: 'Q4 Start',
                    position: 'top',
                    fill: axisColor,
                    fontSize: 10,
                  }}
                />
              )}
              {showReferenceLine && (
                <ReferenceLine
                  y={activeReferenceValue}
                  stroke={prefs.color}
                  strokeWidth={2}
                  strokeDasharray={prefs.lineStyle === 'dashed' ? '6 4' : undefined}
                  ifOverflow="extendDomain"
                  label={{
                    value: referenceDisplayLabel,
                    position: 'insideTopRight',
                    fill: prefs.color,
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const pt = payload[0]?.payload as ForecastMonthPoint | undefined;
                  if (!pt) return null;
                  const proj = viewMode === 'cumulative' ? pt.cumulativeProjected : pt.projectedTotal;
                  const won = viewMode === 'cumulative' ? pt.cumulativeWon : pt.actualWon;
                  const prevWon =
                    viewMode === 'cumulative'
                      ? Number(pt.cumulativePreviousYearWon || 0)
                      : Number(pt.previousYearWon || 0);
                  const tgt = viewMode === 'cumulative' ? pt.cumulativeTarget : pt.milestoneTarget;
                  const best = viewMode === 'cumulative' ? pt.cumulativeBestCase : pt.bestCaseTotal;
                  const variance = proj - tgt;
                  const yoyDiff = proj - prevWon;
                  const yoyPct =
                    prevWon > 0 ? Number(((yoyDiff / prevWon) * 100).toFixed(1)) : null;
                  const quotaCoveragePct =
                    effectiveAnnualQuota > 0
                      ? Number(((proj / effectiveAnnualQuota) * 100).toFixed(1))
                      : null;

                  return (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[245px]">
                      <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                        <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                          {pt.label} · {pt.milestoneLabel}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {viewMode === 'cumulative' ? 'Cumulative' : 'Monthly'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">Closed Won</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(won)}
                        </span>
                      </div>
                      {viewMode === 'monthly' && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-500 dark:text-slate-400">
                            Weighted Open ({pt.openDealsCount} · {pt.avgWinProbability}%)
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                            {formatCurrency(pt.weightedPipeline)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">Projected Forecast</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrency(proj)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">Best-Case Upside</span>
                        <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                          {formatCurrency(best)}
                        </span>
                      </div>
                      {comparePreviousYear && (
                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-slate-500 dark:text-slate-400">
                              FY {prevYear} Actual
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-600 dark:text-slate-300">
                              {formatCurrency(prevWon)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-slate-500 dark:text-slate-400">YoY Variance</span>
                            <span
                              className={`font-mono tabular-nums font-semibold ${
                                yoyDiff >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {yoyDiff >= 0 ? '+' : ''}
                              {formatCurrency(yoyDiff)}
                              {yoyPct !== null ? ` (${yoyPct >= 0 ? '+' : ''}${yoyPct}%)` : ''}
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Milestone Target</span>
                        <span className="font-mono tabular-nums font-medium text-amber-600 dark:text-amber-400">
                          {formatCurrency(tgt)}
                        </span>
                      </div>
                      {tgt > 0 && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-500 dark:text-slate-400">Target Variance</span>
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
                      {showReferenceLine && (
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500 dark:text-slate-400">
                            {prefs.label} ({activeScaleMode === 'monthly_pace' ? 'Mo. Pace' : 'Full'})
                          </span>
                          <span className="font-mono tabular-nums font-semibold" style={{ color: prefs.color }}>
                            {formatCurrency(activeReferenceValue)}
                            {quotaCoveragePct !== null ? ` · ${quotaCoveragePct}%` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />

              {viewMode === 'monthly' ? (
                <>
                  {comparePreviousYear && (
                    <Bar
                      dataKey="previousYearWon"
                      name={`FY ${prevYear} Actual`}
                      fill={prevYearColor}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                  )}
                  <Bar
                    dataKey="actualWon"
                    name="Closed Won"
                    stackId="forecast"
                    fill={wonBarColor}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={comparePreviousYear ? 28 : 42}
                  />
                  <Bar
                    dataKey="weightedPipeline"
                    name="Weighted Pipeline"
                    stackId="forecast"
                    fill={weightedBarColor}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={comparePreviousYear ? 28 : 42}
                  />
                  <Line
                    type="monotone"
                    dataKey="bestCaseTotal"
                    name="Best-Case Upside"
                    stroke={bestCaseLineColor}
                    strokeWidth={1.75}
                    dot={{ r: 3, strokeWidth: 1.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="milestoneTarget"
                    name="Milestone Target"
                    stroke={targetLineColor}
                    strokeDasharray="5 4"
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: targetLineColor }}
                  />
                </>
              ) : (
                <>
                  <Area
                    type="monotone"
                    dataKey="cumulativeProjected"
                    name="Cumulative Projected"
                    stroke={weightedBarColor}
                    strokeWidth={2.5}
                    fill="url(#forecastProjFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeWon"
                    name="Cumulative Closed Won"
                    stroke={wonBarColor}
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: wonBarColor }}
                  />
                  {comparePreviousYear && (
                    <Line
                      type="monotone"
                      dataKey="cumulativePreviousYearWon"
                      name={`FY ${prevYear} Cumulative Actual`}
                      stroke={prevYearColor}
                      strokeDasharray="4 3"
                      strokeWidth={2}
                      dot={{ r: 3, fill: prevYearColor }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="cumulativeBestCase"
                    name="Cumulative Best-Case"
                    stroke={bestCaseLineColor}
                    strokeDasharray="3 3"
                    strokeWidth={1.75}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeTarget"
                    name="Cumulative Milestone Target"
                    stroke={targetLineColor}
                    strokeDasharray="5 4"
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: targetLineColor }}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Q3 / Q4 / Combined Milestone Summary Strip (hairline divided, zero nested card clutter) */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-4">
        {summaryCards.map((item, idx) => {
          const s = item.summary;
          const progressWidth = s.target > 0 ? Math.min(100, s.attainmentPct) : s.projectedTotal > 0 ? 100 : 0;
          const prevActual = Number(s.previousYearActual || 0);
          const annualSharePct =
            effectiveAnnualQuota > 0
              ? Number(((s.projectedTotal / effectiveAnnualQuota) * 100).toFixed(1))
              : null;

          return (
            <div
              key={item.id}
              className={`py-3 md:py-0 ${
                idx === 0 ? 'md:pr-5' : idx === 1 ? 'md:px-5' : 'md:pl-5'
              } space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                  {item.title}
                </p>
                <StatusLabel status={s.status} />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-lg font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(s.projectedTotal)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Target {s.target > 0 ? formatCurrency(s.target) : 'Not Set'}
                    {annualSharePct !== null && prefs.enabled ? ` · ${annualSharePct}% of Annual` : ''}
                  </p>
                </div>
                <span className="text-sm font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                  {s.target > 0 ? `${s.attainmentPct}%` : `${s.openDealsCount} open`}
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#635BDB] transition-all"
                  style={{ width: `${progressWidth}%` }}
                />
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                Won {formatCurrency(s.actualWon, true)} · Weighted {formatCurrency(s.weightedPipeline, true)} · Best {formatCurrency(s.bestCaseTotal, true)}
              </p>

              {comparePreviousYear && (
                <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 truncate">
                  FY {prevYear} Actual: {formatCurrency(prevActual, true)}
                  {s.yoyGrowthPct !== null && s.yoyGrowthPct !== undefined && (
                    <span
                      className={`ml-1.5 font-semibold ${
                        s.yoyGrowthPct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      ({s.yoyGrowthPct >= 0 ? '+' : ''}
                      {s.yoyGrowthPct}% YoY)
                    </span>
                  )}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
