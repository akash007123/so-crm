import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Flame, Plus, RefreshCw, Save, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import type {
  LeadScoringRule,
  ScoringCategory,
  ScoringConfig,
  ScoringField,
  ScoringOperator,
} from '../../types/crm';
import { EmptyState, Modal, SkeletonRows } from '../ui/Primitives';

const CATEGORIES: ScoringCategory[] = [
  'Intent',
  'Firmographic',
  'Engagement',
  'Behavioral',
  'Negative',
];

export const SCORING_FIELD_META: Record<
  ScoringField,
  {
    label: string;
    type: 'number' | 'text' | 'presence';
    placeholder: string;
    hint: string;
  }
> = {
  estimated_budget: {
    label: 'Estimated Budget (INR)',
    type: 'number',
    placeholder: '100000',
    hint: 'Numeric deal budget value (e.g., 50000 or 100000).',
  },
  designation: {
    label: 'Contact Designation / Title',
    type: 'text',
    placeholder: 'VP,CTO,CEO,Director,Head',
    hint: 'Comma-separated keywords match any title containing them.',
  },
  lead_source: {
    label: 'Lead Source',
    type: 'text',
    placeholder: 'Referral,Partner,Conference',
    hint: 'Website, LinkedIn, Referral, Conference, Partner, Cold Outreach.',
  },
  lead_status: {
    label: 'Lead Stage / Status',
    type: 'text',
    placeholder: 'Qualified,Proposal Sent,Negotiation',
    hint: 'New, Contacted, Qualified, Proposal Sent, Negotiation, Converted, Lost.',
  },
  industry: {
    label: 'Industry',
    type: 'text',
    placeholder: 'Technology,Healthcare,Finance',
    hint: 'Target vertical or comma-separated industries.',
  },
  priority: {
    label: 'Lead Priority',
    type: 'text',
    placeholder: 'High,Urgent',
    hint: 'Low, Medium, High, or Urgent.',
  },
  inbound_email_count: {
    label: 'Inbound Prospect Replies',
    type: 'number',
    placeholder: '1',
    hint: 'Number of inbound email replies logged for the lead.',
  },
  email_count: {
    label: 'Total Emails Logged',
    type: 'number',
    placeholder: '2',
    hint: 'Total outbound + inbound email interactions recorded.',
  },
  activity_count: {
    label: 'Linked Activities Count',
    type: 'number',
    placeholder: '1',
    hint: 'Calls, demos, meetings, and follow-ups logged on this lead.',
  },
  has_phone: {
    label: 'Direct Phone Number',
    type: 'presence',
    placeholder: '',
    hint: 'Checks whether a direct phone number is captured.',
  },
  has_follow_up: {
    label: 'Scheduled Next Follow-up',
    type: 'presence',
    placeholder: '',
    hint: 'Checks whether a next follow-up date is set.',
  },
};

export const OPERATOR_LABELS: Record<ScoringOperator, string> = {
  gte: '≥ (at least)',
  gt: '> (greater than)',
  lte: '≤ (at most)',
  lt: '< (less than)',
  equals: 'equals',
  not_equals: 'does not equal',
  contains: 'contains any of',
  in: 'is one of',
  is_not_empty: 'is provided',
  is_empty: 'is missing',
};

const OPERATORS_BY_TYPE: Record<'number' | 'text' | 'presence', ScoringOperator[]> = {
  number: ['gte', 'gt', 'lte', 'lt', 'equals'],
  text: ['contains', 'in', 'equals', 'not_equals', 'is_not_empty', 'is_empty'],
  presence: ['is_not_empty', 'is_empty'],
};

interface ScoringSummary {
  totalLeads: number;
  avgScore: number;
  distribution: { Hot: number; Warm: number; Cold: number };
}

const EMPTY_RULE = {
  name: '',
  category: 'Intent' as ScoringCategory,
  field: 'estimated_budget' as ScoringField,
  operator: 'gte' as ScoringOperator,
  value: '75000',
  points: 20,
  is_active: true,
  description: '',
};

export function formatRuleCondition(field: string, operator: string, value: string): string {
  const fieldLabel = SCORING_FIELD_META[field as ScoringField]?.label || field;
  const opLabel = OPERATOR_LABELS[operator as ScoringOperator] || operator;
  if (operator === 'is_empty' || operator === 'is_not_empty') {
    return `${fieldLabel} ${opLabel}`;
  }
  if (field === 'estimated_budget' && value && !Number.isNaN(Number(value))) {
    const formatted = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(value));
    return `${fieldLabel} ${opLabel} ${formatted}`;
  }
  return `${fieldLabel} ${opLabel} "${value}"`;
}

export function LeadScoringSettings() {
  const [rules, setRules] = useState<LeadScoringRule[]>([]);
  const [config, setConfig] = useState<ScoringConfig>({
    enabled: true,
    hotThreshold: 70,
    warmThreshold: 40,
    autoSyncPriority: false,
  });
  const [summary, setSummary] = useState<ScoringSummary>({
    totalLeads: 0,
    avgScore: 0,
    distribution: { Hot: 0, Warm: 0, Cold: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  // Rule modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<LeadScoringRule | null>(null);
  const [form, setForm] = useState({ ...EMPTY_RULE });
  const [savingRule, setSavingRule] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        rules: LeadScoringRule[];
        config: ScoringConfig;
        summary: ScoringSummary;
      }>('/admin/scoring-rules');
      setRules(res.rules || []);
      setConfig(res.config);
      setSummary(res.summary);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load lead scoring rules.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const fieldMeta = SCORING_FIELD_META[form.field];
  const validOperators = useMemo(() => OPERATORS_BY_TYPE[fieldMeta.type], [fieldMeta.type]);

  const handleFieldChange = (nextField: ScoringField) => {
    const nextMeta = SCORING_FIELD_META[nextField];
    const nextOps = OPERATORS_BY_TYPE[nextMeta.type];
    setForm((prev) => ({
      ...prev,
      field: nextField,
      operator: nextOps.includes(prev.operator) ? prev.operator : nextOps[0],
      value: nextMeta.type === 'presence' ? '' : prev.value,
    }));
  };

  const openCreateRule = () => {
    setEditingRule(null);
    setForm({ ...EMPTY_RULE });
    setModalOpen(true);
  };

  const openEditRule = (rule: LeadScoringRule) => {
    setEditingRule(rule);
    setForm({
      name: rule.name,
      category: rule.category,
      field: rule.field,
      operator: rule.operator,
      value: rule.value || '',
      points: rule.points,
      is_active: Boolean(rule.is_active),
      description: rule.description || '',
    });
    setModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    try {
      const payload = {
        ...form,
        points: Number(form.points),
        value: form.operator === 'is_empty' || form.operator === 'is_not_empty' ? '' : form.value.trim(),
      };
      if (editingRule) {
        const res = await apiFetch<{ updatedCount: number }>(`/admin/scoring-rules/${editingRule.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(`Rule updated and ${res.updatedCount} leads rescored.`);
      } else {
        const res = await apiFetch<{ updatedCount: number }>('/admin/scoring-rules', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Rule created and ${res.updatedCount} leads rescored.`);
      }
      setModalOpen(false);
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save scoring rule.');
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule: LeadScoringRule) => {
    try {
      const nextActive = !Boolean(rule.is_active);
      const res = await apiFetch<{ updatedCount: number }>(`/admin/scoring-rules/${rule.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: nextActive }),
      });
      toast.success(
        `${rule.name} ${nextActive ? 'enabled' : 'paused'} · ${res.updatedCount} leads rescored.`
      );
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update rule status.');
    }
  };

  const handleDeleteRule = async (rule: LeadScoringRule) => {
    try {
      const res = await apiFetch<{ updatedCount: number }>(`/admin/scoring-rules/${rule.id}`, {
        method: 'DELETE',
      });
      toast.success(`Deleted "${rule.name}" · ${res.updatedCount} leads rescored.`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to delete rule.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await apiFetch<{ config: ScoringConfig; summary: ScoringSummary; updatedCount: number }>(
        '/admin/scoring-config',
        {
          method: 'PATCH',
          body: JSON.stringify(config),
        }
      );
      setConfig(res.config);
      setSummary(res.summary);
      toast.success(`Thresholds saved and ${res.updatedCount} leads rescored.`);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update scoring thresholds.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRecalculateAll = async () => {
    setRecalculating(true);
    try {
      const res = await apiFetch<{ updatedCount: number; summary: ScoringSummary }>(
        '/admin/scoring-rules/recalculate',
        { method: 'POST' }
      );
      setSummary(res.summary);
      toast.success(`Recalculated lead scores across ${res.updatedCount} active leads.`);
    } catch (err: any) {
      toast.error(err?.message || 'Recalculation failed.');
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) return <SkeletonRows rows={6} />;

  const activeRuleCount = rules.filter((r) => r.is_active).length;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Scoring Rules</p>
          <p className="text-2xl font-display font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {activeRuleCount} <span className="text-xs font-normal text-slate-400">/ {rules.length}</span>
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Hot Prospects ({config.hotThreshold}+ pts)</p>
          <p className="text-2xl font-display font-semibold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {summary.distribution.Hot}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Warm Prospects ({config.warmThreshold}–{config.hotThreshold - 1})</p>
          <p className="text-2xl font-display font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {summary.distribution.Warm}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Lead Score</p>
          <p className="text-2xl font-display font-semibold font-mono tabular-nums text-[#635BDB] dark:text-[#A5B4FC] mt-1">
            {summary.avgScore} <span className="text-xs font-normal text-slate-400">/ 100</span>
          </p>
        </div>
      </div>

      {/* Tier Thresholds & Automation Config */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#635BDB]" />
            <div>
              <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                Qualification Thresholds &amp; Automation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scores are automatically evaluated on a 0–100 scale whenever leads, emails, or activities update.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={recalculating}
            onClick={handleRecalculateAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? 'animate-spin' : ''}`} />
            <span>{recalculating ? 'Scoring...' : 'Recalculate All Leads'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Hot Tier Minimum (pts)
            </label>
            <input
              type="number"
              min={20}
              max={100}
              value={config.hotThreshold}
              onChange={(e) => setConfig({ ...config, hotThreshold: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Warm Tier Minimum (pts)
            </label>
            <input
              type="number"
              min={5}
              max={95}
              value={config.warmThreshold}
              onChange={(e) => setConfig({ ...config, warmThreshold: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <label className="flex items-start gap-2.5 pt-5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#635BDB]"
            />
            <span>
              <span className="block font-medium text-slate-900 dark:text-slate-100">Engine Enabled</span>
              <span className="text-slate-500 dark:text-slate-400">Auto-score on lead &amp; email events</span>
            </span>
          </label>
          <label className="flex items-start gap-2.5 pt-5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoSyncPriority}
              onChange={(e) => setConfig({ ...config, autoSyncPriority: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#635BDB]"
            />
            <span>
              <span className="block font-medium text-slate-900 dark:text-slate-100">Auto-Sync Priority</span>
              <span className="text-slate-500 dark:text-slate-400">Map Hot/Warm/Cold to High/Med/Low</span>
            </span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingConfig ? 'Saving...' : 'Save Thresholds'}</span>
          </button>
        </div>
      </form>

      {/* Rules Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Automated Scoring Rules ({rules.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each active rule adds or deducts points when its condition matches a lead profile.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateRule}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Scoring Rule</span>
          </button>
        </div>

        {rules.length === 0 ? (
          <EmptyState
            title="No scoring rules configured"
            description="Create firmographic, intent, or engagement rules to automatically prioritize high-value prospects."
            actionLabel="Add First Rule"
            onAction={openCreateRule}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-5">Rule &amp; Category</th>
                  <th className="py-3 px-4">Condition</th>
                  <th className="py-3 px-4 text-right">Points</th>
                  <th className="py-3 px-4 text-center">Active</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rules.map((rule) => (
                  <tr
                    key={rule.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      rule.is_active ? '' : 'opacity-60'
                    }`}
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{rule.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {rule.category}
                        {rule.description ? ` · ${rule.description}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {formatRuleCondition(rule.field, rule.operator, rule.value)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                      <span
                        className={
                          rule.points >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }
                      >
                        {rule.points > 0 ? `+${rule.points}` : rule.points}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(rule.is_active)}
                        onChange={() => handleToggleRule(rule)}
                        aria-label={`Toggle ${rule.name}`}
                        className="h-4 w-4 rounded border-slate-300 text-[#635BDB] cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditRule(rule)}
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] font-medium"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule)}
                          className="p-1 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                          aria-label={`Delete ${rule.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Rule Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRule ? `Edit Scoring Rule · ${editingRule.name}` : 'Create Lead Scoring Rule'}
        subtitle="Saving automatically recalculates scores for all active leads."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveRule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Rule Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Enterprise Healthcare Decision-Maker"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ScoringCategory })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Point Weight (-100 to +100) *
              </label>
              <input
                type="number"
                min={-100}
                max={100}
                required
                value={form.points}
                onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Lead Attribute / Signal *
              </label>
              <select
                value={form.field}
                onChange={(e) => handleFieldChange(e.target.value as ScoringField)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {(Object.keys(SCORING_FIELD_META) as ScoringField[]).map((k) => (
                  <option key={k} value={k}>
                    {SCORING_FIELD_META[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Condition Operator *
              </label>
              <select
                value={form.operator}
                onChange={(e) => setForm({ ...form, operator: e.target.value as ScoringOperator })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {validOperators.map((op) => (
                  <option key={op} value={op}>
                    {OPERATOR_LABELS[op]}
                  </option>
                ))}
              </select>
            </div>

            {form.operator !== 'is_empty' && form.operator !== 'is_not_empty' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Value *
                </label>
                <input
                  required
                  type={fieldMeta.type === 'number' ? 'number' : 'text'}
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  placeholder={fieldMeta.placeholder}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{fieldMeta.hint}</p>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description (Optional)
              </label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Explain why this signal indicates buying intent..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          {/* Live Condition Summary */}
          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 min-w-0">
              <Flame className="h-4 w-4 text-[#635BDB] shrink-0" />
              <span className="truncate">
                When <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{formatRuleCondition(form.field, form.operator, form.value)}</span>
              </span>
            </div>
            <span
              className={`font-mono font-semibold shrink-0 ${
                form.points >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {form.points > 0 ? `+${form.points}` : form.points} pts
            </span>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="rounded border-slate-300 text-[#635BDB]"
            />
            <span>Rule is active immediately</span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRule}
              className="px-4 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] disabled:opacity-60 text-white text-xs font-semibold"
            >
              {savingRule ? 'Saving & Rescoring...' : editingRule ? 'Save Rule' : 'Create Rule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
