import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../ui/Primitives';

export interface RepWinLossSummary {
  id: string;
  name: string;
  designation?: string;
  color: string;
  wonCount: number;
  lostCount: number;
  openCount: number;
  closedCount: number;
  winRate: number;
  wonValue: number;
  lostValue: number;
  trendDeltaPct: number | null;
}

export interface RepWinLossMonthPoint {
  monthKey: string;
  month: string;
  label: string;
  teamWon: number;
  teamLost: number;
  teamClosed: number;
  teamWinRate: number | null;
  [key: string]: string | number | null;
}

export interface RepWinLossTrendsPayload {
  months: RepWinLossMonthPoint[];
  reps: RepWinLossSummary[];
  summary: {
    totalWon: number;
    totalLost: number;
    totalClosed: number;
    teamWinRate: number;
    topCloserName: string | null;
    topCloserWinRate: number;
  };
}

interface RepWinLossTrendChartProps {
  data?: RepWinLossTrendsPayload | null;
  theme: 'light' | 'dark';
  defaultMonths?: 6 | 12;
}

type TrendChartMetric = 'rate' | 'volume';

export function RepWinLossTrendChart({
  data,
  theme,
  defaultMonths = 6,
}: RepWinLossTrendChartProps) {
  const [monthsWindow, setMonthsWindow] = useState<6 | 12>(defaultMonths);
  const [metricView, setMetricView] = useState<TrendChartMetric>('rate');
  const [selectedRepId, setSelectedRepId] = useState<string>('all');
  const [showTeamBenchmark, setShowTeamBenchmark] = useState<boolean>(true);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';

  const reps = data?.reps || [];
  const allMonths = data?.months || [];

  const slicedMonths = useMemo(() => {
    if (allMonths.length <= monthsWindow) return allMonths;
    return allMonths.slice(allMonths.length - monthsWindow);
  }, [allMonths, monthsWindow]);

  const activeRep = useMemo(
    () => reps.find((r) => r.id === selectedRepId) || null,
    [reps, selectedRepId]
  );

  const visibleReps = useMemo(() => {
    if (activeRep) return [activeRep];
    return reps;
  }, [activeRep, reps]);

  const windowStats = useMemo(() => {
    if (slicedMonths.length === 0) {
      return {
        won: 0,
        lost: 0,
        closed: 0,
        winRate: 0,
        wonValue: 0,
        perRep: new Map<string, { won: number; lost: number; open: number; closed: number; wonValue: number; winRate: number; trendDeltaPct: number | null }>(),
      };
    }

    const perRep = new Map<
      string,
      { won: number; lost: number; open: number; closed: number; wonValue: number; winRate: number; trendDeltaPct: number | null }
    >();
    let totalWon = 0;
    let totalLost = 0;
    let totalWonValue = 0;

    for (const r of reps) {
      let won = 0;
      let lost = 0;
      let open = 0;
      let wonValue = 0;
      const monthlyRates: number[] = [];

      for (const m of slicedMonths) {
        const w = Number(m[`rep_${r.id}_won`] || 0);
        const l = Number(m[`rep_${r.id}_lost`] || 0);
        const o = Number(m[`rep_${r.id}_open`] || 0);
        const wv = Number(m[`rep_${r.id}_wonValue`] || 0);
        const wr = m[`rep_${r.id}_winRate`];
        won += w;
        lost += l;
        open += o;
        wonValue += wv;
        if (typeof wr === 'number') monthlyRates.push(wr);
      }

      const closed = won + lost;
      const winRate = closed > 0 ? Number(((won / closed) * 100).toFixed(1)) : 0;
      const trendDeltaPct =
        monthlyRates.length >= 2
          ? Number((monthlyRates[monthlyRates.length - 1] - monthlyRates[monthlyRates.length - 2]).toFixed(1))
          : null;

      perRep.set(r.id, { won, lost, open, closed, wonValue, winRate, trendDeltaPct });

      if (!activeRep || activeRep.id === r.id) {
        totalWon += won;
        totalLost += lost;
        totalWonValue += wonValue;
      }
    }

    const closed = totalWon + totalLost;
    const winRate = closed > 0 ? Number(((totalWon / closed) * 100).toFixed(1)) : 0;

    return {
      won: totalWon,
      lost: totalLost,
      closed,
      winRate,
      wonValue: totalWonValue,
      perRep,
    };
  }, [slicedMonths, reps, activeRep]);

  const topCloserInWindow = useMemo(() => {
    let best: { name: string; winRate: number; closed: number } | null = null;
    for (const r of reps) {
      const s = windowStats.perRep.get(r.id);
      if (!s || s.closed === 0) continue;
      if (!best || s.winRate > best.winRate || (s.winRate === best.winRate && s.wonValue > 0)) {
        best = { name: r.name, winRate: s.winRate, closed: s.closed };
      }
    }
    return best;
  }, [reps, windowStats]);

  const chartData = useMemo<Array<RepWinLossMonthPoint & { focusWon: number; focusLost: number }>>(() => {
    return slicedMonths.map((m) => {
      if (!activeRep) {
        return {
          ...m,
          focusWon: m.teamWon,
          focusLost: m.teamLost,
        };
      }
      return {
        ...m,
        focusWon: Number(m[`rep_${activeRep.id}_won`] || 0),
        focusLost: Number(m[`rep_${activeRep.id}_lost`] || 0),
      };
    });
  }, [slicedMonths, activeRep]);

  const hasAnyClosedInWindow = useMemo(
    () =>
      chartData.some((m) =>
        activeRep
          ? Number(m[`rep_${activeRep.id}_closed`] || 0) > 0
          : Number(m.teamClosed || 0) > 0
      ),
    [chartData, activeRep]
  );

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Header & Interactive Controls */}
      <div className="px-5 py-4 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
            Sales Representative Win / Loss Conversion Trend
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly closed-deal win rate trajectory and outcome volume by sales representative
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {/* Metric View Toggle */}
          <div
            role="group"
            aria-label="Chart metric view"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setMetricView('rate')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                metricView === 'rate'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Win Rate %
            </button>
            <button
              type="button"
              onClick={() => setMetricView('volume')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                metricView === 'volume'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Won vs Lost
            </button>
          </div>

          {/* Horizon Toggle */}
          <div
            role="group"
            aria-label="Trend time horizon"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setMonthsWindow(6)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                monthsWindow === 6
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              6 Months
            </button>
            <button
              type="button"
              onClick={() => setMonthsWindow(12)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                monthsWindow === 12
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              12 Months
            </button>
          </div>

          {metricView === 'rate' && (
            <button
              type="button"
              onClick={() => setShowTeamBenchmark((v) => !v)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                showTeamBenchmark
                  ? 'bg-[#635BDB]/10 dark:bg-[#635BDB]/20 border-[#635BDB]/40 text-[#635BDB] dark:text-[#A5B4FC]'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Team Avg Line
            </button>
          )}
        </div>
      </div>

      {/* Headline Metrics Band */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {activeRep ? `${activeRep.name} Win Rate` : 'Team Avg Win Rate'}
          </div>
          <div className="text-xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {windowStats.winRate}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {windowStats.won} won · {windowStats.lost} lost
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Closed Deals ({monthsWindow}M)
          </div>
          <div className="text-xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {windowStats.closed}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Decided Won or Lost outcomes
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Closed Won Revenue
          </div>
          <div className="text-xl font-display font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatCurrency(windowStats.wonValue)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {activeRep ? 'Selected representative' : 'Across visible reps'}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Top Closer ({monthsWindow}M)
          </div>
          <div className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
            {topCloserInWindow ? topCloserInWindow.name : 'No closed deals yet'}
          </div>
          <div className="text-[11px] text-[#635BDB] dark:text-[#A5B4FC] mt-0.5 font-mono tabular-nums">
            {topCloserInWindow
              ? `${topCloserInWindow.winRate}% win rate (${topCloserInWindow.closed} closed)`
              : 'Close deals to rank'}
          </div>
        </div>
      </div>

      {/* Representative Filter Strip */}
      {reps.length > 0 && (
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5 no-print">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1.5">
            Representative:
          </span>
          <button
            type="button"
            onClick={() => setSelectedRepId('all')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
              selectedRepId === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            All Reps ({reps.length})
          </button>
          {reps.map((rep) => {
            const isSelected = selectedRepId === rep.id;
            return (
              <button
                key={rep.id}
                type="button"
                onClick={() => setSelectedRepId(isSelected ? 'all' : rep.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB] ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: rep.color }}
                />
                <span>{rep.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Recharts Visualization */}
      <div className="p-5">
        {reps.length === 0 ? (
          <div className="h-72 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            No sales representative deal records available for this scope.
          </div>
        ) : !hasAnyClosedInWindow && metricView === 'rate' ? (
          <div className="h-72 flex flex-col items-center justify-center text-center gap-1.5">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No Won or Lost deals closed in the last {monthsWindow} months
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
              Win/loss conversion trend lines populate automatically as deals move to Closed Won or Closed Lost.
            </p>
          </div>
        ) : (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              {metricView === 'rate' ? (
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as RepWinLossMonthPoint | undefined;
                      if (!pt) return null;
                      return (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2.5 shadow-lg text-xs min-w-[220px]">
                          <div className="font-display font-semibold text-slate-900 dark:text-slate-100 mb-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                            <span>{pt.label}</span>
                            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                              {pt.teamWon}W / {pt.teamLost}L
                            </span>
                          </div>
                          <div className="space-y-1">
                            {showTeamBenchmark && (
                              <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
                                <span>Team Average</span>
                                <span className="font-mono tabular-nums font-semibold">
                                  {pt.teamWinRate !== null ? `${pt.teamWinRate}%` : '—'}
                                </span>
                              </div>
                            )}
                            {visibleReps.map((rep) => {
                              const rate = pt[`rep_${rep.id}_winRate`];
                              const won = Number(pt[`rep_${rep.id}_won`] || 0);
                              const lost = Number(pt[`rep_${rep.id}_lost`] || 0);
                              const wonVal = Number(pt[`rep_${rep.id}_wonValue`] || 0);
                              return (
                                <div key={rep.id} className="flex items-center justify-between gap-4">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      aria-hidden="true"
                                      className="h-2 w-2 rounded-xs shrink-0"
                                      style={{ backgroundColor: rep.color }}
                                    />
                                    <span className="truncate text-slate-700 dark:text-slate-200">
                                      {rep.name}
                                    </span>
                                  </div>
                                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                                    {typeof rate === 'number'
                                      ? `${rate}% (${won}W/${lost}L${wonVal > 0 ? ` · ${formatCurrency(wonVal, true)}` : ''})`
                                      : 'No closes'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  {showTeamBenchmark && (
                    <Line
                      type="monotone"
                      dataKey="teamWinRate"
                      name="Team Avg Win Rate"
                      stroke={theme === 'dark' ? '#94A3B8' : '#475569'}
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ r: 2.5 }}
                      connectNulls
                    />
                  )}
                  {visibleReps.map((rep) => (
                    <Line
                      key={rep.id}
                      type="monotone"
                      dataKey={`rep_${rep.id}_winRate`}
                      name={rep.name}
                      stroke={rep.color}
                      strokeWidth={2.5}
                      dot={{ r: 3.5, strokeWidth: 1.5 }}
                      activeDot={{ r: 5.5 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as any;
                      if (!pt) return null;
                      const won = Number(pt.focusWon || 0);
                      const lost = Number(pt.focusLost || 0);
                      const total = won + lost;
                      const rate = total > 0 ? ((won / total) * 100).toFixed(1) : '0.0';
                      return (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2.5 shadow-lg text-xs">
                          <div className="font-display font-semibold text-slate-900 dark:text-slate-100 mb-1">
                            {pt.label} · {activeRep ? activeRep.name : 'All Representatives'}
                          </div>
                          <div className="space-y-0.5 font-mono tabular-nums">
                            <div className="text-emerald-600 dark:text-emerald-400">Won: {won}</div>
                            <div className="text-rose-600 dark:text-rose-400">Lost: {lost}</div>
                            <div className="text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
                              Win Rate: {rate}%
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar
                    dataKey="focusWon"
                    name="Deals Won"
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="focusLost"
                    name="Deals Lost"
                    fill="#EF4444"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Per-Representative Conversion Summary Table */}
      {reps.length > 0 && (
        <div className="border-t border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">Sales Representative</th>
                <th className="py-2.5 px-4 text-right">Won</th>
                <th className="py-2.5 px-4 text-right">Lost</th>
                <th className="py-2.5 px-4 text-right">Open</th>
                <th className="py-2.5 px-4 text-right">Win Rate</th>
                <th className="py-2.5 px-4 text-right">MoM Delta</th>
                <th className="py-2.5 px-5 text-right">Won Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reps.map((rep) => {
                const ws = windowStats.perRep.get(rep.id) || {
                  won: rep.wonCount,
                  lost: rep.lostCount,
                  open: rep.openCount,
                  closed: rep.closedCount,
                  wonValue: rep.wonValue,
                  winRate: rep.winRate,
                  trendDeltaPct: rep.trendDeltaPct,
                };
                const isSelected = selectedRepId === rep.id;
                return (
                  <tr
                    key={rep.id}
                    onClick={() => setSelectedRepId(isSelected ? 'all' : rep.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#635BDB]/8 dark:bg-[#635BDB]/15'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-5">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: rep.color }}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {rep.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {rep.designation || 'Sales Representative'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                      {ws.won}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 font-medium">
                      {ws.lost}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {ws.open}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {ws.closed > 0 ? `${ws.winRate}%` : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${
                        ws.trendDeltaPct === null
                          ? 'text-slate-400 dark:text-slate-500'
                          : ws.trendDeltaPct > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : ws.trendDeltaPct < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {ws.trendDeltaPct === null
                        ? '—'
                        : `${ws.trendDeltaPct > 0 ? '+' : ''}${ws.trendDeltaPct}%`}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrency(ws.wonValue)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
