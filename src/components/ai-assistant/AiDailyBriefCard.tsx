import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  fetchWorkspaceDailyBrief,
  type AiDailyBriefResult,
} from '../../services/aiService';
import type { PageId } from '../../types/crm';
import { formatCurrency } from '../ui/Primitives';

export function AiDailyBriefCard({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { user, hasPermission } = useAuth();
  const [brief, setBrief] = useState<AiDailyBriefResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'contacts' | 'drafts' | 'cold'>('contacts');
  const [creatingLeadId, setCreatingLeadId] = useState<string | null>(null);
  const [createdIds, setCreatedIds] = useState<Record<string, boolean>>({});

  const loadBrief = async () => {
    setLoading(true);
    try {
      const res = await fetchWorkspaceDailyBrief();
      setBrief(res);
    } catch {
      setBrief(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role !== 'HR') {
      loadBrief();
    } else {
      setLoading(false);
    }
  }, [user?.id, user?.role]);

  if (!user || user.role === 'HR') return null;

  const handleConfirmCreateTask = async (draft: AiDailyBriefResult['suggestedTaskDrafts'][number]) => {
    setCreatingLeadId(draft.leadId);
    try {
      await apiFetch('/activities', {
        method: 'POST',
        body: JSON.stringify({
          activity_type: draft.activity_type,
          title: draft.title,
          description: `Scheduled from AI Daily Work Brief. Reason: ${draft.reason}`,
          lead_id: draft.leadId,
          assigned_to: user.id,
          due_date: draft.due_date,
          priority: draft.priority,
          status: 'Scheduled',
        }),
      });
      setCreatedIds((prev) => ({ ...prev, [draft.leadId]: true }));
      toast.success(`Scheduled "${draft.title}" for ${draft.due_date}.`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not schedule activity.');
    } finally {
      setCreatingLeadId(null);
    }
  };

  if (loading && !brief) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-2.5 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-[#635BDB]" />
        <span>Preparing your daily AI work briefing...</span>
      </div>
    );
  }

  if (!brief || brief.mode === 'hr_scope') return null;

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-r from-[#635BDB]/[0.06] via-transparent to-transparent">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-[#635BDB]/12 dark:bg-[#635BDB]/25 text-[#635BDB] dark:text-[#A5B4FC] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                {brief.greeting} — AI Daily Sales Brief
              </h2>
              {brief.stats.overdueLeadFollowUps + brief.stats.overdueActivities > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                  <AlertCircle className="h-3 w-3" />
                  {brief.stats.overdueLeadFollowUps + brief.stats.overdueActivities} overdue
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
              {brief.summary}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadBrief}
            title="Refresh daily brief"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors"
          >
            <span>{expanded ? 'Hide Action Queue' : 'Open Action Queue'}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[
                { id: 'contacts', label: `Who to Contact (${brief.priorityContacts.length})` },
                { id: 'drafts', label: `Follow-up Drafts (${brief.suggestedTaskDrafts.length})` },
                { id: 'cold', label: `Going Cold (${brief.goingColdLeads.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === t.id
                      ? 'bg-[#635BDB]/12 text-[#4F46E5] dark:text-[#C7D2FE]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-xs font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1"
            >
              <span>Go to Leads</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {activeTab === 'contacts' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {brief.priorityContacts.length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full py-2">
                  No open leads queued right now.
                </p>
              ) : (
                brief.priorityContacts.map((lead) => (
                  <div
                    key={lead.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1120] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {lead.full_name} · {lead.company_name}
                      </p>
                      <span className="text-[10px] font-mono font-semibold text-[#635BDB] dark:text-[#A5B4FC] shrink-0">
                        {formatCurrency(lead.estimated_budget)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                      {lead.reasons.join(' · ') || 'Active open prospect'}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3 w-3 text-amber-500" />
                        {lead.score_tier} ({lead.lead_score})
                      </span>
                      <span>{lead.suggestedChannel}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'drafts' && (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-500">
                Suggested follow-up tasks based on overdue dates and lead priority — click Schedule to confirm creation.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {brief.suggestedTaskDrafts.map((draft) => {
                  const isDone = Boolean(createdIds[draft.leadId]);
                  return (
                    <div
                      key={draft.leadId}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1120] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {draft.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {draft.activity_type} · Due {draft.due_date} · {draft.reason}
                        </p>
                      </div>
                      {hasPermission('activities:create') && (
                        <button
                          type="button"
                          disabled={isDone || creatingLeadId === draft.leadId}
                          onClick={() => handleConfirmCreateTask(draft)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                            isDone
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-[#635BDB] hover:bg-[#5249C9] text-white'
                          }`}
                        >
                          {creatingLeadId === draft.leadId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isDone ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <CalendarPlus className="h-3.5 w-3.5" />
                          )}
                          <span>{isDone ? 'Scheduled' : 'Schedule'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'cold' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {brief.goingColdLeads.length === 0 ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 col-span-full py-2">
                  Great follow-up hygiene — no open leads have been untouched for 7+ days.
                </p>
              ) : (
                brief.goingColdLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="p-3 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-1"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {lead.full_name} · {lead.company_name}
                    </p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {lead.daysUntouched} days since last touch · {formatCurrency(lead.estimated_budget)}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
