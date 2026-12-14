import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  History,
  Loader2,
  RefreshCw,
  UserCheck,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { apiFetch, downloadCsv } from '../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  DataTableShell,
  FilterToolbar,
  ModuleHeader,
  TablePagination,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  EmptyState,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  Modal,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import type {
  AssignableUser,
  AssignmentDashboardStats,
  AssignmentReportEntry,
  EmployeeLeadItem,
  ExecutiveAssignmentSummary,
  PageId,
} from '../types/crm';

const LEAD_STATUSES = [
  'All',
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'Lost',
];

const LEAD_SOURCES = ['Website', 'LinkedIn', 'Referral', 'Conference', 'Partner', 'Cold Outreach'];

type AssignmentsTab = 'overview' | 'employee-leads' | 'history' | 'analytics';

export function LeadAssignmentsPage({
  externalSearch,
  onNavigate,
}: {
  externalSearch: string;
  onNavigate: (page: PageId) => void;
}) {
  const [activeTab, setActiveTab] = useState<AssignmentsTab>('overview');

  // Shared filters
  const [execFilter, setExecFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [convertedFilter, setConvertedFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Dashboard & Executive Summary state
  const [dashboard, setDashboard] = useState<AssignmentDashboardStats | null>(null);
  const [summaryRows, setSummaryRows] = useState<ExecutiveAssignmentSummary[]>([]);
  const [summaryTotals, setSummaryTotals] = useState({
    assignedLeads: 0,
    convertedLeads: 0,
    totalLeadValue: 0,
    convertedDealValue: 0,
  });
  const [executives, setExecutives] = useState<AssignableUser[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Employee-wise Lead Details state
  const [selectedExecId, setSelectedExecId] = useState<string>('');
  const [selectedExecInfo, setSelectedExecInfo] = useState<{
    user_id: string;
    employee_code: string;
    full_name: string;
    email: string;
    department: string;
    designation: string;
    employment_status: string;
    avatar_color: string;
  } | null>(null);
  const [empLeads, setEmpLeads] = useState<EmployeeLeadItem[]>([]);
  const [empTotal, setEmpTotal] = useState(0);
  const [empPage, setEmpPage] = useState(1);
  const [empTotalPages, setEmpTotalPages] = useState(1);
  const [empSearch, setEmpSearch] = useState('');
  const [empFollowUp, setEmpFollowUp] = useState('All');
  const [empSortBy, setEmpSortBy] = useState('assigned_at');
  const [empSortDir, setEmpSortDir] = useState<'asc' | 'desc'>('desc');
  const [loadingEmpLeads, setLoadingEmpLeads] = useState(false);

  // Assignment History & Reports state
  const [historyItems, setHistoryItems] = useState<AssignmentReportEntry[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Quick Reassign Modal state
  const [reassignLead, setReassignLead] = useState<EmployeeLeadItem | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reassignSaving, setReassignSaving] = useState(false);

  useEffect(() => {
    if (externalSearch !== empSearch) {
      setEmpSearch(externalSearch);
      setEmpPage(1);
    }
  }, [externalSearch]);

  const buildSharedQuery = () => {
    const qs = new URLSearchParams();
    if (statusFilter !== 'All') qs.set('status', statusFilter);
    if (assignmentStatusFilter !== 'All') qs.set('assignmentStatus', assignmentStatusFilter);
    if (sourceFilter !== 'All') qs.set('source', sourceFilter);
    if (convertedFilter !== 'All') qs.set('converted', convertedFilter);
    if (dateFrom) qs.set('dateFrom', dateFrom);
    if (dateTo) qs.set('dateTo', dateTo);
    return qs;
  };

  const loadOverviewData = async () => {
    setLoadingOverview(true);
    try {
      const qs = buildSharedQuery();
      const [dashRes, summaryRes, execsRes] = await Promise.all([
        apiFetch<AssignmentDashboardStats>(`/leads/assignment-dashboard?${qs.toString()}`),
        apiFetch<{
          items: ExecutiveAssignmentSummary[];
          totals: {
            assignedLeads: number;
            convertedLeads: number;
            totalLeadValue: number;
            convertedDealValue: number;
          };
        }>(`/leads/assignment-summary?${qs.toString()}`),
        apiFetch<{ items: AssignableUser[] }>('/leads/assignable-executives'),
      ]);
      setDashboard(dashRes);
      setSummaryRows(summaryRes.items || []);
      setSummaryTotals(
        summaryRes.totals || {
          assignedLeads: 0,
          convertedLeads: 0,
          totalLeadValue: 0,
          convertedDealValue: 0,
        }
      );
      setExecutives(execsRes.items || []);
      if (!selectedExecId && (summaryRes.items?.length || execsRes.items?.length)) {
        setSelectedExecId(summaryRes.items?.[0]?.user_id || execsRes.items?.[0]?.id || '');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load lead assignment analytics.');
    } finally {
      setLoadingOverview(false);
    }
  };

  const loadEmployeeLeads = async (execIdToLoad = selectedExecId) => {
    if (!execIdToLoad) return;
    setLoadingEmpLeads(true);
    try {
      const qs = buildSharedQuery();
      qs.set('page', String(empPage));
      qs.set('limit', '12');
      qs.set('sortBy', empSortBy);
      qs.set('sortDir', empSortDir);
      if (empSearch.trim()) qs.set('search', empSearch.trim());
      if (empFollowUp !== 'All') qs.set('followUp', empFollowUp);

      const res = await apiFetch<{
        executive: typeof selectedExecInfo;
        items: EmployeeLeadItem[];
        total: number;
        totalPages: number;
      }>(`/leads/employee/${execIdToLoad}?${qs.toString()}`);
      setSelectedExecInfo(res.executive || null);
      setEmpLeads(res.items || []);
      setEmpTotal(res.total || 0);
      setEmpTotalPages(res.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load employee assigned leads.');
    } finally {
      setLoadingEmpLeads(false);
    }
  };

  const loadAssignmentHistory = async () => {
    setLoadingHistory(true);
    try {
      const qs = buildSharedQuery();
      qs.set('page', String(historyPage));
      qs.set('limit', '15');
      if (execFilter !== 'All') qs.set('salesExecutive', execFilter);

      const res = await apiFetch<{
        items: AssignmentReportEntry[];
        total: number;
        totalPages: number;
      }>(`/leads/assignment-reports?${qs.toString()}`);
      setHistoryItems(res.items || []);
      setHistoryTotal(res.total || 0);
      setHistoryTotalPages(res.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load assignment history.');
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadOverviewData();
  }, [statusFilter, assignmentStatusFilter, sourceFilter, convertedFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (activeTab === 'employee-leads' && selectedExecId) {
      loadEmployeeLeads(selectedExecId);
    }
  }, [
    activeTab,
    selectedExecId,
    empPage,
    empSearch,
    empFollowUp,
    empSortBy,
    empSortDir,
    statusFilter,
    assignmentStatusFilter,
    sourceFilter,
    convertedFilter,
    dateFrom,
    dateTo,
  ]);

  useEffect(() => {
    if (activeTab === 'history') {
      loadAssignmentHistory();
    }
  }, [
    activeTab,
    historyPage,
    execFilter,
    statusFilter,
    assignmentStatusFilter,
    sourceFilter,
    convertedFilter,
    dateFrom,
    dateTo,
  ]);

  const filteredSummaryRows = useMemo(() => {
    if (execFilter === 'All') return summaryRows;
    return summaryRows.filter((row) => row.user_id === execFilter);
  }, [summaryRows, execFilter]);

  const chartData = useMemo(
    () =>
      filteredSummaryRows.map((row) => ({
        name: row.first_name || row.full_name,
        fullName: row.full_name,
        'Lead Value (INR)': row.total_lead_value,
        'Converted Deal Value (INR)': row.converted_deal_value,
        conversionRate: row.conversion_rate,
      })),
    [filteredSummaryRows]
  );

  const hasActiveFilters = Boolean(
    execFilter !== 'All' ||
      statusFilter !== 'All' ||
      assignmentStatusFilter !== 'All' ||
      sourceFilter !== 'All' ||
      convertedFilter !== 'All' ||
      dateFrom ||
      dateTo
  );

  const resetAllFilters = () => {
    setExecFilter('All');
    setStatusFilter('All');
    setAssignmentStatusFilter('All');
    setSourceFilter('All');
    setConvertedFilter('All');
    setDateFrom('');
    setDateTo('');
    setEmpSearch('');
    setEmpFollowUp('All');
    setEmpPage(1);
    setHistoryPage(1);
  };

  const handleOpenExecutiveDetail = (userId: string) => {
    setSelectedExecId(userId);
    setEmpPage(1);
    setActiveTab('employee-leads');
  };

  const handleQuickReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignLead || !reassignTargetId) return;
    setReassignSaving(true);
    try {
      await apiFetch(`/leads/${reassignLead.id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          assignedTo: reassignTargetId,
          reason: reassignReason.trim() || 'Rebalanced from Lead Assignments console',
        }),
      });
      toast.success(`Reassigned ${reassignLead.lead_code} successfully.`);
      setReassignLead(null);
      setReassignReason('');
      loadOverviewData();
      loadEmployeeLeads(selectedExecId);
      if (activeTab === 'history') loadAssignmentHistory();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to reassign lead.');
    } finally {
      setReassignSaving(false);
    }
  };

  const handleExportEmployeeCsv = () => {
    if (!selectedExecId) return;
    const qs = buildSharedQuery();
    const safeName = (selectedExecInfo?.employee_code || 'executive').toLowerCase();
    downloadCsv(
      `/leads/employee/${selectedExecId}/export?${qs.toString()}`,
      `sosapient_assigned_leads_${safeName}.csv`
    ).catch((e) => toast.error(e.message || 'CSV export failed.'));
  };

  const kpiCards = [
    {
      label: 'Total Leads',
      value: dashboard?.totalLeads ?? 0,
      sub: `${formatCurrency(dashboard?.totalLeadValue ?? 0)} total value`,
      icon: Zap,
      accent: 'text-[#635BDB] dark:text-[#A5B4FC]',
      bg: 'bg-[#635BDB]/10 dark:bg-[#635BDB]/20',
    },
    {
      label: 'Assigned Leads',
      value: dashboard?.assignedLeads ?? 0,
      sub: `${formatCurrency(dashboard?.assignedLeadValue ?? 0)} assigned`,
      icon: UserCheck,
      accent: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    },
    {
      label: 'Unassigned Leads',
      value: dashboard?.unassignedLeads ?? 0,
      sub:
        (dashboard?.unassignedLeads ?? 0) > 0
          ? 'Ready to assign from Leads'
          : 'All leads assigned',
      icon: Clock,
      accent: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-500/10 dark:bg-amber-500/15',
    },
    {
      label: 'Sales Executives',
      value: dashboard?.totalSalesExecutives ?? 0,
      sub: `${dashboard?.reassignedLeads ?? 0} leads reassigned`,
      icon: Users,
      accent: 'text-sky-600 dark:text-sky-400',
      bg: 'bg-sky-500/10 dark:bg-sky-500/15',
    },
    {
      label: 'Converted to Deals',
      value: dashboard?.convertedLeads ?? 0,
      sub: `${formatCurrency(dashboard?.convertedDealValue ?? 0)} · ${dashboard?.conversionRate ?? 0}%`,
      icon: CheckCircle2,
      accent: 'text-teal-600 dark:text-teal-400',
      bg: 'bg-teal-500/10 dark:bg-teal-500/15',
    },
    {
      label: 'Leads in Progress',
      value: dashboard?.inProgressLeads ?? 0,
      sub: `${dashboard?.newLeads ?? 0} new awaiting touch`,
      icon: BarChart3,
      accent: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-500/10 dark:bg-indigo-500/15',
    },
    {
      label: 'Leads Lost',
      value: dashboard?.lostLeads ?? 0,
      sub: 'Closed lost in filtered scope',
      icon: XCircle,
      accent: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-500/10 dark:bg-rose-500/15',
    },
    {
      label: 'Pending Follow-ups',
      value: dashboard?.pendingFollowUps ?? 0,
      sub: 'Scheduled / due actions',
      icon: History,
      accent: 'text-orange-600 dark:text-orange-400',
      bg: 'bg-orange-500/10 dark:bg-orange-500/15',
    },
  ];

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Lead Assignments"
        count={dashboard?.assignedLeads ?? 0}
        countLabel="assigned leads"
        subtitle="Track Sales Executive workload, employee-wise lead conversion in INR, response efficiency, and complete reassignment history."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                loadOverviewData();
                if (activeTab === 'employee-leads' && selectedExecId) {
                  loadEmployeeLeads(selectedExecId);
                }
                if (activeTab === 'history') loadAssignmentHistory();
              }}
              className={CRM_BTN_SECONDARY}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className={CRM_BTN_PRIMARY}
            >
              <span>Bulk Assign in Leads</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />

      {/* 8-Card Assignment Dashboard */}
      <section
        aria-label="Lead assignment KPI summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3.5 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {card.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {card.sub}
                </p>
              </div>
              <span
                className={`h-9 w-9 rounded-lg inline-flex items-center justify-center shrink-0 ${card.bg} ${card.accent}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          );
        })}
      </section>

      {/* Global Assignment Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 flex flex-wrap items-center gap-2.5">
        <select
          value={execFilter}
          onChange={(e) => {
            setExecFilter(e.target.value);
            setHistoryPage(1);
          }}
          aria-label="Filter by Sales Executive"
          className={CRM_SELECT}
        >
          <option value="All">All Sales Executives</option>
          {executives.map((exec) => (
            <option key={exec.id} value={exec.id}>
              {exec.first_name} {exec.last_name}
              {exec.employee_code ? ` (${exec.employee_code})` : ''}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setEmpPage(1);
            setHistoryPage(1);
          }}
          aria-label="Filter by lead status"
          className={CRM_SELECT}
        >
          {LEAD_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st === 'All' ? 'All Lead Statuses' : st}
            </option>
          ))}
        </select>

        <select
          value={assignmentStatusFilter}
          onChange={(e) => {
            setAssignmentStatusFilter(e.target.value);
            setEmpPage(1);
            setHistoryPage(1);
          }}
          aria-label="Filter by assignment status"
          className={CRM_SELECT}
        >
          <option value="All">All Assignment States</option>
          <option value="UNASSIGNED">Unassigned</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="REASSIGNED">Reassigned</option>
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setEmpPage(1);
            setHistoryPage(1);
          }}
          aria-label="Filter by lead source"
          className={CRM_SELECT}
        >
          <option value="All">All Sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={convertedFilter}
          onChange={(e) => {
            setConvertedFilter(e.target.value);
            setEmpPage(1);
            setHistoryPage(1);
          }}
          aria-label="Filter by deal conversion status"
          className={CRM_SELECT}
        >
          <option value="All">All Conversion States</option>
          <option value="converted">Converted to Deal</option>
          <option value="open">Not Converted</option>
        </select>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setEmpPage(1);
              setHistoryPage(1);
            }}
            aria-label="Assigned date from"
            className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          <span>to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setEmpPage(1);
              setHistoryPage(1);
            }}
            aria-label="Assigned date to"
            className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline ml-auto"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Section View Tabs */}
      <ViewTabsBar
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as AssignmentsTab)}
        tabs={[
          {
            id: 'overview',
            label: 'Sales Executive Overview',
            count: filteredSummaryRows.length,
          },
          {
            id: 'employee-leads',
            label: 'Employee-wise Lead Details',
            count: empTotal || undefined,
          },
          {
            id: 'history',
            label: 'Assignment History & Audit',
            count: historyTotal || undefined,
          },
          {
            id: 'analytics',
            label: 'Conversion & Value Analytics',
          },
        ]}
      />

      {/* TAB 1: SALES EXECUTIVE OVERVIEW TABLE */}
      {activeTab === 'overview' && (
        <>
          {loadingOverview ? (
            <DataTableShell>
              <SkeletonRows rows={5} />
            </DataTableShell>
          ) : filteredSummaryRows.length === 0 ? (
            <EmptyState
              title="No active Sales Executives found"
              description="Active Sales Executives in your scope will appear here with live assigned lead metrics."
            />
          ) : (
            <DataTableShell>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Sales Executive</th>
                    <th className="py-3 px-3">Dept &amp; Role</th>
                    <th className="py-3 px-3 text-right">Assigned</th>
                    <th className="py-3 px-3 text-right">New</th>
                    <th className="py-3 px-3 text-right">Contacted</th>
                    <th className="py-3 px-3 text-right">Qualified</th>
                    <th className="py-3 px-3 text-right">In Prog.</th>
                    <th className="py-3 px-3 text-right">Converted</th>
                    <th className="py-3 px-3 text-right">Lost</th>
                    <th className="py-3 px-3 text-right">Follow-ups</th>
                    <th className="py-3 px-3 text-right">Conv. Rate</th>
                    <th className="py-3 px-3 text-right">Avg Resp.</th>
                    <th className="py-3 px-3 text-right">Lead Value (INR)</th>
                    <th className="py-3 px-3 text-right">Converted (INR)</th>
                    <th className="py-3 px-3">Last Activity</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredSummaryRows.map((row) => (
                    <tr
                      key={row.user_id}
                      onClick={() => handleOpenExecutiveDetail(row.user_id)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={row.full_name} color={row.avatar_color} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {row.full_name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {row.employee_code} ·{' '}
                              <span className="text-emerald-600 dark:text-emerald-400 font-sans">
                                {row.employment_status}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {row.designation}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.department}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {row.total_assigned}
                        </span>
                        <p className="text-[10px] text-slate-400">
                          {row.historical_assignments_received} hist · {row.reassigned_away_count} moved
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.new_leads}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                        {row.contacted_leads}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-teal-700 dark:text-teal-400">
                        {row.qualified_leads}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {row.in_progress_leads}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        {row.converted_leads}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-700 dark:text-rose-400">
                        {row.lost_leads}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {row.pending_follow_ups}
                        </span>
                        <p className="text-[10px] text-slate-400">
                          {row.follow_up_completion_rate}% done
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="font-mono tabular-nums font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                          {row.conversion_rate}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {row.avg_response_hours !== null ? `${row.avg_response_hours}h` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(row.total_lead_value)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(row.converted_deal_value)}
                      </td>
                      <td className="py-3 px-3 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {row.last_activity_at ? formatDateTime(row.last_activity_at) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenExecutiveDetail(row.user_id);
                          }}
                          className="inline-flex items-center gap-1 text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-semibold whitespace-nowrap"
                        >
                          <span>Leads</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <td colSpan={2} className="py-3 px-4">
                      Team Total ({filteredSummaryRows.length} Sales Executives)
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {summaryTotals.assignedLeads}
                    </td>
                    <td colSpan={4} />
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {summaryTotals.convertedLeads}
                    </td>
                    <td colSpan={4} />
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(summaryTotals.totalLeadValue)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatCurrency(summaryTotals.convertedDealValue)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </DataTableShell>
          )}
        </>
      )}

      {/* TAB 2: EMPLOYEE-WISE LEAD DETAILS */}
      {activeTab === 'employee-leads' && (
        <div className="space-y-4">
          {/* Executive Selector Header */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              {selectedExecInfo && (
                <Avatar
                  name={selectedExecInfo.full_name}
                  color={selectedExecInfo.avatar_color}
                  size="md"
                />
              )}
              <div className="min-w-0">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Inspect Sales Executive
                </label>
                <select
                  value={selectedExecId}
                  onChange={(e) => {
                    setSelectedExecId(e.target.value);
                    setEmpPage(1);
                  }}
                  aria-label="Select Sales Executive to inspect leads"
                  className="mt-0.5 h-9 px-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {executives.map((exec) => (
                    <option key={exec.id} value={exec.id}>
                      {exec.first_name} {exec.last_name}
                      {exec.employee_code ? ` · ${exec.employee_code}` : ''} (
                      {exec.assigned_lead_count ?? 0} assigned)
                    </option>
                  ))}
                </select>
                {selectedExecInfo && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {selectedExecInfo.designation} · {selectedExecInfo.department} ·{' '}
                    {selectedExecInfo.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!selectedExecId}
                onClick={handleExportEmployeeCsv}
                className={CRM_BTN_SECONDARY}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Executive Leads (CSV)</span>
              </button>
            </div>
          </div>

          <FilterToolbar
            search={empSearch}
            onSearchChange={(val) => {
              setEmpSearch(val);
              setEmpPage(1);
            }}
            searchPlaceholder="Search this executive's leads by name, company, email, phone, or ID..."
            hasActiveFilters={Boolean(empSearch.trim() || empFollowUp !== 'All')}
            onResetFilters={() => {
              setEmpSearch('');
              setEmpFollowUp('All');
              setEmpPage(1);
            }}
          >
            <select
              value={empFollowUp}
              onChange={(e) => {
                setEmpFollowUp(e.target.value);
                setEmpPage(1);
              }}
              aria-label="Filter by follow-up status"
              className={CRM_SELECT}
            >
              <option value="All">All Follow-up States</option>
              <option value="pending">Pending Follow-up</option>
              <option value="overdue">Overdue Follow-up</option>
              <option value="none">No Follow-up Set</option>
            </select>
            <select
              value={`${empSortBy}:${empSortDir}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(':');
                setEmpSortBy(col);
                setEmpSortDir(dir as 'asc' | 'desc');
                setEmpPage(1);
              }}
              aria-label="Sort employee leads"
              className={CRM_SELECT}
            >
              <option value="assigned_at:desc">Newest Assigned</option>
              <option value="assigned_at:asc">Oldest Assigned</option>
              <option value="estimated_budget:desc">Highest Lead Value (INR)</option>
              <option value="estimated_budget:asc">Lowest Lead Value (INR)</option>
              <option value="lead_score:desc">Highest Lead Score</option>
              <option value="next_follow_up_date:asc">Soonest Follow-up</option>
            </select>
          </FilterToolbar>

          {loadingEmpLeads ? (
            <DataTableShell>
              <SkeletonRows rows={6} />
            </DataTableShell>
          ) : empLeads.length === 0 ? (
            <EmptyState
              title="No assigned leads match these filters"
              description="Try clearing search/status filters or assign new leads to this Sales Executive from the Leads module."
            />
          ) : (
            <DataTableShell
              footer={
                <TablePagination
                  page={empPage}
                  totalPages={empTotalPages}
                  total={empTotal}
                  pageSize={12}
                  onPageChange={setEmpPage}
                />
              }
            >
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Lead &amp; Company</th>
                    <th className="py-3 px-3">Contact &amp; Source</th>
                    <th className="py-3 px-3 text-right">Lead Value (INR)</th>
                    <th className="py-3 px-3">Lead Status</th>
                    <th className="py-3 px-3">Assigned Date</th>
                    <th className="py-3 px-3">Last Activity</th>
                    <th className="py-3 px-3">Next Follow-up</th>
                    <th className="py-3 px-3">Deal Conversion</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {empLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {lead.full_name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {lead.company_name} · <span className="font-mono">{lead.lead_code}</span>
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                          {lead.email}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {lead.phone || '—'} · {lead.lead_source}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(lead.estimated_budget)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          <StatusLabel status={lead.lead_status} />
                          <p className="text-[10px] text-slate-400">{lead.assignment_status}</p>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {formatDateTime(lead.assigned_at)}
                        </p>
                        {lead.assigned_by_name && (
                          <p className="text-[10px] text-slate-400">By {lead.assigned_by_name}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {lead.last_activity_at ? formatDateTime(lead.last_activity_at) : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {lead.next_follow_up_date ? formatShortDate(lead.next_follow_up_date) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        {lead.converted_deal ? (
                          <div>
                            <p className="font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {lead.converted_deal.deal_code} ·{' '}
                              {formatCurrency(lead.converted_deal.deal_value)}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {lead.converted_deal.pipeline_stage}
                            </p>
                          </div>
                        ) : lead.is_converted ? (
                          <StatusLabel status="Converted" />
                        ) : (
                          <span className="text-slate-400">Not Converted</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setReassignLead(lead);
                            setReassignTargetId(
                              executives.find((e) => e.id !== selectedExecId)?.id || ''
                            );
                            setReassignReason('');
                          }}
                          className="inline-flex items-center gap-1 text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium whitespace-nowrap"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Reassign</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableShell>
          )}
        </div>
      )}

      {/* TAB 3: ASSIGNMENT HISTORY & AUDIT REPORTS */}
      {activeTab === 'history' && (
        <>
          {loadingHistory ? (
            <DataTableShell>
              <SkeletonRows rows={6} />
            </DataTableShell>
          ) : historyItems.length === 0 ? (
            <EmptyState
              title="No assignment history found"
              description="Lead assignment and reassignment events matching your active filters will appear here."
            />
          ) : (
            <DataTableShell
              footer={
                <TablePagination
                  page={historyPage}
                  totalPages={historyTotalPages}
                  total={historyTotal}
                  pageSize={15}
                  onPageChange={setHistoryPage}
                />
              }
            >
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Lead</th>
                    <th className="py-3 px-3">Action</th>
                    <th className="py-3 px-3">Previous Assignee</th>
                    <th className="py-3 px-3">New Assignee</th>
                    <th className="py-3 px-3">Assigned By</th>
                    <th className="py-3 px-3">Date &amp; Time</th>
                    <th className="py-3 px-3">Reason</th>
                    <th className="py-3 px-3 text-right">Lead Value (INR)</th>
                    <th className="py-3 px-4">Current Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {historyItems.map((h) => (
                    <tr
                      key={h.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {h.lead_name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {h.company_name} · <span className="font-mono">{h.lead_code}</span>
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <StatusLabel status={h.action_type} />
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                        {h.previous_owner_name || 'Unassigned'}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={h.new_owner_name} color={h.new_owner_color} size="xs" />
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {h.new_owner_name}
                            </p>
                            {h.is_current_owner && (
                              <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                Current Owner
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-slate-800 dark:text-slate-200">{h.reassigned_by_name}</p>
                        {h.reassigned_by_role && (
                          <p className="text-[10px] text-slate-400">{h.reassigned_by_role}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDateTime(h.reassigned_at)}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                        {h.reason || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(h.estimated_budget)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel status={h.lead_status || 'New'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableShell>
          )}
        </>
      )}

      {/* TAB 4: CONVERSION & VALUE ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                Employee-wise Pipeline vs. Converted Deal Value (INR)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live MongoDB aggregation of assigned lead budget compared against converted deal revenue.
              </p>
            </div>
            {chartData.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-400">
                No Sales Executive data available for the active filters.
              </p>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 16, left: 12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.5} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => formatCurrency(Number(v), true)}
                    />
                    <Tooltip
                      formatter={(val: any) => formatCurrency(Number(val))}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="Lead Value (INR)"
                      fill="#635BDB"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                    <Bar
                      dataKey="Converted Deal Value (INR)"
                      fill="#10B981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div>
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                Conversion Efficiency Leaderboard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ranked by conversion percentage and follow-up execution.
              </p>
            </div>
            <div className="space-y-3.5">
              {[...filteredSummaryRows]
                .sort((a, b) => b.conversion_rate - a.conversion_rate)
                .map((row) => (
                  <div key={row.user_id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={row.full_name} color={row.avatar_color} size="xs" />
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {row.full_name}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[#635BDB] dark:text-[#A5B4FC]">
                        {row.conversion_rate}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#635BDB]"
                        style={{ width: `${Math.min(100, Math.max(4, row.conversion_rate))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {row.converted_leads}/{row.total_assigned} converted
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(row.converted_deal_value)}
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Inline Quick Reassign Modal */}
      <Modal
        open={Boolean(reassignLead)}
        onClose={() => !reassignSaving && setReassignLead(null)}
        title="Reassign Lead"
        subtitle={
          reassignLead
            ? `${reassignLead.full_name} · ${reassignLead.company_name} (${reassignLead.lead_code})`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleQuickReassign} className="space-y-4">
          <div>
            <label className={CRM_LABEL}>New Active Sales Executive *</label>
            <select
              required
              value={reassignTargetId}
              onChange={(e) => setReassignTargetId(e.target.value)}
              className={`${CRM_SELECT} w-full`}
            >
              <option value="">Choose an active Sales Executive...</option>
              {executives.map((exec) => (
                <option key={exec.id} value={exec.id}>
                  {exec.first_name} {exec.last_name}
                  {exec.employee_code ? ` · ${exec.employee_code}` : ''} ({exec.assigned_lead_count ?? 0}{' '}
                  leads)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={CRM_LABEL}>Reason for Reassignment</label>
            <input
              type="text"
              value={reassignReason}
              onChange={(e) => setReassignReason(e.target.value)}
              placeholder="e.g., Balancing active follow-up workload"
              className={CRM_INPUT}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={reassignSaving}
              onClick={() => setReassignLead(null)}
              className={CRM_BTN_SECONDARY}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reassignSaving || !reassignTargetId}
              className={CRM_BTN_PRIMARY}
            >
              {reassignSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Confirm Reassignment</span>
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
