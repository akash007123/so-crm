import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import type { AiLeadPrediction, LeadEngagementMetrics } from '../../types/crm';
import { formatDateTime } from '../ui/Primitives';

function getProbabilityTone(prob: number) {
  if (prob >= 70) {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bar: 'bg-emerald-500',
      label: 'Likely to convert',
    };
  }
  if (prob >= 40) {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      bar: 'bg-amber-500',
      label: 'Moderate potential',
    };
  }
  return {
    text: 'text-rose-700 dark:text-rose-400',
    bar: 'bg-rose-500',
    label: 'Low probability',
  };
}

export function AiLeadScoringPanel({
  conversionProbability,
  engagementScore,
  engagementMetrics,
  prediction,
  predicting,
  error,
  canPredict,
  onPredict,
}: {
  conversionProbability?: number | null;
  engagementScore?: number;
  engagementMetrics?: LeadEngagementMetrics;
  prediction?: AiLeadPrediction | null;
  predicting: boolean;
  error?: string;
  canPredict: boolean;
  onPredict: () => void;
}) {
  const metrics = engagementMetrics || prediction?.engagement_snapshot;
  const prob =
    typeof prediction?.conversion_probability === 'number'
      ? prediction.conversion_probability
      : typeof conversionProbability === 'number'
        ? conversionProbability
        : null;
  const hasPrediction = prob !== null;
  const tone = hasPrediction ? getProbabilityTone(prob) : null;
  const liveEngagement = metrics?.engagement_score ?? engagementScore ?? 0;

  return (
    <section
      aria-label="AI Conversion Prediction"
      className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <TrendingUp className="h-4 w-4 text-[#635BDB] dark:text-[#A5B4FC] shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-display font-bold text-slate-950 dark:text-white">
              AI Conversion Probability
            </h3>
            {prediction?.confidence && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                · {prediction.confidence} confidence
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {prediction?.predicted_at
              ? `Predicted ${formatDateTime(prediction.predicted_at)}${prediction.model ? ` · ${prediction.model}` : ''}`
              : 'Uses live email replies, completed activities, follow-up recency, and CRM conversion benchmarks.'}
          </p>
        </div>

        {canPredict && (
          <button
            type="button"
            disabled={predicting}
            onClick={onPredict}
            className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {predicting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{predicting ? 'Analyzing...' : hasPrediction ? 'Refresh AI Score' : 'Predict Conversion'}</span>
          </button>
        )}
      </div>

      {/* Probability Bar & Headline Figures */}
      {hasPrediction && tone ? (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <div className="flex items-baseline gap-2.5">
              <span className={`text-3xl font-display font-bold font-mono tabular-nums ${tone.text}`}>
                {prob}%
              </span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {tone.label}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {typeof prediction?.predicted_days_to_close === 'number' && prediction.predicted_days_to_close > 0 && (
                <span>Est. close in {prediction.predicted_days_to_close}d</span>
              )}
              <span>Engagement {liveEngagement}/100</span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
              style={{ width: `${Math.max(3, Math.min(100, prob))}%` }}
            />
          </div>

          {prediction?.summary && (
            <p className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
              {prediction.summary}
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/40 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              No AI prediction generated yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Run AI conversion prediction to evaluate engagement velocity, email responsiveness, and close likelihood.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
            Engagement {liveEngagement}/100
          </span>
        </div>
      )}

      {/* Live Engagement Metrics Strip (Always Real MongoDB Data) */}
      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Email Reply Rate</span>
            </p>
            <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {metrics.email_reply_rate}%
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {metrics.inbound_emails} in · {metrics.outbound_emails} out
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Activities</span>
            </p>
            <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {metrics.completed_activities} / {metrics.total_activities}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {metrics.overdue_activities > 0 ? `${metrics.overdue_activities} overdue` : 'On schedule'}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">High-Intent Touches</p>
            <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {metrics.high_intent_activities}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              Demos, calls, meetings
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Last Touch</span>
            </p>
            <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {metrics.days_since_last_touch === null
                ? 'None'
                : metrics.days_since_last_touch === 0
                  ? 'Today'
                  : `${metrics.days_since_last_touch}d ago`}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              Age {metrics.lead_age_days}d · {metrics.notes_count} notes
            </p>
          </div>
        </div>
      )}

      {/* Error Notice (Never Masked With Fake Predictions) */}
      {error && (
        <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{error}</p>
        </div>
      )}

      {/* Positive Signals & Risk Factors */}
      {prediction && ((prediction.positive_factors?.length ?? 0) > 0 || (prediction.risk_factors?.length ?? 0) > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          {prediction.positive_factors && prediction.positive_factors.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Conversion Drivers</span>
              </p>
              <ul className="space-y-2">
                {prediction.positive_factors.map((item, idx) => (
                  <li key={idx} className="text-xs leading-relaxed">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.factor}
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 capitalize shrink-0">
                        {item.impact}
                      </span>
                    </div>
                    {item.evidence && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.evidence}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {prediction.risk_factors && prediction.risk_factors.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Risk Signals</span>
              </p>
              <ul className="space-y-2">
                {prediction.risk_factors.map((item, idx) => (
                  <li key={idx} className="text-xs leading-relaxed">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.factor}
                      </span>
                      <span className="text-[11px] text-amber-700 dark:text-amber-400 capitalize shrink-0">
                        {item.impact}
                      </span>
                    </div>
                    {item.evidence && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.evidence}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Recommended Next Best Action */}
      {prediction?.next_best_action && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5 text-xs">
          <ArrowRight className="h-4 w-4 text-[#635BDB] dark:text-[#A5B4FC] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <span className="font-semibold text-slate-900 dark:text-slate-100">Next best action: </span>
            <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {prediction.next_best_action}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
