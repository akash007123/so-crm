import React, { useEffect, useState } from 'react';
import {
  Database,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  createAdminKnowledgeSource,
  createAiAutomationApi,
  deleteAdminKnowledgeSource,
  deleteAiAutomationApi,
  fetchAdminAiConfig,
  fetchAdminAiMetrics,
  fetchAdminKnowledgeSources,
  fetchAiAutomationLogs,
  fetchAiAutomations,
  reindexAdminKnowledge,
  runAiAutomationApi,
  updateAdminAiConfig,
  updateAiAutomationApi,
  type AiAdminConfig,
  type AiAutomationLogItem,
  type AiAutomationRuleItem,
  type AiHealthStatus,
  type AiKnowledgeDoc,
  type AiModuleToggles,
} from '../../services/aiService';
import { SkeletonRows, StatusLabel, formatDateTime } from '../ui/Primitives';

const DEFAULT_MODULES: AiModuleToggles = {
  assistant: true,
  leadIntelligence: true,
  communications: true,
  naturalSearch: true,
  analyticsInsights: true,
  dailyBrief: true,
  automations: true,
};

const MODULE_META: Array<{ key: keyof AiModuleToggles; label: string; desc: string }> = [
  { key: 'assistant', label: 'Floating AI Assistant', desc: 'Context-aware conversational RAG assistant.' },
  { key: 'leadIntelligence', label: 'AI Lead Intelligence', desc: 'Summary, buying intent, enrichment & duplicate alerts.' },
  { key: 'communications', label: 'Communication Studio', desc: 'WhatsApp, email, call scripts & call note summaries.' },
  { key: 'naturalSearch', label: 'Natural Language Search', desc: 'Plain-English lead filtering & priority queue.' },
  { key: 'analyticsInsights', label: 'Analytics Intelligence', desc: 'Executive pipeline & manager coaching insights.' },
  { key: 'dailyBrief', label: 'Daily Sales Brief', desc: 'Morning follow-up brief & task drafts on Dashboard.' },
  { key: 'automations', label: 'Workflow Automations', desc: 'Event-triggered non-destructive AI CRM rules.' },
];

const TRIGGER_LABELS: Record<AiAutomationRuleItem['trigger'], string> = {
  lead_created: 'When a Lead is Created',
  lead_assigned: 'When a Lead is Assigned',
  lead_status_changed: 'When Lead Status Changes',
  followup_overdue: 'When Follow-Up is Overdue',
  deal_stage_changed: 'When Deal Stage Changes',
};

const ACTION_LABELS: Record<AiAutomationRuleItem['action'], string> = {
  generate_lead_summary: 'Generate AI Lead Summary Note',
  suggest_priority: 'Recommend Lead Priority',
  draft_followup_message: 'Draft Follow-Up Message Note',
  notify_assigned_rep: 'Notify Assigned Representative',
  create_followup_task_draft: 'Create Follow-Up Task',
};

export function AiAdminSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [config, setConfig] = useState<AiAdminConfig | null>(null);
  const [status, setStatus] = useState<AiHealthStatus | null>(null);
  const [docs, setDocs] = useState<AiKnowledgeDoc[]>([]);
  const [docSummary, setDocSummary] = useState({ totalDocuments: 0, totalChunks: 0, embeddedChunks: 0 });
  const [metrics, setMetrics] = useState<any>(null);
  const [rules, setRules] = useState<AiAutomationRuleItem[]>([]);
  const [ruleLogs, setRuleLogs] = useState<AiAutomationLogItem[]>([]);
  const [creatingRule, setCreatingRule] = useState(false);
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);

  const [newRule, setNewRule] = useState<{
    name: string;
    description: string;
    trigger: AiAutomationRuleItem['trigger'];
    action: AiAutomationRuleItem['action'];
    lead_status: string;
    min_budget: string;
    enabled: boolean;
  }>({
    name: '',
    description: '',
    trigger: 'lead_created',
    action: 'generate_lead_summary',
    lead_status: '',
    min_budget: '',
    enabled: true,
  });

  const [newDoc, setNewDoc] = useState({
    title: '',
    sourceType: 'sop' as 'crm_doc' | 'faq' | 'sop',
    visibility: 'public_crm' as 'public_crm' | 'role_scoped',
    allowedRoles: ['Admin', 'Manager', 'Sales Executive', 'HR'],
    content: '',
  });
  const [creatingDoc, setCreatingDoc] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cfgRes, docsRes, metricsRes, rulesRes, logsRes] = await Promise.all([
        fetchAdminAiConfig(),
        fetchAdminKnowledgeSources(),
        fetchAdminAiMetrics(),
        fetchAiAutomations().catch(() => ({ rules: [] })),
        fetchAiAutomationLogs().catch(() => ({ logs: [] })),
      ]);
      setConfig({
        ...cfgRes.config,
        dailyRequestLimit: cfgRes.config.dailyRequestLimit ?? 500,
        modules: { ...DEFAULT_MODULES, ...(cfgRes.config.modules || {}) },
      });
      setStatus(cfgRes.status);
      setDocs(docsRes.documents || []);
      setDocSummary(docsRes.summary || { totalDocuments: 0, totalChunks: 0, embeddedChunks: 0 });
      setMetrics(metricsRes);
      setRules(rulesRes.rules || []);
      setRuleLogs(logsRes.logs || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load AI administration panel.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      const res = await updateAdminAiConfig(config);
      setConfig({
        ...res.config,
        dailyRequestLimit: res.config.dailyRequestLimit ?? 500,
        modules: { ...DEFAULT_MODULES, ...(res.config.modules || {}) },
      });
      setStatus(res.status);
      toast.success('AI platform configuration saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save AI configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleModule = (key: keyof AiModuleToggles, checked: boolean) => {
    if (!config) return;
    setConfig({
      ...config,
      modules: { ...DEFAULT_MODULES, ...config.modules, [key]: checked },
    });
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRule.name.trim()) return;
    setCreatingRule(true);
    try {
      const conditions: AiAutomationRuleItem['conditions'] = {};
      if (newRule.lead_status) conditions.lead_status = newRule.lead_status;
      if (newRule.min_budget && Number(newRule.min_budget) > 0) {
        conditions.min_budget = Number(newRule.min_budget);
      }
      await createAiAutomationApi({
        name: newRule.name.trim(),
        description: newRule.description.trim(),
        trigger: newRule.trigger,
        action: newRule.action,
        conditions,
        enabled: newRule.enabled,
      });
      toast.success(`Automation rule "${newRule.name.trim()}" created.`);
      setNewRule({
        name: '',
        description: '',
        trigger: 'lead_created',
        action: 'generate_lead_summary',
        lead_status: '',
        min_budget: '',
        enabled: true,
      });
      const [rulesRes, logsRes] = await Promise.all([fetchAiAutomations(), fetchAiAutomationLogs()]);
      setRules(rulesRes.rules || []);
      setRuleLogs(logsRes.logs || []);
    } catch (err: any) {
      toast.error(err?.message || 'Could not create automation rule.');
    } finally {
      setCreatingRule(false);
    }
  };

  const handleToggleRule = async (rule: AiAutomationRuleItem) => {
    try {
      const res = await updateAiAutomationApi(rule.id, { enabled: !rule.enabled });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? res.rule : r)));
      toast.success(`Rule "${rule.name}" ${res.rule.enabled ? 'enabled' : 'paused'}.`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not update automation rule.');
    }
  };

  const handleTestRunRule = async (rule: AiAutomationRuleItem) => {
    setRunningRuleId(rule.id);
    try {
      const res = await runAiAutomationApi(rule.id);
      toast.success(res.summary || `Executed "${rule.name}" (${res.status}).`);
      const [rulesRes, logsRes] = await Promise.all([fetchAiAutomations(), fetchAiAutomationLogs()]);
      setRules(rulesRes.rules || []);
      setRuleLogs(logsRes.logs || []);
    } catch (err: any) {
      toast.error(err?.message || 'Rule execution failed.');
    } finally {
      setRunningRuleId(null);
    }
  };

  const handleDeleteRule = async (rule: AiAutomationRuleItem) => {
    try {
      await deleteAiAutomationApi(rule.id);
      setRules((prev) => prev.filter((r) => r.id !== rule.id));
      toast.success(`Deleted rule "${rule.name}".`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete automation rule.');
    }
  };

  const handleReindex = async () => {
    setReindexing(true);
    try {
      const res = await reindexAdminKnowledge(false);
      toast.success(`Indexed ${res.stats?.totalDocuments ?? 0} docs (${res.stats?.totalChunks ?? 0} chunks) in ${res.stats?.durationMs ?? 0}ms.`);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Knowledge re-indexing failed.');
    } finally {
      setReindexing(false);
    }
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDoc(true);
    try {
      const res = await createAdminKnowledgeSource(newDoc);
      toast.success(`Indexed "${newDoc.title}" into ${res.chunkCount} vector chunk(s).`);
      setNewDoc({ title: '', sourceType: 'sop', visibility: 'public_crm', allowedRoles: ['Admin', 'Manager', 'Sales Executive', 'HR'], content: '' });
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Could not index knowledge document.');
    } finally {
      setCreatingDoc(false);
    }
  };

  const handleDeleteDoc = async (id: string, title: string) => {
    try {
      await deleteAdminKnowledgeSource(id);
      toast.success(`Removed "${title}" from AI knowledge base.`);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete knowledge source.');
    }
  };

  if (loading || !config) return <SkeletonRows rows={6} />;

  const todayRequests = metrics?.summary?.todayRequests ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Provider Readiness</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1">
            {status?.ready ? 'Connected' : 'Deterministic Fallback'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">
            {status?.provider} · {status?.activeModel}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Daily AI Quota</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono">
            {todayRequests} / {config.dailyRequestLimit}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            30d total: {metrics?.summary?.totalRequests30d ?? 0} · {metrics?.summary?.errorCount ?? 0} errors
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">RAG Vector Knowledge</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono">
            {docSummary.totalDocuments} docs · {docSummary.totalChunks} chunks
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{docSummary.embeddedChunks} vector-embedded chunks</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">30-Day Tokens &amp; Feedback</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono">
            {(metrics?.summary?.totalTokens30d ?? 0).toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Helpful: {metrics?.summary?.thumbsUp ?? 0} · Avg {metrics?.summary?.avgLatencyMs ?? 0}ms
          </p>
        </div>
      </div>

      <form onSubmit={handleSaveConfig} className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#635BDB]" />
              <span>AI Provider, Governance &amp; Module Controls</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              API credentials (GEMINI_API_KEY / OPENAI_API_KEY) are read strictly from server environment secrets and never stored in MongoDB or exposed to browsers.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className={`px-2.5 py-1 rounded-md border ${status?.providersConfigured?.gemini ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'}`}>
              Gemini Env: {status?.providersConfigured?.gemini ? 'Configured' : 'Missing'}
            </span>
            <span className={`px-2.5 py-1 rounded-md border ${status?.providersConfigured?.openai ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'}`}>
              OpenAI Env: {status?.providersConfigured?.openai ? 'Configured' : 'Optional'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Active LLM Provider</label>
            <select value={config.provider} onChange={(e) => setConfig({ ...config, provider: e.target.value as 'gemini' | 'openai' })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="gemini">Google Gemini (Default)</option>
              <option value="openai">OpenAI</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Gemini Model</label>
            <input value={config.model} onChange={(e) => setConfig({ ...config, model: e.target.value })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Gemini Embedding Model</label>
            <input value={config.embeddingModel} onChange={(e) => setConfig({ ...config, embeddingModel: e.target.value })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Vector Retrieval Engine</label>
            <select value={config.vectorProvider} onChange={(e) => setConfig({ ...config, vectorProvider: e.target.value as 'mongodb' | 'mongodb_atlas' })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="mongodb">MongoDB Cosine + Hybrid (Universal)</option>
              <option value="mongodb_atlas">MongoDB Atlas $vectorSearch</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily AI Request Limit</label>
            <input type="number" min={20} max={10000} value={config.dailyRequestLimit} onChange={(e) => setConfig({ ...config, dailyRequestLimit: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Max Records / Memory Window</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={3} max={25} value={config.maxResults} onChange={(e) => setConfig({ ...config, maxResults: Number(e.target.value) })} title="Max Records per Tool Query" className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input type="number" min={2} max={20} value={config.maxHistoryMessages} onChange={(e) => setConfig({ ...config, maxHistoryMessages: Number(e.target.value) })} title="Chat Memory Window" className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Master AI Platform Toggle</p>
              <p className="text-xs text-slate-500">Controls global availability of all AI intelligence, search, communication, and assistant features.</p>
            </div>
            <input type="checkbox" checked={config.enabled} onChange={(e) => setConfig({ ...config, enabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-[#635BDB]" />
          </label>
          <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Allow User-Confirmed CRM Write Actions</p>
              <p className="text-xs text-slate-500">Permits updating lead statuses, adding notes, scheduling follow-ups, and moving deal stages after explicit user confirmation.</p>
            </div>
            <input type="checkbox" checked={config.allowWriteActions} onChange={(e) => setConfig({ ...config, allowWriteActions: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-[#635BDB]" />
          </label>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">Per-Module Feature Controls</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {MODULE_META.map((mod) => (
              <label key={mod.key} className="flex items-start justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{mod.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{mod.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={config.modules?.[mod.key] !== false}
                  onChange={(e) => handleToggleModule(mod.key, e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#635BDB]"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold">
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save AI Settings'}</span>
          </button>
        </div>
      </form>

      {/* AI Workflow Automation Rules */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#635BDB]" />
              <span>AI Workflow Automation Rules</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Safe, non-destructive CRM automations that create notes, notifications, or follow-up tasks on lifecycle events without ever sending external messages automatically.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateRule} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Create New AI Automation Rule</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              minLength={3}
              value={newRule.name}
              onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
              placeholder="Rule name (e.g., Auto-Brief New High-Budget Leads)"
              className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <select
              value={newRule.trigger}
              onChange={(e) => setNewRule({ ...newRule, trigger: e.target.value as AiAutomationRuleItem['trigger'] })}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {Object.entries(TRIGGER_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
            <select
              value={newRule.action}
              onChange={(e) => setNewRule({ ...newRule, action: e.target.value as AiAutomationRuleItem['action'] })}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {Object.entries(ACTION_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <select
              value={newRule.lead_status}
              onChange={(e) => setNewRule({ ...newRule, lead_status: e.target.value })}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Condition: Any Lead Status</option>
              <option value="New">Status = New</option>
              <option value="Contacted">Status = Contacted</option>
              <option value="Qualified">Status = Qualified</option>
              <option value="Proposal Sent">Status = Proposal Sent</option>
            </select>
            <input
              type="number"
              min={0}
              value={newRule.min_budget}
              onChange={(e) => setNewRule({ ...newRule, min_budget: e.target.value })}
              placeholder="Optional min budget (₹ INR)"
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <div className="flex justify-end">
              <button type="submit" disabled={creatingRule} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold">
                <Plus className="h-3.5 w-3.5" />
                <span>{creatingRule ? 'Creating...' : 'Add Rule'}</span>
              </button>
            </div>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-3">Rule</th>
                <th className="py-2.5 px-3">Trigger</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Runs</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-5 px-3 text-center text-slate-500">
                    No automation rules configured yet.
                  </td>
                </tr>
              ) : (
                rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{rule.name}</p>
                      {rule.description && <p className="text-[11px] text-slate-500">{rule.description}</p>}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300">
                      {TRIGGER_LABELS[rule.trigger] || rule.trigger}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300">
                      {ACTION_LABELS[rule.action] || rule.action}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {rule.runCount || 0}
                      {rule.lastRunAt && (
                        <span className="block text-[10px] text-slate-400">{formatDateTime(rule.lastRunAt)}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleRule(rule)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          rule.enabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {rule.enabled ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        disabled={runningRuleId === rule.id}
                        onClick={() => handleTestRunRule(rule)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#635BDB] text-[11px] font-medium text-slate-700 dark:text-slate-200"
                      >
                        {runningRuleId === rule.id ? (
                          <Loader2 className="h-3 w-3 animate-spin text-[#635BDB]" />
                        ) : (
                          <Play className="h-3 w-3 text-[#635BDB]" />
                        )}
                        <span>Test Run</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule)}
                        aria-label={`Delete ${rule.name}`}
                        className="text-slate-400 hover:text-rose-600 p-1 align-middle"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {ruleLogs.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Recent Automation Execution History</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                    <th className="py-2 px-3">Time</th>
                    <th className="py-2 px-3">Rule</th>
                    <th className="py-2 px-3">Target</th>
                    <th className="py-2 px-3">Outcome</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ruleLogs.slice(0, 12).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">{log.ruleName}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{log.targetLabel || '—'}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400 max-w-xs truncate">{log.summary || log.errorMessage || '—'}</td>
                      <td className="py-2 px-3">
                        <StatusLabel status={log.status === 'success' ? 'Active' : log.status === 'skipped' ? 'Pending' : 'At Risk'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* RAG Knowledge Base */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Database className="h-4 w-4 text-[#635BDB]" />
              <span>RAG Knowledge Base &amp; CRM Sync</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Sync live lead notes, deal context, activity outcomes, and custom company SOPs/FAQs into the RBAC-filtered vector store.</p>
          </div>
          <button type="button" disabled={reindexing} onClick={handleReindex} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#635BDB] text-xs font-semibold text-slate-800 dark:text-slate-100">
            {reindexing ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#635BDB]" /> : <RefreshCw className="h-3.5 w-3.5 text-[#635BDB]" />}
            <span>{reindexing ? 'Re-indexing CRM...' : 'Re-index CRM Knowledge'}</span>
          </button>
        </div>

        <form onSubmit={handleCreateDoc} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Add Internal SOP, FAQ, or Sales Playbook Document</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required minLength={3} value={newDoc.title} onChange={(e) => setNewDoc({ ...newDoc, title: e.target.value })} placeholder="Document title (e.g., Enterprise Pricing Policy)" className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <select value={newDoc.sourceType} onChange={(e) => setNewDoc({ ...newDoc, sourceType: e.target.value as 'crm_doc' | 'faq' | 'sop' })} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="sop">SOP / Playbook</option>
              <option value="faq">FAQ</option>
              <option value="crm_doc">CRM Documentation</option>
            </select>
          </div>
          <textarea required minLength={20} rows={3} value={newDoc.content} onChange={(e) => setNewDoc({ ...newDoc, content: e.target.value })} placeholder="Paste policy, workflow instructions, or FAQ text to chunk and embed..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Visibility:</span>
              <select
                value={newDoc.visibility}
                onChange={(e) =>
                  setNewDoc({
                    ...newDoc,
                    visibility: e.target.value as 'public_crm' | 'role_scoped',
                    allowedRoles: e.target.value === 'public_crm' ? ['Admin', 'Manager', 'Sales Executive', 'HR'] : ['Admin', 'Manager', 'Sales Executive'],
                  })
                }
                className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="public_crm">All CRM Roles</option>
                <option value="role_scoped">Sales Roles Only (Excludes HR)</option>
              </select>
            </div>
            <button type="submit" disabled={creatingDoc} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" />
              <span>{creatingDoc ? 'Indexing...' : 'Index Document'}</span>
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-3">Knowledge Source</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Scope</th>
                <th className="py-2.5 px-3">Chunks</th>
                <th className="py-2.5 px-3">Last Indexed</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {docs.slice(0, 20).map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">{doc.title}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{doc.sourceType}</td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-500">{doc.visibility}</td>
                  <td className="py-2.5 px-3 font-mono">{doc.chunkCount}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{doc.lastIndexedAt ? formatDateTime(doc.lastIndexedAt) : '—'}</td>
                  <td className="py-2.5 px-3 text-right">
                    <button type="button" onClick={() => handleDeleteDoc(doc.id, doc.title)} aria-label={`Remove ${doc.title}`} className="text-slate-400 hover:text-rose-600 p-1">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {metrics?.recentLogs && metrics.recentLogs.length > 0 && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">Recent AI Execution Telemetry (Admin Only)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3">Operation / Intent</th>
                  <th className="py-2 px-3">Tools</th>
                  <th className="py-2 px-3">Latency</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {metrics.recentLogs.map((log: any) => (
                  <tr key={log.id}>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                    <td className="py-2 px-3">{log.userRole || '—'}</td>
                    <td className="py-2 px-3 font-mono text-[11px]">{log.operation} · {log.intent || 'n/a'}</td>
                    <td className="py-2 px-3 text-[11px] text-slate-500 max-w-[180px] truncate">{(log.toolsInvoked || []).join(', ') || '—'}</td>
                    <td className="py-2 px-3 font-mono text-[11px]">{log.latencyMs}ms</td>
                    <td className="py-2 px-3"><StatusLabel status={log.status === 'success' ? 'Active' : 'At Risk'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
