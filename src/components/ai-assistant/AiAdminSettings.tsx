import React, { useEffect, useState } from 'react';
import {
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  createAdminKnowledgeSource,
  deleteAdminKnowledgeSource,
  fetchAdminAiConfig,
  fetchAdminAiMetrics,
  fetchAdminKnowledgeSources,
  reindexAdminKnowledge,
  updateAdminAiConfig,
  type AiAdminConfig,
  type AiHealthStatus,
  type AiKnowledgeDoc,
} from '../../services/aiService';
import { SkeletonRows, StatusLabel, formatDateTime } from '../ui/Primitives';

export function AiAdminSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [config, setConfig] = useState<AiAdminConfig | null>(null);
  const [status, setStatus] = useState<AiHealthStatus | null>(null);
  const [docs, setDocs] = useState<AiKnowledgeDoc[]>([]);
  const [docSummary, setDocSummary] = useState({ totalDocuments: 0, totalChunks: 0, embeddedChunks: 0 });
  const [metrics, setMetrics] = useState<any>(null);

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
      const [cfgRes, docsRes, metricsRes] = await Promise.all([
        fetchAdminAiConfig(),
        fetchAdminKnowledgeSources(),
        fetchAdminAiMetrics(),
      ]);
      setConfig(cfgRes.config);
      setStatus(cfgRes.status);
      setDocs(docsRes.documents || []);
      setDocSummary(docsRes.summary || { totalDocuments: 0, totalChunks: 0, embeddedChunks: 0 });
      setMetrics(metricsRes);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load AI Assistant administration panel.');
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
      setConfig(res.config);
      setStatus(res.status);
      toast.success('AI Assistant configuration saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save AI configuration.');
    } finally {
      setSaving(false);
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Provider Readiness</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1">
            {status?.ready ? 'Connected' : 'Env Key Needed'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">
            {status?.provider} · {status?.activeModel}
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
          <p className="text-xs text-slate-500">30-Day AI Requests</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono">
            {metrics?.summary?.totalRequests30d ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Avg latency {metrics?.summary?.avgLatencyMs ?? 0}ms · {metrics?.summary?.errorCount ?? 0} errors
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">30-Day Tokens &amp; Feedback</p>
          <p className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono">
            {(metrics?.summary?.totalTokens30d ?? 0).toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Helpful: {metrics?.summary?.thumbsUp ?? 0} · Needs work: {metrics?.summary?.thumbsDown ?? 0}
          </p>
        </div>
      </div>

      <form onSubmit={handleSaveConfig} className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#635BDB]" />
              <span>AI Provider, Models &amp; Vector Store</span>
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
            <label className="block text-xs font-medium mb-1">Gemini Chat Model</label>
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
            <label className="block text-xs font-medium mb-1">Max Records per Tool Query</label>
            <input type="number" min={3} max={25} value={config.maxResults} onChange={(e) => setConfig({ ...config, maxResults: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Memory Window (Messages)</label>
            <input type="number" min={2} max={20} value={config.maxHistoryMessages} onChange={(e) => setConfig({ ...config, maxHistoryMessages: Number(e.target.value) })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Enable AI CRM Assistant</p>
              <p className="text-xs text-slate-500">Allows authenticated CRM users to query their authorized live data and RAG knowledge base.</p>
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

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold">
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save AI Settings'}</span>
          </button>
        </div>
      </form>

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
