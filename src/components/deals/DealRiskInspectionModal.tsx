import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import { CRM_BTN_PRIMARY, CRM_BTN_SECONDARY } from '../ui/CrmDesignSystem';
import { formatCurrency, formatDateTime, Modal } from '../ui/Primitives';
import type { Deal, DealAiRiskAssessment, DealRiskLevel, DealTelemetrySignals } from '../../types/crm';

function getRiskAccent(level: DealRiskLevel) {
  switch (level) {
    case 'Critical':
    case 'High':
      return {
        dot: 'bg-rose-500',
        text: 'text-rose-700 dark:text-rose-300',
        bar: 'bg-rose-500',
        border: 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25',
      };
    case 'Medium':
      return {
        dot: 'bg-amber-500',
        text: 'text-amber-700 dark:text-amber-300',
        bar: 'bg-amber-500',
        border: 'border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25',
      };
    default:
      return {
        dot: 'bg-emerald-500',
        text: 'text-emerald-700 dark:text-emerald-300',
        bar: 'bg-emerald-500',
        border: 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20',
      };
  }
}

export function DealRiskInspectionModal({
  deal,
  onClose,
  onUpdated,
}: {
  deal: Deal | null;
  onClose: () => void;
  onUpdated: (
    dealId: string,
    assessment: DealAiRiskAssessment,
    telemetry?: DealTelemetrySignals | null
  ) => void;
}) {
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!deal) return null;

  const ai = deal.ai_risk_assessment;
  const telemetry = deal.telemetry_signals;
  const effectiveLevel: DealRiskLevel =
    ai?.risk_level || telemetry?.baseline_risk_level || 'Low';
  const effectiveScore = ai ? ai.risk_score : telemetry?.baseline_risk_score ?? 0;
  const isStalled = ai ? ai.is_stalled : Boolean(telemetry?.is_stalled);
  const bottlenecks =
    ai && ai.bottlenecks.length > 0
      ? ai.bottlenecks
      : telemetry?.baseline_reasons || [];
  const accent = getRiskAccent(effectiveLevel);

  const handleRunScan = async () => {
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{
        dealId: string;
        ai_risk_assessment: DealAiRiskAssessment;
        telemetry_signals?: DealTelemetrySignals | null;
      }>(`/deals/${deal.id}/ai-risk`, { method: 'POST' });

      onUpdated(deal.id, res.ai_risk_assessment, res.telemetry_signals);
      toast.success(`AI risk assessment updated for "${deal.deal_title}"`);
    } catch (err: any) {
      const msg = err?.message || 'Unable to run AI deal risk analysis.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <Modal
      open={Boolean(deal)}
      onClose={onClose}
      title={`Deal Risk Assessment · ${deal.deal_title}`}
      subtitle={`${deal.company_name} · ${deal.pipeline_stage} · ${formatCurrency(deal.deal_value)}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Risk Overview Box */}
        <div className={`rounded-xl border p-4 space-y-3 ${accent.border}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${accent.dot}`} />
              <span className={`text-sm font-display font-bold ${accent.text}`}>
                {ai ? `AI ${effectiveLevel} Risk` : `${effectiveLevel} Baseline Risk Signal`}
              </span>
              {isStalled && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    Stalled Opportunity
                  </span>
                </>
              )}
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {effectiveScore}/100
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-white/70 dark:bg-slate-900/70 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${accent.bar}`}
              style={{ width: `${Math.max(4, Math.min(100, effectiveScore))}%` }}
            />
          </div>

          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
            {ai?.headline || telemetry?.baseline_headline || 'No active bottlenecks flagged.'}
          </p>

          {ai?.assessed_at && (
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Analyzed {formatDateTime(ai.assessed_at)} {ai.model ? `· ${ai.model}` : ''}
            </p>
          )}
        </div>

        {/* Live Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Days in Stage</p>
            <p className="text-base font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {telemetry?.days_in_stage ?? ai?.days_in_stage ?? 0}d
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Last Activity</p>
            <p className="text-base font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {telemetry?.days_since_touch !== null && telemetry?.days_since_touch !== undefined
                ? `${telemetry.days_since_touch}d ago`
                : ai?.days_since_touch !== null && ai?.days_since_touch !== undefined
                  ? `${ai.days_since_touch}d ago`
                  : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Overdue Tasks</p>
            <p
              className={`text-base font-mono font-bold tabular-nums mt-0.5 ${
                (telemetry?.overdue_activities ?? ai?.overdue_activities ?? 0) > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {telemetry?.overdue_activities ?? ai?.overdue_activities ?? 0}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Close Window</p>
            <p
              className={`text-base font-mono font-bold tabular-nums mt-0.5 ${
                telemetry?.is_overdue_close
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {telemetry?.days_until_close === null || telemetry?.days_until_close === undefined
                ? 'Unset'
                : telemetry.days_until_close < 0
                  ? `${Math.abs(telemetry.days_until_close)}d late`
                  : `${telemetry.days_until_close}d`}
            </p>
          </div>
        </div>

        {/* Detected Bottlenecks */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
          <h3 className="text-xs font-display font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Detected Bottlenecks & Signals
          </h3>
          {bottlenecks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>No stalling or overdue bottlenecks detected in current stage telemetry.</span>
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {bottlenecks.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recommended Action */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-1.5">
          <h3 className="text-xs font-display font-bold uppercase tracking-wide text-[#635BDB] dark:text-[#A5B4FC]">
            Recommended Next Action
          </h3>
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            {ai?.recommended_action ||
              'Run a live AI risk scan to generate a tailored unblocking plan from this deal’s stage history and activity log.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button type="button" onClick={onClose} className={CRM_BTN_SECONDARY}>
            Close
          </button>
          {deal.deal_status === 'Open' && (
            <button
              type="button"
              onClick={handleRunScan}
              disabled={analyzing}
              className={CRM_BTN_PRIMARY}
            >
              {analyzing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {analyzing
                  ? 'Analyzing Deal...'
                  : ai
                    ? 'Refresh AI Assessment'
                    : 'Run Live AI Risk Scan'}
              </span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
