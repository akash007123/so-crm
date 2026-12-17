import React, { useEffect, useState } from 'react';
import { Briefcase, Download, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadCsv } from '../api/client';
import {
  CRM_BTN_DANGER,
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  CRM_TEXTAREA,
  DataTableShell,
  FilterToolbar,
  FormSection,
  InfoField,
  InfoSection,
  ModuleHeader,
  RecordDetailBanner,
  SummaryRibbon,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  Drawer,
  EmptyState,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  Modal,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import type { Deal, DealStage } from '../types/crm';

const STAGES: DealStage[] = [
  'Qualification',
  'Needs Analysis',
  'Proposal',
  'Negotiation',
  'Contract Sent',
  'Closed Won',
  'Closed Lost',
];

const EMPTY_DEAL = {
  deal_title: '',
  company_name: '',
  contact_person: '',
  deal_value: 35000,
  pipeline_stage: 'Qualification' as DealStage,
  health_status: 'On Track' as 'On Track' | 'Need Attention' | 'At Risk',
  probability: 25,
  expected_closing_date: '',
  assigned_to: '',
  product_service: '',
  priority: 'Medium' as 'Low' | 'Medium' | 'High' | 'Urgent',
  description: '',
};

export function DealsPage({
  externalSearch,
  openCreateSignal,
}: {
  externalSearch: string;
  openCreateSignal: number;
}) {
  const { user, assignableUsers, hasPermission } = useAuth();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [form, setForm] = useState({ ...EMPTY_DEAL });
  const [detail, setDetail] = useState<any>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  useEffect(() => {
    if (externalSearch !== search) setSearch(externalSearch);
  }, [externalSearch]);

  useEffect(() => {
    if (openCreateSignal > 0 && hasPermission('deals:create')) {
      openCreate();
    }
  }, [openCreateSignal]);

  const loadDeals = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ stage: stageFilter, search, limit: '100' });
      const res = await apiFetch<{ items: Deal[] }>(`/deals?${qs.toString()}`);
      setDeals(res.items || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load deals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeals();
  }, [stageFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_DEAL, assigned_to: user?.id || '' });
    setFormOpen(true);
  };

  const openEdit = (d: Deal) => {
    setEditing(d);
    setForm({
      deal_title: d.deal_title,
      company_name: d.company_name,
      contact_person: d.contact_person,
      deal_value: d.deal_value,
      pipeline_stage: d.pipeline_stage,
      health_status: d.health_status,
      probability: d.probability,
      expected_closing_date: d.expected_closing_date || '',
      assigned_to: d.assigned_to || '',
      product_service: d.product_service || '',
      priority: d.priority,
      description: d.description || '',
    });
    setFormOpen(true);
  };

  const openDetail = async (id: string) => {
    try {
      const data = await apiFetch(`/deals/${id}`);
      setDetail(data);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load deal details.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/deals/${editing.id}`, { method: 'PATCH', body: JSON.stringify(form) });
        toast.success('Deal updated.');
      } else {
        await apiFetch('/deals', { method: 'POST', body: JSON.stringify(form) });
        toast.success('Deal created.');
      }
      setFormOpen(false);
      loadDeals();
      if (detail && editing && detail.id === editing.id) {
        openDetail(detail.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save deal.');
    }
  };

  const handleQuickStage = async (id: string, stage: DealStage) => {
    try {
      await apiFetch(`/deals/${id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ pipeline_stage: stage }),
      });
      toast.success(`Stage updated to ${stage}`);
      loadDeals();
      if (detail && detail.id === id) {
        openDetail(id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update stage.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/deals/${id}`, { method: 'DELETE' });
      toast.success('Deal removed.');
      setDetail(null);
      loadDeals();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed.');
    }
  };

  const totalValue = deals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
  const openDeals = deals.filter((d) => d.pipeline_stage !== 'Closed Won' && d.pipeline_stage !== 'Closed Lost');
  const wonDeals = deals.filter((d) => d.pipeline_stage === 'Closed Won');
  const openValue = openDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
  const wonValue = wonDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
  const weightedForecast = openDeals.reduce(
    (s, d) => s + (Number(d.deal_value || 0) * Number(d.probability || 0)) / 100,
    0
  );

  const hasActiveFilters = Boolean(search.trim() || stageFilter !== 'All');

  const handleExportDealsCsv = async () => {
    setExportingCsv(true);
    try {
      const qs = new URLSearchParams();
      if (stageFilter && stageFilter !== 'All') qs.set('stage', stageFilter);
      if (search.trim()) qs.set('search', search.trim());
      const queryStr = qs.toString();
      const filename = hasActiveFilters ? 'sosapient_filtered_deals.csv' : 'sosapient_deals.csv';
      await downloadCsv(`/deals/export${queryStr ? `?${queryStr}` : ''}`, filename);
      toast.success(
        hasActiveFilters
          ? `Exported ${deals.length} filtered deal${deals.length === 1 ? '' : 's'} to CSV.`
          : `Exported ${deals.length} deal${deals.length === 1 ? '' : 's'} to CSV.`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to export deals CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Deals"
        count={deals.length}
        countLabel={deals.length === 1 ? 'deal' : 'deals'}
        subtitle="Manage active opportunities, stage velocity, probability forecasts, and deal health."
        actions={
          <>
            {hasPermission('deals:export') && (
              <button
                type="button"
                disabled={exportingCsv || deals.length === 0}
                onClick={handleExportDealsCsv}
                className={`${CRM_BTN_SECONDARY} disabled:opacity-50 ${
                  hasActiveFilters
                    ? 'border-[#635BDB]/50 text-[#635BDB] dark:text-[#A5B4FC] bg-[#635BDB]/5 dark:bg-[#635BDB]/15'
                    : ''
                }`}
                title={
                  hasActiveFilters
                    ? `Export ${deals.length} filtered deal(s) to CSV`
                    : `Export all ${deals.length} accessible deal(s) to CSV`
                }
              >
                {exportingCsv ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>
                  {exportingCsv
                    ? 'Exporting...'
                    : hasActiveFilters
                      ? `Export Filtered CSV (${deals.length})`
                      : 'Export CSV'}
                </span>
              </button>
            )}
            {hasPermission('deals:create') && (
              <button type="button" onClick={openCreate} className={CRM_BTN_PRIMARY}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add Deal</span>
              </button>
            )}
          </>
        }
      />

      {/* Enterprise Financial Summary Strip */}
      <SummaryRibbon
        items={[
          {
            label: 'Total View Value',
            value: formatCurrency(totalValue),
            subtext: `${deals.length} deals in current filter`,
          },
          {
            label: 'Open Pipeline',
            value: formatCurrency(openValue),
            subtext: `${openDeals.length} active opportunities`,
            tone: 'brand',
          },
          {
            label: 'Weighted Forecast',
            value: formatCurrency(weightedForecast),
            subtext: 'Probability-adjusted open pipeline',
            tone: 'sky',
          },
          {
            label: 'Closed Won',
            value: formatCurrency(wonValue),
            subtext: `${wonDeals.length} won deals`,
            tone: 'emerald',
          },
        ]}
      />

      {/* Zoho-Style Stage View Tabs */}
      <ViewTabsBar
        activeId={stageFilter}
        onChange={setStageFilter}
        tabs={[
          { id: 'All', label: 'All Deals' },
          ...STAGES.map((st) => ({ id: st, label: st })),
        ]}
      />

      {/* Search & Stage Filter Bar */}
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search deals, company, contact person..."
        hasActiveFilters={hasActiveFilters}
        onResetFilters={() => {
          setSearch('');
          setStageFilter('All');
        }}
      >
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          aria-label="Filter by pipeline stage"
          className={CRM_SELECT}
        >
          <option value="All">All Pipeline Stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </FilterToolbar>

      {/* Deals Enterprise Data Grid */}
      {loading ? (
        <DataTableShell>
          <SkeletonRows rows={6} />
        </DataTableShell>
      ) : deals.length === 0 ? (
        <EmptyState
          title="No deals found"
          description="Create a new deal or convert a qualified lead from the Leads workspace."
          actionLabel={hasPermission('deals:create') ? 'Add Deal' : undefined}
          onAction={openCreate}
        />
      ) : (
        <DataTableShell>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 sm:px-5">Deal</th>
                <th className="py-3 px-4">Account &amp; Contact</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Health</th>
                <th className="py-3 px-4">Probability</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4 text-right">Closing Date</th>
                <th className="py-3 px-4 sm:px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {deals.map((deal) => (
                <tr
                  key={deal.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4 sm:px-5">
                    <button type="button" onClick={() => openDetail(deal.id)} className="text-left group">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC] transition-colors">
                        {deal.deal_title}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {deal.deal_code}
                        {deal.product_service ? ` · ${deal.product_service}` : ''}
                      </p>
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{deal.company_name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{deal.contact_person}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {formatCurrency(deal.deal_value)}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={deal.pipeline_stage}
                      onChange={(e) => handleQuickStage(deal.id, e.target.value as DealStage)}
                      disabled={!hasPermission('deals:stage')}
                      aria-label={`Change stage for ${deal.deal_title}`}
                      className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#635BDB] disabled:opacity-60"
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={deal.health_status} />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2 min-w-[78px]">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#635BDB]"
                          style={{ width: `${Math.max(4, Math.min(100, Number(deal.probability || 0)))}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-medium text-slate-700 dark:text-slate-300 w-8 text-right">
                        {deal.probability}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={deal.owner_name || 'U'} color={deal.owner_color} size="xs" />
                      <span className="truncate max-w-[110px] text-slate-700 dark:text-slate-300">
                        {deal.owner_name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatShortDate(deal.expected_closing_date)}
                  </td>
                  <td className="py-3 px-4 sm:px-5 text-right">
                    <div className="inline-flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openDetail(deal.id)}
                        className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium whitespace-nowrap"
                      >
                        View
                      </button>
                      {hasPermission('deals:update') && (
                        <button
                          type="button"
                          onClick={() => openEdit(deal)}
                          className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                          aria-label={`Edit ${deal.deal_title}`}
                          title="Edit deal"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {/* Zoho-Style Deal Detail Slide-Over */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.deal_title || ''}
        subtitle={detail ? `${detail.company_name} · ${detail.deal_code}` : ''}
      >
        {detail && (
          <div className="space-y-5">
            <RecordDetailBanner
              leading={
                <div className="h-10 w-10 rounded-xl bg-[#635BDB]/10 dark:bg-[#635BDB]/20 text-[#635BDB] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
                  <Briefcase className="h-5 w-5" />
                </div>
              }
              title={formatCurrency(detail.deal_value)}
              meta={
                <>
                  <StatusLabel status={detail.pipeline_stage} />
                  <span>·</span>
                  <StatusLabel status={detail.health_status} />
                  <span>·</span>
                  <span className="font-mono tabular-nums">{detail.probability}% probability</span>
                </>
              }
              actions={
                <>
                  {hasPermission('deals:update') && (
                    <button
                      type="button"
                      onClick={() => openEdit(detail)}
                      className={CRM_BTN_SECONDARY}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Deal</span>
                    </button>
                  )}
                  {hasPermission('deals:delete') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(detail.id)}
                      className={CRM_BTN_DANGER}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </>
              }
            />

            <InfoSection title="Deal Information">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InfoField label="Account / Company" value={detail.company_name} />
                <InfoField label="Contact Person" value={detail.contact_person} />
                <InfoField label="Product / Service" value={detail.product_service || '—'} />
                <InfoField label="Priority" value={<StatusLabel status={detail.priority || 'Medium'} />} />
                <InfoField label="Deal Value" value={formatCurrency(detail.deal_value)} mono />
                <InfoField label="Win Probability" value={`${detail.probability}%`} mono />
                <InfoField label="Expected Closing Date" value={formatShortDate(detail.expected_closing_date)} mono />
                <InfoField label="Deal Owner" value={detail.owner_name || 'Unassigned'} />
              </dl>
              {detail.description && (
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</p>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                    {detail.description}
                  </p>
                </div>
              )}
            </InfoSection>

            <InfoSection title="Stage Transition History">
              {(detail.stageHistory || []).length === 0 ? (
                <p className="text-xs text-slate-500">No stage transitions logged yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(detail.stageHistory || []).map((h: any) => (
                    <div key={h.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700 dark:text-slate-200">
                        {h.from_stage ? `${h.from_stage} → ` : ''}
                        <strong className="font-semibold text-slate-900 dark:text-slate-100">{h.to_stage}</strong>
                        <span className="text-slate-500 dark:text-slate-400 ml-1.5">by {h.changed_by_name}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(h.changed_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </InfoSection>
          </div>
        )}
      </Drawer>

      {/* Zoho-Style Grouped Create / Edit Deal Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Deal · ${editing.deal_code}` : 'Create New Deal'}
        subtitle="Track opportunity value, expected close date, and pipeline stage."
      >
        <form onSubmit={handleSave} className="space-y-5">
          <FormSection title="Opportunity Details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className={CRM_LABEL}>Deal Title *</label>
                <input
                  required
                  value={form.deal_title}
                  onChange={(e) => setForm({ ...form, deal_title: e.target.value })}
                  placeholder="e.g. Enterprise CRM Rollout — Phase 1"
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Company Name *</label>
                <input
                  required
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Contact Person *</label>
                <input
                  required
                  value={form.contact_person}
                  onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Product / Service</label>
                <input
                  value={form.product_service}
                  onChange={(e) => setForm({ ...form, product_service: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Deal Value (INR ₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.deal_value}
                  onChange={(e) => setForm({ ...form, deal_value: Number(e.target.value) })}
                  className={`${CRM_INPUT} font-mono`}
                />
              </div>
            </div>
          </FormSection>

          <FormSection title="Pipeline & Ownership">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>Pipeline Stage</label>
                <select
                  value={form.pipeline_stage}
                  onChange={(e) => setForm({ ...form, pipeline_stage: e.target.value as DealStage })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Health Status</label>
                <select
                  value={form.health_status}
                  onChange={(e) => setForm({ ...form, health_status: e.target.value as any })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {['On Track', 'Need Attention', 'At Risk'].map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Expected Closing Date</label>
                <input
                  type="date"
                  value={form.expected_closing_date}
                  onChange={(e) => setForm({ ...form, expected_closing_date: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              {assignableUsers.length > 1 && (
                <div>
                  <label className={CRM_LABEL}>Assigned Owner</label>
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
                <label className={CRM_LABEL}>Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={CRM_TEXTAREA}
                />
              </div>
            </div>
          </FormSection>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={CRM_BTN_PRIMARY}>
              {editing ? 'Save Changes' : 'Create Deal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
