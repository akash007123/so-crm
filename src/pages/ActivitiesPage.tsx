import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, List, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  CRM_TEXTAREA,
  DataTableShell,
  FilterToolbar,
  FormSection,
  ModuleHeader,
  SummaryRibbon,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  EmptyState,
  formatShortDate,
  Modal,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import type { Activity } from '../types/crm';

const ACTIVITY_TYPES: Activity['activity_type'][] = [
  'Phone Call',
  'Email',
  'WhatsApp',
  'Meeting',
  'Demo',
  'Follow-up',
  'Customer Visit',
  'Internal Note',
  'Task',
];

type DateRangePreset = 'all' | 'today' | 'last7' | 'next7' | 'last30' | 'this_month' | 'custom';

function toIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPresetBounds(preset: DateRangePreset): { startDate: string; endDate: string } {
  const now = new Date();
  const today = toIsoDate(now);
  if (preset === 'today') {
    return { startDate: today, endDate: today };
  }
  if (preset === 'last7') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { startDate: toIsoDate(start), endDate: today };
  }
  if (preset === 'next7') {
    const end = new Date(now);
    end.setDate(end.getDate() + 6);
    return { startDate: today, endDate: toIsoDate(end) };
  }
  if (preset === 'last30') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { startDate: toIsoDate(start), endDate: today };
  }
  if (preset === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
  }
  return { startDate: '', endDate: '' };
}

export function ActivitiesPage({ openCreateSignal }: { openCreateSignal: number }) {
  const { user, assignableUsers, hasPermission } = useAuth();
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    activity_type: 'Follow-up' as Activity['activity_type'],
    title: '',
    description: '',
    due_date: new Date().toISOString().slice(0, 10),
    priority: 'Medium' as Activity['priority'],
    assigned_to: user?.id || '',
  });

  useEffect(() => {
    if (openCreateSignal > 0 && hasPermission('activities:create')) {
      setModalOpen(true);
    }
  }, [openCreateSignal]);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusFilter, type: typeFilter });
      if (search.trim()) qs.set('search', search.trim());
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await apiFetch<{ items: Activity[] }>(`/activities?${qs.toString()}`);
      setItems(res.items || []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load activities.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, typeFilter, search, startDate, endDate]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/activities', { method: 'POST', body: JSON.stringify(form) });
      toast.success('Activity scheduled.');
      setModalOpen(false);
      setForm({ ...form, title: '', description: '' });
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to schedule activity.');
    }
  };

  const markComplete = async (act: Activity) => {
    try {
      const next = act.status === 'Completed' ? 'Scheduled' : 'Completed';
      await apiFetch(`/activities/${act.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      toast.success(`Activity marked ${next}.`);
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Update failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/activities/${id}`, { method: 'DELETE' });
      toast.success('Activity deleted.');
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed.');
    }
  };

  const groupedByDate = items.reduce<Record<string, Activity[]>>((acc, item) => {
    const key = item.due_date?.slice(0, 10) || 'Unscheduled';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
  const sortedDates = Object.keys(groupedByDate).sort();

  const scheduledCount = items.filter((i) => i.status === 'Scheduled').length;
  const overdueCount = items.filter((i) => i.status === 'Overdue').length;
  const completedCount = items.filter((i) => i.status === 'Completed').length;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Activities & Follow-ups"
        count={items.length}
        countLabel={items.length === 1 ? 'activity' : 'activities'}
        subtitle="Track calls, demos, meetings, and overdue customer follow-ups across your team."
        actions={
          <>
            <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-[#111827] text-[#635BDB] dark:text-[#A5B4FC] font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Schedule</span>
              </button>
            </div>
            {hasPermission('activities:create') && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className={CRM_BTN_PRIMARY}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Activity</span>
              </button>
            )}
          </>
        }
      />

      <SummaryRibbon
        items={[
          { label: 'Total in View', value: items.length, subtext: 'Matching current filter' },
          { label: 'Scheduled', value: scheduledCount, subtext: 'Upcoming touchpoints', tone: 'brand' },
          { label: 'Overdue', value: overdueCount, subtext: 'Needs immediate action', tone: 'rose' },
          { label: 'Completed', value: completedCount, subtext: 'Logged as done', tone: 'emerald' },
        ]}
      />

      <ViewTabsBar
        activeId={statusFilter}
        onChange={setStatusFilter}
        tabs={['All', 'Scheduled', 'Overdue', 'Completed'].map((st) => ({
          id: st,
          label: st === 'All' ? 'All Activities' : st,
        }))}
      />

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search subject, notes, or outcome..."
        hasActiveFilters={
          statusFilter !== 'All' ||
          typeFilter !== 'All' ||
          Boolean(search.trim()) ||
          Boolean(startDate) ||
          Boolean(endDate)
        }
        onResetFilters={() => {
          setStatusFilter('All');
          setTypeFilter('All');
          setSearch('');
          setDatePreset('all');
          setStartDate('');
          setEndDate('');
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by activity type"
            className={CRM_SELECT}
          >
            <option value="All">All Activity Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={datePreset}
            onChange={(e) => {
              const next = e.target.value as DateRangePreset;
              setDatePreset(next);
              if (next !== 'custom') {
                const bounds = getPresetBounds(next);
                setStartDate(bounds.startDate);
                setEndDate(bounds.endDate);
              }
            }}
            aria-label="Filter by date range preset"
            className={CRM_SELECT}
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="last7">Last 7 Days</option>
            <option value="next7">Next 7 Days</option>
            <option value="last30">Last 30 Days</option>
            <option value="this_month">This Month</option>
            <option value="custom">Custom Range</option>
          </select>

          <div className="flex items-center gap-1.5">
            <label htmlFor="activity-start-date" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              From
            </label>
            <input
              id="activity-start-date"
              type="date"
              aria-label="Activity start due date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => {
                setDatePreset('custom');
                setStartDate(e.target.value);
              }}
              className="h-9 px-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#635BDB]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="activity-end-date" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              To
            </label>
            <input
              id="activity-end-date"
              type="date"
              aria-label="Activity end due date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setDatePreset('custom');
                setEndDate(e.target.value);
              }}
              className="h-9 px-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#635BDB]"
            />
          </div>

          <button
            type="button"
            aria-pressed={statusFilter === 'Overdue' && typeFilter === 'Follow-up'}
            onClick={() => {
              if (statusFilter === 'Overdue' && typeFilter === 'Follow-up') {
                setStatusFilter('All');
                setTypeFilter('All');
              } else {
                setStatusFilter('Overdue');
                setTypeFilter('Follow-up');
              }
            }}
            className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === 'Overdue' && typeFilter === 'Follow-up'
                ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            Overdue Follow-ups
          </button>

          <button
            type="button"
            aria-pressed={statusFilter === 'Completed' && typeFilter === 'Phone Call'}
            onClick={() => {
              if (statusFilter === 'Completed' && typeFilter === 'Phone Call') {
                setStatusFilter('All');
                setTypeFilter('All');
              } else {
                setStatusFilter('Completed');
                setTypeFilter('Phone Call');
              }
            }}
            className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === 'Completed' && typeFilter === 'Phone Call'
                ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            Completed Calls
          </button>
        </div>
      </FilterToolbar>

      {loading ? (
        <DataTableShell>
          <SkeletonRows rows={6} />
        </DataTableShell>
      ) : items.length === 0 ? (
        <EmptyState
          title="No activities scheduled"
          description="Schedule a call, meeting, demo, or follow-up reminder to keep deals moving."
          actionLabel={hasPermission('activities:create') ? 'Schedule Activity' : undefined}
          onAction={() => setModalOpen(true)}
        />
      ) : viewMode === 'list' ? (
        <DataTableShell>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 pl-4 pr-2 w-10">Done</th>
                <th className="py-3 px-4">Subject &amp; Context</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4 text-right">Due Date</th>
                {hasPermission('activities:delete') && (
                  <th className="py-3 px-4 text-right w-14">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {items.map((act) => (
                <tr
                  key={act.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 pl-4 pr-2">
                    <button
                      type="button"
                      onClick={() => markComplete(act)}
                      className={`transition-colors ${
                        act.status === 'Completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-300 hover:text-[#635BDB] dark:text-slate-600'
                      }`}
                      aria-label={`Mark ${act.title} as ${act.status === 'Completed' ? 'scheduled' : 'completed'}`}
                    >
                      <CheckCircle2 className="h-5 w-5" />
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <p
                      className={`font-semibold ${
                        act.status === 'Completed'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {act.title}
                    </p>
                    {act.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {act.description}
                      </p>
                    )}
                    {(act.lead_company || act.deal_title) && (
                      <p className="text-[11px] text-[#635BDB] dark:text-[#A5B4FC] mt-0.5">
                        {[act.lead_company, act.deal_title].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {act.activity_type}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={act.priority || 'Medium'} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={act.status} />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={act.owner_name || 'U'} color={act.owner_color} size="xs" />
                      <span className="text-slate-700 dark:text-slate-300 truncate max-w-[110px]">
                        {act.owner_name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatShortDate(act.due_date)}
                  </td>
                  {hasPermission('activities:delete') && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(act.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        aria-label="Delete activity"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sortedDates.map((dateStr) => (
            <div
              key={dateStr}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-xs font-display font-bold text-slate-900 dark:text-slate-100">
                  {formatShortDate(dateStr)}
                </h3>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {groupedByDate[dateStr].length} item(s)
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {groupedByDate[dateStr].map((act) => (
                  <div key={act.id} className="px-4 py-3 text-xs flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => markComplete(act)}
                        className={`mt-0.5 shrink-0 ${
                          act.status === 'Completed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 hover:text-[#635BDB] dark:text-slate-600'
                        }`}
                        aria-label="Toggle completed"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`font-semibold ${
                            act.status === 'Completed'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {act.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {act.activity_type} · {act.owner_name}
                        </p>
                      </div>
                    </div>
                    <StatusLabel status={act.status} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Activity / Follow-up"
        subtitle="Create a tracked call, demo, meeting, or reminder."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-5">
          <FormSection title="Activity Details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>Activity Type</label>
                <select
                  value={form.activity_type}
                  onChange={(e) => setForm({ ...form, activity_type: e.target.value as any })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Due Date *</label>
                <input
                  type="date"
                  required
                  value={form.due_date}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={CRM_LABEL}>Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Executive pricing review call"
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as any })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {['Low', 'Medium', 'High', 'Urgent'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              {assignableUsers.length > 1 && (
                <div>
                  <label className={CRM_LABEL}>Assign To</label>
                  <select
                    value={form.assigned_to}
                    onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                    className={`${CRM_SELECT} w-full`}
                  >
                    {assignableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.first_name} {u.last_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className={CRM_LABEL}>Notes</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={CRM_TEXTAREA}
                />
              </div>
            </div>
          </FormSection>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={CRM_BTN_PRIMARY}>
              Schedule Activity
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
