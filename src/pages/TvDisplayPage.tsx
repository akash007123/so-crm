import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Maximize2, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatCurrency } from '../components/ui/Primitives';
import { BRAND_LOGO_URL, CRM_BRAND_NAME } from '../components/ui/BrandLogo';

const STAGE_COLORS = ['#38BDF8', '#818CF8', '#A78BFA', '#FBBF24', '#22D3EE', '#34D399'];

export function TvDisplayPage({ onExit }: { onExit: () => void }) {
  const [data, setData] = useState<any>(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  );

  const load = async () => {
    try {
      const res = await apiFetch('/dashboard/tv-overview');
      setData(res);
      setSecondsLeft(res.refreshSeconds || 30);
    } catch {
      // keep previous display on transient network hiccup
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
      setSecondsLeft((s) => {
        if (s <= 1) {
          load();
          return data?.refreshSeconds || 30;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [data?.refreshSeconds]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const m = data?.metrics || {};

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 p-6 lg:p-10 flex flex-col justify-between">
      {/* Top Executive TV Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white/95 ring-1 ring-slate-700 p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
            <img
              src={BRAND_LOGO_URL}
              alt={`${CRM_BRAND_NAME} logo`}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl lg:text-4xl font-display font-bold tracking-tight text-white truncate">
              {data?.title
                ? String(data.title).replace(/Vantage/gi, CRM_BRAND_NAME)
                : `${CRM_BRAND_NAME} Live Sales Floor Overview`}
            </h1>
            <p className="text-xs sm:text-sm lg:text-base text-slate-400 mt-0.5 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Read-only office display · Customer & employee PII excluded · {data?.periodLabel || 'FY 2026'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right pr-2">
            <p className="text-2xl lg:text-3xl font-mono font-bold tabular-nums text-white">{clock}</p>
            <p className="text-xs font-mono text-slate-400 tabular-nums">Auto-refresh in {secondsLeft}s</p>
          </div>
          <button
            type="button"
            onClick={load}
            className="p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-200"
            aria-label="Refresh TV data"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-200"
            aria-label="Toggle fullscreen"
          >
            <Maximize2 className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Exit TV Mode</span>
          </button>
        </div>
      </header>

      {/* Giant Distance-Readable KPI Grid (16:9 / 4K optimized) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 my-7">
        <div className="rounded-2xl bg-[#111827] border border-slate-800 p-6 lg:p-7">
          <p className="text-sm lg:text-base font-medium text-slate-400">Closed Won Revenue</p>
          <p className="text-4xl lg:text-5xl xl:text-6xl font-display font-extrabold tabular-nums text-emerald-400 mt-3">
            {formatCurrency(m.totalRevenue, true)}
          </p>
          <p className="text-sm text-slate-400 mt-3 tabular-nums">
            Last 30 days: <strong className="text-white">{formatCurrency(m.monthRevenue)}</strong>
          </p>
        </div>

        <div className="rounded-2xl bg-[#111827] border border-slate-800 p-6 lg:p-7">
          <p className="text-sm lg:text-base font-medium text-slate-400">Annual Quota Attainment</p>
          <p className="text-4xl lg:text-5xl xl:text-6xl font-display font-extrabold tabular-nums text-[#A5B4FC] mt-3">
            {m.targetAchievementPct || 0}%
          </p>
          <div className="mt-4 h-3 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#635BDB] rounded-full"
              style={{ width: `${Math.min(100, m.targetAchievementPct || 0)}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#111827] border border-slate-800 p-6 lg:p-7">
          <p className="text-sm lg:text-base font-medium text-slate-400">Active Open Pipeline</p>
          <p className="text-4xl lg:text-5xl xl:text-6xl font-display font-extrabold tabular-nums text-sky-400 mt-3">
            {formatCurrency(m.activePipeline, true)}
          </p>
          <p className="text-sm text-slate-400 mt-3 tabular-nums">
            {m.openDeals || 0} open deals · {m.wonDeals || 0} closed won
          </p>
        </div>

        <div className="rounded-2xl bg-[#111827] border border-slate-800 p-6 lg:p-7">
          <p className="text-sm lg:text-base font-medium text-slate-400">Deal Win / Lead Conv.</p>
          <p className="text-4xl lg:text-5xl xl:text-6xl font-display font-extrabold tabular-nums text-amber-400 mt-3">
            {m.winRate || 0}%
          </p>
          <p className="text-sm text-slate-400 mt-3 tabular-nums">
            Lead conversion: <strong className="text-white">{m.conversionRate || 0}%</strong> ({m.totalLeads || 0} leads)
          </p>
        </div>
      </section>

      {/* Main TV Charts + Anonymized Team Momentum */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 flex-1">
        <div className="xl:col-span-5 rounded-2xl bg-[#111827] border border-slate-800 p-6 flex flex-col">
          <h2 className="text-lg lg:text-xl font-display font-bold text-white mb-4">
            6-Month Revenue Trajectory
          </h2>
          <div className="flex-1 min-h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.revenueTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#CBD5E1', fontSize: 14 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatCurrency(v, true)} tick={{ fill: '#94A3B8', fontSize: 13 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: 10, color: '#FFF' }}
                  formatter={(v: any) => formatCurrency(Number(v))}
                />
                <Bar dataKey="revenue" name="Won Revenue" fill="#635BDB" radius={[8, 8, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-[#111827] border border-slate-800 p-6 flex flex-col">
          <h2 className="text-lg lg:text-xl font-display font-bold text-white mb-4">
            Pipeline Value by Stage
          </h2>
          <div className="flex-1 min-h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.pipeline || []} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => formatCurrency(v, true)} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="stage" width={118} tick={{ fill: '#E2E8F0', fontSize: 13 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: 10, color: '#FFF' }}
                  formatter={(v: any) => formatCurrency(Number(v))}
                />
                <Bar dataKey="value" name="Stage Value" radius={[0, 8, 8, 0]} maxBarSize={28}>
                  {(data?.pipeline || []).map((_: any, i: number) => (
                    <Cell key={i} fill={STAGE_COLORS[i % STAGE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-3 rounded-2xl bg-[#111827] border border-slate-800 p-6 flex flex-col">
          <h2 className="text-lg lg:text-xl font-display font-bold text-white mb-4">
            Sales Floor Leaderboard
          </h2>
          <div className="space-y-5 flex-1">
            {(data?.teamMomentum || []).map((rep: any, idx: number) => (
              <div key={rep.label} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base lg:text-lg font-semibold text-white">
                    {idx + 1}. {rep.label}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-emerald-400 text-base lg:text-lg">
                    {formatCurrency(rep.revenue, true)}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#635BDB]"
                    style={{ width: `${Math.min(100, rep.attainmentPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{rep.department}</span>
                  <span className="font-mono tabular-nums">
                    {rep.wonCount} won · {rep.attainmentPct}% of quota
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
