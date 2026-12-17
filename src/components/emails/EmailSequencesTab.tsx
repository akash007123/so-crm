import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Edit3,
  Mail,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import { EMAIL_MERGE_VARIABLES } from '../leads/EmailComposerModal';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  CRM_TEXTAREA,
  DataTableShell,
  FilterToolbar,
  FormSection,
} from '../ui/CrmDesignSystem';
import { EmptyState, formatDateTime, Modal, SkeletonRows, StatusLabel } from '../ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import type {
  EmailSequence,
  EmailSequenceEnrollment,
  EmailSequenceStep,
  EmailSequenceTriggerStage,
  EmailTemplate,
  Lead,
} from '../../types/crm';

const TRIGGER_STAGES: EmailSequenceTriggerStage[] = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
];

function formatStepDelay(step: EmailSequenceStep, index: number): string {
  const d = Number(step.delay_days) || 0;
  const h = Number(step.delay_hours) || 0;
  if (d === 0 && h === 0) {
    return index === 0 ? 'Immediate on entry' : 'Immediate after prev';
  }
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  return index === 0 ? `After ${parts.join(' ')}` : `+${parts.join(' ')}`;
}

function createEmptyStep(order: number): EmailSequenceStep {
  return {
    step_order: order,
    delay_days: order === 1 ? 0 : 2,
    delay_hours: 0,
    template_id: null,
    subject_template: '',
    body_template: '',
  };
}

interface SequenceFormState {
  name: string;
  description: string;
  trigger_stage: EmailSequenceTriggerStage;
  enabled: boolean;
  stop_on_stage_change: boolean;
  stop_on_reply: boolean;
  steps: EmailSequenceStep[];
}

const EMPTY_SEQUENCE_FORM: SequenceFormState = {
  name: '',
  description: '',
  trigger_stage: 'New',
  enabled: true,
  stop_on_stage_change: true,
  stop_on_reply: true,
  steps: [createEmptyStep(1), createEmptyStep(2)],
};

export function EmailSequencesTab({
  templates,
  externalSearch = '',
  onEmailsChanged,
  onCountsChange,
}: {
  templates: EmailTemplate[];
  externalSearch?: string;
  onEmailsChanged?: () => void;
  onCountsChange?: (counts: { sequences: number; activeEnrollments: number }) => void;
}) {
  const { user, hasPermission } = useAuth();
  const canManageSequences = user?.role === 'Admin' || user?.role === 'Manager';
  const canOperateEnrollments = hasPermission('leads:update');

  const [sequences, setSequences] = useState<EmailSequence[]>([]);
  const [sequencesLoading, setSequencesLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<EmailSequenceEnrollment[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true);

  const [search, setSearch] = useState(externalSearch);
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [enrollmentStatusFilter, setEnrollmentStatusFilter] = useState<string>('All');
  const [runningDue, setRunningDue] = useState(false);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingSeq, setEditingSeq] = useState<EmailSequence | null>(null);
  const [seqForm, setSeqForm] = useState<SequenceFormState>({ ...EMPTY_SEQUENCE_FORM });
  const [savingSeq, setSavingSeq] = useState(false);
  const [deletingSeq, setDeletingSeq] = useState<EmailSequence | null>(null);

  const [enrollModalSeq, setEnrollModalSeq] = useState<EmailSequence | null>(null);
  const [availableLeads, setAvailableLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [busyEnrollmentId, setBusyEnrollmentId] = useState<string | null>(null);

  useEffect(() => {
    if (externalSearch) setSearch(externalSearch);
  }, [externalSearch]);

  const loadData = async () => {
    setSequencesLoading(true);
    setEnrollmentsLoading(true);
    try {
      const enrQs = new URLSearchParams();
      if (enrollmentStatusFilter !== 'All') enrQs.set('status', enrollmentStatusFilter);
      const [seqRes, enrRes] = await Promise.all([
        apiFetch<{ items: EmailSequence[] }>('/emails/sequences'),
        apiFetch<{ items: EmailSequenceEnrollment[] }>(`/emails/sequences/enrollments?${enrQs.toString()}`),
      ]);
      const seqItems = seqRes.items || [];
      const enrItems = enrRes.items || [];
      setSequences(seqItems);
      setEnrollments(enrItems);
      onCountsChange?.({
        sequences: seqItems.length,
        activeEnrollments: seqItems.reduce((sum, s) => sum + (s.active_enrollments || 0), 0),
      });
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load automated sequences');
    } finally {
      setSequencesLoading(false);
      setEnrollmentsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [enrollmentStatusFilter]);

  const filteredSequences = useMemo(() => {
    return sequences.filter((seq) => {
      if (stageFilter !== 'All' && seq.trigger_stage !== stageFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${seq.name} ${seq.description} ${seq.trigger_stage}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sequences, stageFilter, search]);

  const openCreateSequence = () => {
    setEditingSeq(null);
    setSeqForm({
      ...EMPTY_SEQUENCE_FORM,
      steps: [createEmptyStep(1), createEmptyStep(2)],
    });
    setBuilderOpen(true);
  };

  const openEditSequence = (seq: EmailSequence) => {
    setEditingSeq(seq);
    setSeqForm({
      name: seq.name,
      description: seq.description || '',
      trigger_stage: seq.trigger_stage,
      enabled: seq.enabled,
      stop_on_stage_change: seq.stop_on_stage_change,
      stop_on_reply: seq.stop_on_reply,
      steps:
        seq.steps && seq.steps.length > 0
          ? seq.steps.map((s, idx) => ({ ...s, step_order: idx + 1 }))
          : [createEmptyStep(1)],
    });
    setBuilderOpen(true);
  };

  const updateStepField = (index: number, patch: Partial<EmailSequenceStep>) => {
    setSeqForm((prev) => ({
      ...prev,
      steps: prev.steps.map((st, idx) => (idx === index ? { ...st, ...patch } : st)),
    }));
  };

  const applyTemplateToStep = (index: number, templateId: string) => {
    if (!templateId) {
      updateStepField(index, { template_id: null });
      return;
    }
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    updateStepField(index, {
      template_id: tpl.id,
      subject_template: tpl.subject,
      body_template: tpl.body,
    });
  };

  const addStep = () => {
    setSeqForm((prev) => {
      if (prev.steps.length >= 10) return prev;
      return {
        ...prev,
        steps: [...prev.steps, createEmptyStep(prev.steps.length + 1)],
      };
    });
  };

  const removeStep = (index: number) => {
    setSeqForm((prev) => {
      if (prev.steps.length <= 1) return prev;
      const next = prev.steps
        .filter((_, idx) => idx !== index)
        .map((s, idx) => ({ ...s, step_order: idx + 1 }));
      return { ...prev, steps: next };
    });
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    setSeqForm((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.steps.length) return prev;
      const copy = [...prev.steps];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return {
        ...prev,
        steps: copy.map((s, idx) => ({ ...s, step_order: idx + 1 })),
      };
    });
  };

  const handleSaveSequence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seqForm.name.trim()) {
      toast.error('Sequence name is required.');
      return;
    }
    const invalidStep = seqForm.steps.find(
      (s) => !s.subject_template.trim() || !s.body_template.trim()
    );
    if (invalidStep) {
      toast.error(`Step ${invalidStep.step_order} requires both a subject and message body.`);
      return;
    }

    setSavingSeq(true);
    try {
      const payload = {
        ...seqForm,
        steps: seqForm.steps.map((s, idx) => ({
          step_order: idx + 1,
          delay_days: Math.max(0, Number(s.delay_days) || 0),
          delay_hours: Math.min(23, Math.max(0, Number(s.delay_hours) || 0)),
          template_id: s.template_id || null,
          subject_template: s.subject_template.trim(),
          body_template: s.body_template.trim(),
        })),
      };
      if (editingSeq) {
        await apiFetch(`/emails/sequences/${editingSeq.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Automated email sequence updated');
      } else {
        await apiFetch('/emails/sequences', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Automated email sequence created');
      }
      setBuilderOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save sequence');
    } finally {
      setSavingSeq(false);
    }
  };

  const handleToggleSequence = async (seq: EmailSequence) => {
    try {
      await apiFetch(`/emails/sequences/${seq.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !seq.enabled }),
      });
      toast.success(`${seq.name} ${!seq.enabled ? 'activated' : 'paused'}`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update sequence');
    }
  };

  const handleConfirmDeleteSequence = async () => {
    if (!deletingSeq) return;
    try {
      await apiFetch(`/emails/sequences/${deletingSeq.id}`, { method: 'DELETE' });
      toast.success(`Deleted "${deletingSeq.name}"`);
      setDeletingSeq(null);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to delete sequence');
    }
  };

  const handleProcessDueNow = async () => {
    setRunningDue(true);
    try {
      const res = await apiFetch<{ processed: number; sent: number; cancelled: number }>(
        '/emails/sequences/process-due',
        { method: 'POST' }
      );
      toast.success(
        `Processed ${res.processed} due cadence step(s): ${res.sent} sent, ${res.cancelled} stopped`
      );
      await loadData();
      onEmailsChanged?.();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to process due sequence steps');
    } finally {
      setRunningDue(false);
    }
  };

  const openEnrollModal = async (seq: EmailSequence) => {
    setEnrollModalSeq(seq);
    setSelectedLeadId('');
    setLeadsLoading(true);
    try {
      const res = await apiFetch<{ items: Lead[] }>('/leads?limit=100');
      const eligible = (res.items || []).filter(
        (l) => Boolean(l.email) && !['Converted', 'Lost'].includes(l.lead_status)
      );
      setAvailableLeads(eligible);
      if (eligible.length > 0) {
        const matchingStage = eligible.find((l) => l.lead_status === seq.trigger_stage);
        setSelectedLeadId((matchingStage || eligible[0]).id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load leads');
    } finally {
      setLeadsLoading(false);
    }
  };

  const handleEnrollLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollModalSeq || !selectedLeadId) return;
    setEnrolling(true);
    try {
      await apiFetch(`/emails/sequences/${enrollModalSeq.id}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ lead_id: selectedLeadId }),
      });
      toast.success('Lead enrolled in follow-up sequence');
      setEnrollModalSeq(null);
      await loadData();
      onEmailsChanged?.();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to enroll lead');
    } finally {
      setEnrolling(false);
    }
  };

  const handleAdvanceEnrollment = async (enrollmentId: string) => {
    setBusyEnrollmentId(enrollmentId);
    try {
      const res = await apiFetch<{ status: string; executed?: boolean; reason?: string }>(
        `/emails/sequences/enrollments/${enrollmentId}/advance`,
        { method: 'POST' }
      );
      if (res.status === 'executed' || res.executed) {
        toast.success('Next sequence step sent & logged to lead timeline');
      } else {
        toast.info(res.reason || 'Enrollment updated');
      }
      await loadData();
      onEmailsChanged?.();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to send next sequence step');
    } finally {
      setBusyEnrollmentId(null);
    }
  };

  const handleEnrollmentStatus = async (
    enrollmentId: string,
    status: 'Active' | 'Paused' | 'Cancelled'
  ) => {
    setBusyEnrollmentId(enrollmentId);
    try {
      await apiFetch(`/emails/sequences/enrollments/${enrollmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`Enrollment marked ${status}`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update enrollment status');
    } finally {
      setBusyEnrollmentId(null);
    }
  };

  return (
    <div className="space-y-5">
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search automated sequences by name or trigger stage..."
        hasActiveFilters={Boolean(search.trim() || stageFilter !== 'All')}
        onResetFilters={() => {
          setSearch('');
          setStageFilter('All');
        }}
      >
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          aria-label="Filter sequences by trigger stage"
          className={CRM_SELECT}
        >
          <option value="All">All Trigger Stages</option>
          {TRIGGER_STAGES.map((stage) => (
            <option key={stage} value={stage}>
              Stage: {stage}
            </option>
          ))}
        </select>
        {canManageSequences && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleProcessDueNow}
              disabled={runningDue}
              className={CRM_BTN_SECONDARY}
            >
              <Clock className={`h-3.5 w-3.5 ${runningDue ? 'animate-spin' : ''}`} />
              <span>{runningDue ? 'Running Due...' : 'Run Due Steps Now'}</span>
            </button>
            <button type="button" onClick={openCreateSequence} className={CRM_BTN_PRIMARY}>
              <Plus className="h-3.5 w-3.5" />
              <span>New Sequence</span>
            </button>
          </div>
        )}
      </FilterToolbar>

      {/* Automated Sequences List */}
      <DataTableShell>
        {sequencesLoading ? (
          <SkeletonRows rows={3} />
        ) : filteredSequences.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No automated email sequences match your filter"
              description="Configure stage-triggered multi-step follow-up sequences so leads receive timely outreach automatically when entering pipeline stages."
              actionLabel={canManageSequences ? 'Create Sequence' : undefined}
              onAction={canManageSequences ? openCreateSequence : undefined}
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredSequences.map((seq) => (
              <div
                key={seq.id}
                className="p-4 sm:px-5 flex flex-col xl:flex-row xl:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                      {seq.name}
                    </h2>
                    <StatusLabel status={seq.enabled ? 'Active' : 'Paused'} />
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                      Trigger: {seq.trigger_stage}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {seq.steps.length} {seq.steps.length === 1 ? 'step' : 'steps'}
                    </span>
                  </div>

                  {seq.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {seq.description}
                    </p>
                  )}

                  {/* Step cadence timeline */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {seq.steps.map((step, idx) => (
                      <React.Fragment key={`${seq.id}-step-${idx}`}>
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-2 py-1 text-[11px]">
                          <span className="font-mono font-semibold text-[#635BDB] dark:text-[#A5B4FC]">
                            S{idx + 1}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {formatStepDelay(step, idx)}
                          </span>
                        </div>
                        {idx < seq.steps.length - 1 && (
                          <span className="text-slate-300 dark:text-slate-600 text-xs">→</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
                    <span>Enrolled: {seq.enrolled_count || 0}</span>
                    <span>·</span>
                    <span>Active: {seq.active_enrollments || 0}</span>
                    <span>·</span>
                    <span>Emails Sent: {seq.sent_emails_count || 0}</span>
                    <span>·</span>
                    <span>Completed: {seq.completed_count || 0}</span>
                    <span>·</span>
                    <span className="font-sans">
                      {seq.stop_on_stage_change ? 'Stops on stage exit' : 'Continues on stage exit'}
                      {seq.stop_on_reply ? ' · Stops on reply' : ''}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canOperateEnrollments && (
                    <button
                      type="button"
                      onClick={() => openEnrollModal(seq)}
                      className={CRM_BTN_PRIMARY}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Enroll Lead</span>
                    </button>
                  )}
                  {canManageSequences && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleSequence(seq)}
                        className={CRM_BTN_SECONDARY}
                      >
                        {seq.enabled ? (
                          <>
                            <Pause className="h-3.5 w-3.5 text-amber-500" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditSequence(seq)}
                        className={CRM_BTN_SECONDARY}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSeq(seq)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Delete sequence"
                        aria-label={`Delete ${seq.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </DataTableShell>

      {/* Active & Historical Lead Enrollments Queue */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
              Enrolled Leads & Follow-Up Queue
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Leads automatically enrolled when entering matching stages or manually queued for cadence follow-up.
            </p>
          </div>
          <select
            value={enrollmentStatusFilter}
            onChange={(e) => setEnrollmentStatusFilter(e.target.value)}
            aria-label="Filter enrollments by status"
            className={CRM_SELECT}
          >
            <option value="All">All Enrollment Statuses</option>
            <option value="Active">Active</option>
            <option value="Paused">Paused</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <DataTableShell>
          {enrollmentsLoading ? (
            <SkeletonRows rows={3} />
          ) : enrollments.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No lead enrollments found for this filter. Activate a sequence or click &ldquo;Enroll Lead&rdquo; above to begin a follow-up cadence.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrollments.map((enr) => {
                const isBusy = busyEnrollmentId === enr.id;
                const completedSteps = enr.current_step_index;
                const progressLabel =
                  enr.status === 'Completed'
                    ? `Completed ${enr.total_steps}/${enr.total_steps} steps`
                    : `Step ${Math.min(completedSteps + 1, enr.total_steps)} of ${enr.total_steps} (${completedSteps} sent)`;

                return (
                  <div
                    key={enr.id}
                    className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                          {enr.lead_name || 'Lead'}
                        </span>
                        {enr.company_name && (
                          <span className="text-slate-500 dark:text-slate-400">
                            · {enr.company_name}
                          </span>
                        )}
                        {enr.lead_code && (
                          <span className="font-mono text-[11px] text-slate-400">
                            ({enr.lead_code})
                          </span>
                        )}
                        <StatusLabel status={enr.status} />
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                          {enr.sequence_name}
                        </span>{' '}
                        · <span className="font-mono tabular-nums">{progressLabel}</span>
                        {enr.lead_status ? ` · Lead Stage: ${enr.lead_status}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                        {enr.status === 'Active' && enr.next_run_at
                          ? `Next scheduled send: ${formatDateTime(enr.next_run_at)}`
                          : enr.status === 'Cancelled' && enr.cancel_reason
                            ? `Stopped: ${enr.cancel_reason}`
                            : `Enrolled: ${formatDateTime(enr.enrolled_at)}`}
                      </p>
                    </div>

                    {canOperateEnrollments && (enr.status === 'Active' || enr.status === 'Paused') && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {enr.status === 'Active' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvanceEnrollment(enr.id)}
                              className={CRM_BTN_PRIMARY}
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>{isBusy ? 'Sending...' : 'Send Next Step'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleEnrollmentStatus(enr.id, 'Paused')}
                              className={CRM_BTN_SECONDARY}
                            >
                              <Pause className="h-3.5 w-3.5" />
                              <span>Pause</span>
                            </button>
                          </>
                        )}
                        {enr.status === 'Paused' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleEnrollmentStatus(enr.id, 'Active')}
                            className={CRM_BTN_SECONDARY}
                          >
                            <Play className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Resume</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleEnrollmentStatus(enr.id, 'Cancelled')}
                          className="h-9 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Stop</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </DataTableShell>
      </div>

      {/* Multi-Step Sequence Builder Modal */}
      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title={
          editingSeq
            ? `Edit Automated Sequence · ${editingSeq.name}`
            : 'Create Multi-Step Automated Follow-Up Sequence'
        }
        subtitle="Automatically send timed follow-up steps whenever leads enter the configured pipeline stage."
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSaveSequence} className="space-y-5">
          <FormSection title="Trigger & Exit Rules">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>Sequence Name *</label>
                <input
                  required
                  value={seqForm.name}
                  onChange={(e) => setSeqForm({ ...seqForm, name: e.target.value })}
                  placeholder="e.g., Qualified Lead 3-Step Demo Cadence"
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Trigger Pipeline Stage *</label>
                <select
                  value={seqForm.trigger_stage}
                  onChange={(e) =>
                    setSeqForm({
                      ...seqForm,
                      trigger_stage: e.target.value as EmailSequenceTriggerStage,
                    })
                  }
                  className={`${CRM_SELECT} w-full`}
                >
                  {TRIGGER_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      When lead enters: {stage}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <label className={CRM_LABEL}>Description</label>
              <input
                value={seqForm.description}
                onChange={(e) => setSeqForm({ ...seqForm, description: e.target.value })}
                placeholder="Briefly describe the goal of this follow-up cadence..."
                className={CRM_INPUT}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seqForm.enabled}
                  onChange={(e) => setSeqForm({ ...seqForm, enabled: e.target.checked })}
                  className="rounded border-slate-300 dark:border-slate-600 accent-[#635BDB]"
                />
                <span>Active (auto-enroll leads entering trigger stage)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seqForm.stop_on_stage_change}
                  onChange={(e) =>
                    setSeqForm({ ...seqForm, stop_on_stage_change: e.target.checked })
                  }
                  className="rounded border-slate-300 dark:border-slate-600 accent-[#635BDB]"
                />
                <span>Stop automatically if lead exits stage</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seqForm.stop_on_reply}
                  onChange={(e) => setSeqForm({ ...seqForm, stop_on_reply: e.target.checked })}
                  className="rounded border-slate-300 dark:border-slate-600 accent-[#635BDB]"
                />
                <span>Stop automatically on inbound reply</span>
              </label>
            </div>
          </FormSection>

          <FormSection title={`Follow-Up Steps (${seqForm.steps.length}/10)`}>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Supported merge variables:</span>
                {EMAIL_MERGE_VARIABLES.map((v) => (
                  <code
                    key={v.key}
                    className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-slate-700 dark:text-slate-300"
                  >
                    {v.token}
                  </code>
                ))}
              </div>

              {seqForm.steps.map((step, idx) => (
                <div
                  key={`builder-step-${idx}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-display font-bold text-[#635BDB] dark:text-[#A5B4FC]">
                        Step {idx + 1}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatStepDelay(step, idx)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, -1)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
                        title="Move step up"
                        aria-label={`Move step ${idx + 1} up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === seqForm.steps.length - 1}
                        onClick={() => moveStep(idx, 1)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
                        title="Move step down"
                        aria-label={`Move step ${idx + 1} down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {seqForm.steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          className="h-7 px-2 inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={CRM_LABEL}>
                        {idx === 0 ? 'Delay Days on Entry' : 'Wait Days After Prev Step'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={step.delay_days}
                        onChange={(e) =>
                          updateStepField(idx, {
                            delay_days: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className={CRM_INPUT}
                      />
                    </div>
                    <div>
                      <label className={CRM_LABEL}>Additional Delay Hours</label>
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={step.delay_hours}
                        onChange={(e) =>
                          updateStepField(idx, {
                            delay_hours: Math.min(23, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className={CRM_INPUT}
                      />
                    </div>
                    <div>
                      <label className={CRM_LABEL}>Load From Template</label>
                      <select
                        value={step.template_id || ''}
                        onChange={(e) => applyTemplateToStep(idx, e.target.value)}
                        className={`${CRM_SELECT} w-full`}
                      >
                        <option value="">Custom message</option>
                        {templates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name} ({tpl.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={CRM_LABEL}>Subject Line *</label>
                    <input
                      required
                      value={step.subject_template}
                      onChange={(e) =>
                        updateStepField(idx, { subject_template: e.target.value })
                      }
                      placeholder="Following up on {{company_name}} — {{interested_service}}"
                      className={CRM_INPUT}
                    />
                  </div>

                  <div>
                    <label className={CRM_LABEL}>Email Body *</label>
                    <textarea
                      required
                      rows={4}
                      value={step.body_template}
                      onChange={(e) => updateStepField(idx, { body_template: e.target.value })}
                      placeholder="Hi {{first_name}},&#10;&#10;Checking in on..."
                      className={`${CRM_TEXTAREA} leading-relaxed`}
                    />
                  </div>
                </div>
              ))}

              {seqForm.steps.length < 10 && (
                <button type="button" onClick={addStep} className={CRM_BTN_SECONDARY}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Follow-Up Step</span>
                </button>
              )}
            </div>
          </FormSection>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className={CRM_BTN_SECONDARY}
            >
              Cancel
            </button>
            <button type="submit" disabled={savingSeq} className={CRM_BTN_PRIMARY}>
              <Mail className="h-3.5 w-3.5" />
              <span>
                {savingSeq ? 'Saving...' : editingSeq ? 'Save Sequence' : 'Create Sequence'}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll Lead Modal */}
      <Modal
        open={Boolean(enrollModalSeq)}
        onClose={() => setEnrollModalSeq(null)}
        title={`Enroll Lead in Sequence`}
        subtitle={
          enrollModalSeq
            ? `${enrollModalSeq.name} (${enrollModalSeq.steps.length} steps · triggers on ${enrollModalSeq.trigger_stage})`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleEnrollLead} className="space-y-4">
          {leadsLoading ? (
            <SkeletonRows rows={2} />
          ) : availableLeads.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No active leads with an email address are currently available for enrollment.
            </p>
          ) : (
            <div>
              <label className={CRM_LABEL}>Select Lead *</label>
              <select
                required
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className={`${CRM_SELECT} w-full`}
              >
                {availableLeads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.first_name} {lead.last_name} · {lead.company_name} ({lead.lead_status}) —{' '}
                    {lead.email}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                If Step 1 has a 0-day delay, it will be sent immediately upon enrollment and logged in
                the lead&apos;s email history.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setEnrollModalSeq(null)}
              className={CRM_BTN_SECONDARY}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={enrolling || !selectedLeadId || leadsLoading}
              className={CRM_BTN_PRIMARY}
            >
              {enrolling ? 'Enrolling...' : 'Enroll Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Sequence Confirmation Modal */}
      <Modal
        open={Boolean(deletingSeq)}
        onClose={() => setDeletingSeq(null)}
        title="Delete Automated Sequence"
        subtitle="Active enrollments in this sequence will be cancelled immediately."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Are you sure you want to permanently delete{' '}
            <strong className="text-slate-900 dark:text-slate-100">{deletingSeq?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setDeletingSeq(null)}
              className={CRM_BTN_SECONDARY}
            >
              Keep Sequence
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteSequence}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Sequence</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
