import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  generateAnalyticsInsightsApi,
  type AiAnalyticsInsightsResult,
} from '../../services/aiService';

export function AiAnalyticsInsightsPanel({ range }: { range: string }) {
  const [insights, setInsights] = useState<AiAnalyticsInsightsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const validRange = (['all', '30d', '90d', '1y'].includes(range) ? range : 'all') as
        | 'all'
        | '30d'
        | '90d'
        | '1y';
      const res = await generateAnalyticsInsightsApi(validRange);
      setInsights(res);
    } catch (err: any) {
      const msg = err?.message || 'Unable to generate AI analytics insights.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden no-print">
      <div className="px-5 py-3.5 bg-slate-50/75 dark:bg-slate-900/45 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#635BDB]/12 dark:bg-[#635BDB]/25 text-[#635BDB] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
            <Brain className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
              AI Revenue &amp; Manager Intelligence
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Interprets exact live MongoDB metrics into bottlenecks, coaching cues, and priority actions.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{loading ? 'Analyzing Pipeline...' : insights ? 'Refresh AI Insights' : 'Generate AI Insights'}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 text-xs text-rose-700 dark:text-rose-300 bg-rose-50/60 dark:bg-rose-950/30">
          {error}
        </div>
      )}

      {insights && !loading && (
        <div className="p-5 space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold uppercase tracking-wide text-[#635BDB] dark:text-[#A5B4FC]">
                Executive Summary ({insights.verifiedMetrics?.scope || 'scoped'} · {insights.verifiedMetrics?.range || range})
              </span>
              <span className="font-mono text-slate-400">
                {insights.mode === 'live_ai' ? `${insights.provider} · ${insights.model}` : 'Deterministic CRM Engine'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {insights.executiveSummary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <span>Key Performance Highlights</span>
              </p>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc pl-4">
                {insights.keyHighlights.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/30 dark:bg-amber-950/15 space-y-2">
              <p className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Bottlenecks &amp; Pipeline Risks</span>
              </p>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                {insights.bottlenecksAndRisks.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Lightbulb className="h-4 w-4 text-[#635BDB]" />
                <span>Coaching &amp; Source Strategy</span>
              </p>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc pl-4">
                {insights.coachingRecommendations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-[#635BDB]/25 bg-[#635BDB]/[0.04] dark:bg-[#635BDB]/10 space-y-2">
              <p className="font-semibold text-[#4F46E5] dark:text-[#C7D2FE] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#635BDB]" />
                <span>Immediate Priority Actions</span>
              </p>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-200 list-disc pl-4">
                {insights.priorityActions.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
