import React, { useEffect, useState } from 'react';
import { Clock, Pause, Play, Send, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import { CRM_BTN_PRIMARY, CRM_BTN_SECONDARY } from '../ui/CrmDesignSystem';
import { formatDateTime, StatusLabel } from '../ui/Primitives';
import type { EmailSequenceEnrollment } from '../../types/crm';

export function LeadSequenceEnrollmentsPanel({
  leadId,
  canManage,
  onUpdated,
}: {
  leadId: string;
  canManage: boolean;
  onUpdated?: () => void;
}) {
  const [enrollments, setEnrollments] = useState<EmailSequenceEnrollment[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadEnrollments = async () => {
    try {
      const res = await apiFetch<{ items: EmailSequenceEnrollment[] }>(
        `/emails/sequences/enrollments?lead_id=${encodeURIComponent(leadId)}`
      );
      setEnrollments(res.items || []);
    } catch {
      // Non-critical panel
    }
  };

  useEffect(() => {
    if (leadId) loadEnrollments();
  }, [leadId]);

  if (enrollments.length === 0) return null;

  const handleAdvance = async (id: string) => {
    setBusyId(id);
    try {
      const res = await apiFetch<{ status: string; executed?: boolean; reason?: string }>(
        `/emails/sequences/enrollments/${id}/advance`,
        { method: 'POST' }
      );
      if (res.status === 'executed' || res.executed) {
        toast.success('Next follow-up sequence step sent');
      } else {
        toast.info(res.reason || 'Enrollment updated');
      }
      await loadEnrollments();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to send next sequence step');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatus = async (id: string, status: 'Active' | 'Paused' | 'Cancelled') => {
    setBusyId(id);
    try {
      await apiFetch(`/emails/sequences/enrollments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`Sequence enrollment marked ${status}`);
      await loadEnrollments();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update sequence enrollment');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-slate-800 dark:text-slate-200">
          <Clock className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" />
          Automated Follow-Up Sequences ({enrollments.length})
        </span>
      </div>

      <div className="space-y-2">
        {enrollments.map((enr) => {
          const isBusy = busyId === enr.id;
          return (
            <div
              key={enr.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {enr.sequence_name}
                  </span>
                  <StatusLabel status={enr.status} />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {enr.status === 'Completed'
                    ? `Completed ${enr.total_steps}/${enr.total_steps} steps`
                    : `Step ${Math.min(enr.current_step_index + 1, enr.total_steps)} of ${enr.total_steps} · Trigger: ${enr.trigger_stage}`}
                  {enr.status === 'Active' && enr.next_run_at
                    ? ` · Next send: ${formatDateTime(enr.next_run_at)}`
                    : ''}
                  {enr.status === 'Cancelled' && enr.cancel_reason ? ` · ${enr.cancel_reason}` : ''}
                </p>
              </div>

              {canManage && (enr.status === 'Active' || enr.status === 'Paused') && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {enr.status === 'Active' ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdvance(enr.id)}
                        className={`${CRM_BTN_PRIMARY} h-8 px-2.5 text-[11px]`}
                      >
                        <Send className="h-3 w-3" />
                        <span>{isBusy ? 'Sending...' : 'Send Next'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatus(enr.id, 'Paused')}
                        className={`${CRM_BTN_SECONDARY} h-8 px-2 text-[11px]`}
                      >
                        <Pause className="h-3 w-3" />
                        <span>Pause</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatus(enr.id, 'Active')}
                      className={`${CRM_BTN_SECONDARY} h-8 px-2.5 text-[11px]`}
                    >
                      <Play className="h-3 w-3 text-emerald-500" />
                      <span>Resume</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStatus(enr.id, 'Cancelled')}
                    className="h-8 px-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap shrink-0"
                  >
                    <XCircle className="h-3 w-3" />
                    <span>Stop</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
