import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  FormSection,
  ModuleHeader,
  SummaryRibbon,
} from '../components/ui/CrmDesignSystem';
import {
  EmptyState,
  formatCurrency,
  formatShortDate,
  Modal,
  SkeletonRows,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import type { SalesTarget } from '../types/crm';

export function TargetsPage() {
  const { assignableUsers, hasPermission } = useAuth();
  const [targets, setTargets] = useState<SalesTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const now = new Date();
  const year = now.getFullYear();
  const [form, setForm] = useState({
    title: '',
    scope: 'Individual' as SalesTarget['scope'],
    period: 'Quarterly' as SalesTarget['period'],
    period_label: `Q${Math.floor(now.getMonth() / 3) + 1} ${year}`,
    start_date: `${year}-01-01`,
    end_date: `${year}-12-31`,
    target_amount: 150000,
    assigned_user_id: '',
    assigned_manager_id: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: SalesTarget[] }>('/targets');
      setTargets(res.items || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load sales targets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/targets', { method: 'POST', body: JSON.stringify(form) });
      toast.success('Sales target configured.');
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to create target.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/targets/${id}`, { method: 'DELETE' });
      toast.success('Target removed.');
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed.');
    }
  };

  const totalQuota = targets.reduce((s, t) => s + Number(t.target_amount || 0), 0);
  const totalAchieved = targets.reduce((s, t) => s + Number(t.achieved_amount || 0), 0);
  const achievedCount = targets.filter((t) => t.achievement_pct >= 100).length;
  const avgAttainment =
    targets.length > 0
      ? Math.round(targets.reduce((s, t) => s + Number(t.achievement_pct || 0), 0) / targets.length)
      : 0;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Sales Targets"
        count={targets.length}
        countLabel={targets.length === 1 ? 'target' : 'targets'}
        subtitle="Company, team, and individual quotas computed live against eligible Closed Won deals."
        actions={
          hasPermission('targets:manage') ? (
            <button type="button" onClick={() => setModalOpen(true)} className={CRM_BTN_PRIMARY}>
              <Plus className="h-3.5 w-3.5" />
              <span>Set Target</span>
            </button>
          ) : null
        }
      />

      {targets.length > 0 && (
        <SummaryRibbon
          items={[
            { label: 'Total Configured Quotas', value: formatCurrency(totalQuota), subtext: `${targets.length} active targets` },
            { label: 'Total Achieved', value: formatCurrency(totalAchieved), subtext: 'Closed Won attainment', tone: 'emerald' },
            { label: 'Avg. Attainment', value: `${avgAttainment}%`, subtext: 'Across active targets', tone: 'brand' },
            { label: 'Quotas Met (100%+)', value: achievedCount, subtext: `of ${targets.length} targets`, tone: 'sky' },
          ]}
        />
      )}

      {loading ? (
        <SkeletonRows rows={5} />
      ) : targets.length === 0 ? (
        <EmptyState
          title="No sales targets configured"
          description="Admins can set monthly, quarterly, and yearly quotas for the company, teams, and sales executives."
          actionLabel={hasPermission('targets:manage') ? 'Configure First Target' : undefined}
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {targets.map((t) => {
            const pct = Math.min(100, t.achievement_pct);
            const barColor =
              t.achievement_pct >= 100
                ? 'bg-emerald-500'
                : t.achievement_pct >= 65
                  ? 'bg-[#635BDB]'
                  : 'bg-amber-500';
            return (
              <div
                key={t.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className={`h-[3px] w-full ${barColor}`} aria-hidden="true" />
                  <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {t.scope} · {t.period} ({t.period_label})
                        </p>
                        <h2 className="text-sm sm:text-base font-display font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                          {t.title}
                        </h2>
                      </div>
                      {hasPermission('targets:manage') && (
                        <button
                          type="button"
                          onClick={() => handleDelete(t.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                          aria-label="Delete target"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {t.assigned_user_name && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Owner: {t.assigned_user_name}
                      </p>
                    )}
                    {!t.assigned_user_name && t.assigned_manager_name && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Manager: {t.assigned_manager_name}
                      </p>
                    )}

                    <div className="mt-4 flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {t.achievement_pct}%
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatCurrency(t.achieved_amount)} / {formatCurrency(t.target_amount)}
                      </span>
                    </div>

                    <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="px-4 sm:px-5 py-3 bg-slate-50/60 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Remaining:{' '}
                    <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatCurrency(t.remaining_amount)}
                    </strong>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {formatShortDate(t.start_date)} – {formatShortDate(t.end_date)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Configure Sales Target"
        subtitle="Define a revenue quota tracked automatically against Closed Won deals."
      >
        <form onSubmit={handleCreate} className="space-y-5">
          <FormSection title="Quota Configuration">
            <div className="space-y-3.5">
              <div>
                <label className={CRM_LABEL}>Target Name *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Q4 Enterprise Revenue Target"
                  className={CRM_INPUT}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={CRM_LABEL}>Scope</label>
                  <select
                    value={form.scope}
                    onChange={(e) => setForm({ ...form, scope: e.target.value as any })}
                    className={`${CRM_SELECT} w-full`}
                  >
                    <option value="Company">Company</option>
                    <option value="Team">Team</option>
                    <option value="Individual">Individual</option>
                  </select>
                </div>
                <div>
                  <label className={CRM_LABEL}>Period</label>
                  <select
                    value={form.period}
                    onChange={(e) => setForm({ ...form, period: e.target.value as any })}
                    className={`${CRM_SELECT} w-full`}
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className={CRM_LABEL}>Period Label *</label>
                  <input
                    required
                    value={form.period_label}
                    onChange={(e) => setForm({ ...form, period_label: e.target.value })}
                    className={CRM_INPUT}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={CRM_LABEL}>Target Amount (INR ₹) *</label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={form.target_amount}
                    onChange={(e) => setForm({ ...form, target_amount: Number(e.target.value) })}
                    className={`${CRM_INPUT} font-mono`}
                  />
                </div>
                <div>
                  <label className={CRM_LABEL}>Start Date</label>
                  <input
                    type="date"
                    required
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className={CRM_INPUT}
                  />
                </div>
                <div>
                  <label className={CRM_LABEL}>End Date</label>
                  <input
                    type="date"
                    required
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    className={CRM_INPUT}
                  />
                </div>
              </div>

              {form.scope === 'Individual' && (
                <div>
                  <label className={CRM_LABEL}>Sales Executive</label>
                  <select
                    value={form.assigned_user_id}
                    onChange={(e) => setForm({ ...form, assigned_user_id: e.target.value })}
                    className={`${CRM_SELECT} w-full`}
                  >
                    <option value="">Select Executive...</option>
                    {assignableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.first_name} {u.last_name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.scope === 'Team' && (
                <div>
                  <label className={CRM_LABEL}>Team Manager</label>
                  <select
                    value={form.assigned_manager_id}
                    onChange={(e) => setForm({ ...form, assigned_manager_id: e.target.value })}
                    className={`${CRM_SELECT} w-full`}
                  >
                    <option value="">Select Manager...</option>
                    {assignableUsers
                      .filter((u) => u.role === 'Manager' || u.role === 'Admin')
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.first_name} {u.last_name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          </FormSection>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={CRM_BTN_PRIMARY}>
              Save Target
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
