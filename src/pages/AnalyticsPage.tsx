import React, { useEffect, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileDown, Loader2, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadCsv } from '../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_SELECT,
  DataTableShell,
  ModuleHeader,
  SummaryRibbon,
} from '../components/ui/CrmDesignSystem';
import { formatCurrency, SkeletonRows } from '../components/ui/Primitives';
import { AiAnalyticsInsightsPanel } from '../components/ai-assistant/AiAnalyticsInsightsPanel';
import { PredictiveRevenueForecastChart } from '../components/analytics/PredictiveRevenueForecastChart';
import { RepWinLossTrendChart } from '../components/analytics/RepWinLossTrendChart';
import { exportAnalyticsPdfReport } from '../utils/exportAnalyticsPdf';
import { useAuth } from '../context/AuthContext';

const WIN_LOSS_COLORS = ['#16A34A', '#635BDB', '#EF4444'];
const SOURCE_COLORS = ['#635BDB', '#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

export function AnalyticsPage() {
  const { user, theme, hasPermission } = useAuth();
  const [range, setRange] = useState('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const forecastChartRef = useRef<HTMLDivElement | null>(null);

  const defaultScope =
    user?.role === 'HR'
      ? 'hr'
      : user?.role === 'Admin'
        ? 'company'
        : user?.role === 'Manager'
          ? 'team'
          : 'personal';

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await apiFetch(`/dashboard/overview?scope=${defaultScope}&range=${range}`);
        setData(res);
      } catch (err: any) {
        toast.error(err?.message || 'Unable to load analytics.');
      } finally {
        setLoading(false);
      }
    })();
  }, [range, defaultScope]);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
    borderRadius: '10px',
    fontSize: '12px',
  };

  if (loading || !data) {
    return (
      <DataTableShell>
        <SkeletonRows rows={7} />
      </DataTableShell>
    );
  }

  if (data.mode === 'hr') {
    return (
      <div className="space-y-4">
        <ModuleHeader
          title="HR Analytics & Workforce Reports"
          subtitle="Headcount and employment breakdown isolated from commercial revenue data."
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              className={`${CRM_BTN_PRIMARY} no-print`}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Report</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                Headcount by Department
              </h2>
            </div>
            <div className="p-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.departments}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Employees" fill="#635BDB" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                Employment Type Split
              </h2>
            </div>
            <div className="p-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.employmentTypes}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={90}
                  >
                    {data.employmentTypes.map((_: any, i: number) => (
                      <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const k = data.kpis;

  const rangeLabel =
    range === '30d'
      ? 'Last 30 Days'
      : range === '90d'
        ? 'Last 90 Days'
        : range === '1y'
          ? 'Last 12 Months'
          : 'All Time';

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const fileName = await exportAnalyticsPdfReport({
        companyName: 'SoSapient CRM',
        userRole: user?.role || 'Workspace',
        rangeLabel,
        kpis: k,
        forecast: data.revenueForecast,
        monthlySeries: data.monthlySeries,
        leadsBySource: data.leadsBySource,
        dealsPipeline: data.dealsPipeline,
        chartContainerEl: forecastChartRef.current,
      });
      toast.success(`Exported ${fileName}`);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to generate PDF report.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportAnalyticsCsv = async () => {
    setExportingCsv(true);
    try {
      const fileName = `sales_analytics_${defaultScope}_${range}.csv`;
      await downloadCsv(`/dashboard/export?scope=${defaultScope}&range=${range}`, fileName);
      toast.success(`Exported ${fileName}`);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to export analytics CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Analytics & Reports"
        subtitle="Revenue comparison, win/loss analysis, lead conversion funnel, and exportable reports."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Analytics date range"
              className={CRM_SELECT}
            >
              <option value="all">All Time</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="1y">Last 12 Months</option>
            </select>
            {hasPermission('leads:export') && (
              <button
                type="button"
                onClick={() => downloadCsv('/leads/export', 'leads_report.csv').catch((e) => toast.error(e.message))}
                className={CRM_BTN_SECONDARY}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Leads CSV</span>
              </button>
            )}
            {hasPermission('deals:export') && (
              <button
                type="button"
                onClick={() => downloadCsv('/deals/export', 'deals_report.csv').catch((e) => toast.error(e.message))}
                className={CRM_BTN_SECONDARY}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Deals CSV</span>
              </button>
            )}
            <button
              type="button"
              disabled={exportingCsv}
              onClick={handleExportAnalyticsCsv}
              className={`${CRM_BTN_SECONDARY} disabled:opacity-50`}
              title="Download sales analytics summary, KPIs, pipeline forecast, and rep performance metrics as CSV"
            >
              {exportingCsv ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{exportingCsv ? 'Exporting CSV...' : 'Export Analytics CSV'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className={`${CRM_BTN_SECONDARY} disabled:opacity-50`}
              title="Download predictive revenue forecasting chart and analytics summary as PDF"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" />
              )}
              <span>{exportingPdf ? 'Generating PDF...' : 'Export PDF Report'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={CRM_BTN_PRIMARY}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Report</span>
            </button>
          </div>
        }
      />

      {/* Enterprise KPI Summary Strip */}
      <SummaryRibbon
        items={[
          {
            label: 'Total Revenue',
            value: formatCurrency(k.totalRevenue),
            subtext: `${k.wonDeals} won deals`,
            tone: 'emerald',
          },
          {
            label: 'Average Deal Value',
            value: formatCurrency(k.avgDealValue),
            subtext: 'Won value / won count',
          },
          {
            label: 'Deal Win Rate',
            value: `${k.winRate}%`,
            subtext: `${k.wonDeals} won / ${k.wonDeals + k.lostDeals} closed`,
            tone: 'brand',
          },
          {
            label: 'Lead Conversion',
            value: `${k.conversionRate}%`,
            subtext: `${k.convertedLeads} / ${k.totalLeads} leads`,
            tone: 'sky',
          },
          {
            label: 'Target Attainment',
            value: `${k.targetAchievementPct}%`,
            subtext: `vs ${formatCurrency(k.targetAmount)}`,
          },
        ]}
      />

      {/* AI Revenue & Manager Intelligence Insights */}
      <AiAnalyticsInsightsPanel range={range} />

      {/* Predictive Revenue Forecasting Chart */}
      <PredictiveRevenueForecastChart
        forecast={data.revenueForecast}
        monthlySeries={data.monthlySeries}
        kpis={k}
        theme={theme}
        chartCaptureRef={forecastChartRef}
      />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Monthly Revenue vs Total Pipeline Volume
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">6-month rolling comparison</p>
          </div>
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} />
                <YAxis tickFormatter={(v) => formatCurrency(v, true)} tick={{ fill: axisColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => formatCurrency(Number(v))} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Closed Won Revenue"
                  stroke="#635BDB"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="pipeline"
                  name="Total Pipeline"
                  stroke="#0EA5E9"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Deal Win / Loss Ratio
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Outcome breakdown of all deals</p>
          </div>
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.winLoss}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {data.winLoss.map((_: any, i: number) => (
                    <Cell key={i} fill={WIN_LOSS_COLORS[i % WIN_LOSS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Win / Loss Conversion Rate Trend by Sales Representative */}
      <RepWinLossTrendChart
        data={data.repWinLossTrends}
        theme={theme}
        defaultMonths={range === '1y' ? 12 : 6}
      />

      {/* Breakdown Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DataTableShell>
          <div className="px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Lead Source Performance
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-5">Source Channel</th>
                <th className="py-2.5 px-4 text-right">Lead Count</th>
                <th className="py-2.5 px-5 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data.leadsBySource || []).map((s: any) => (
                <tr key={s.source} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-5 font-medium text-slate-900 dark:text-slate-100">{s.source}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{s.count}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                    {s.percentage}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>

        <DataTableShell>
          <div className="px-5 py-3 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Pipeline Stage Summary
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-5">Stage</th>
                <th className="py-2.5 px-4 text-right">Deals</th>
                <th className="py-2.5 px-5 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data.dealsPipeline || []).map((st: any) => (
                <tr key={st.stage} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-5 font-medium text-slate-900 dark:text-slate-100">{st.stage}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{st.count}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatCurrency(st.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      </div>
    </div>
  );
}
