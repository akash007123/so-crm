import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  ArrowUpDown,
  Download,
  Filter,
  Flame,
  History,
  Inbox,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadCsv } from '../api/client';
import { formatRuleCondition } from '../components/admin/LeadScoringSettings';
import { AiLeadScoringPanel } from '../components/leads/AiLeadScoringPanel';
import { AiLeadCopilotTab } from '../components/leads/AiLeadCopilotTab';
import { AiNaturalSearchPanel } from '../components/leads/AiNaturalSearchPanel';
import { EmailComposerModal } from '../components/leads/EmailComposerModal';
import { LeadImportModal } from '../components/leads/LeadImportModal';
import { LeadSequenceEnrollmentsPanel } from '../components/leads/LeadSequenceEnrollmentsPanel';
import { setActiveCrmAiContext } from '../services/aiService';
import {
  LabelManagerModal,
  LeadTagChip,
  LeadTagEditor,
  LeadTagsCell,
  resolveLeadLabels,
} from '../components/leads/LeadTagManager';
import {
  BulkActionBar,
  CRM_BTN_DANGER,
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  CRM_TEXTAREA,
  DataTableShell,
  FilterToolbar,
  FormSection,
  InfoField,
  InfoSection,
  ModuleHeader,
  RecordDetailBanner,
  RecordTabs,
  TablePagination,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  Drawer,
  EmptyState,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  Modal,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import type {
  AssignableUser,
  BulkAssignResult,
  Lead,
  LeadDetail,
  LeadLabel,
  LeadLabelColor,
  WorkspaceLeadLabel,
} from '../types/crm';

const LEAD_STATUSES = [
  'All',
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'Lost',
] as const;

const QUICK_STATUS_FILTERS = [
  {
    id: 'New',
    label: 'New',
    dot: 'bg-[#635BDB] dark:bg-[#A5B4FC]',
    activeClass:
      'bg-[#635BDB] text-white border-[#635BDB] shadow-xs',
  },
  {
    id: 'Contacted',
    label: 'Contacted',
    dot: 'bg-sky-500',
    activeClass:
      'bg-sky-600 text-white border-sky-600 shadow-xs',
  },
  {
    id: 'Qualified',
    label: 'Qualified',
    dot: 'bg-teal-500',
    activeClass:
      'bg-teal-600 text-white border-teal-600 shadow-xs',
  },
  {
    id: 'Lost',
    label: 'Lost',
    dot: 'bg-rose-500',
    activeClass:
      'bg-rose-600 text-white border-rose-600 shadow-xs',
  },
] as const;

const LEAD_SOURCES = [
  'Website',
  'LinkedIn',
  'Referral',
  'Conference',
  'Partner',
  'Cold Outreach',
  'Import',
];

function getSafeWebsiteHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || /^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  company_name: '',
  email: '',
  phone: '',
  industry: 'Technology',
  designation: '',
  city: '',
  country: 'India',
  lead_source: 'Website',
  lead_status: 'New',
  priority: 'Medium',
  assigned_to: '',
  estimated_budget: 250000,
  interested_service: '',
  expected_closing_date: '',
  next_follow_up_date: '',
  description: '',
};

export function LeadsPage({
  externalSearch,
  openCreateSignal,
  focusedLeadTarget,
}: {
  externalSearch: string;
  openCreateSignal: number;
  focusedLeadTarget?: { leadId: string; signal: number } | null;
}) {
  const { user, assignableUsers, hasPermission } = useAuth();
  const [items, setItems] = useState<Lead[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [tierFilter, setTierFilter] = useState<string>('All');
  const [tagFilter, setTagFilter] = useState<string>('All');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<string>('All');
  const [assignedToFilter, setAssignedToFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('lead_score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rescoring, setRescoring] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Workspace color-coded labels & per-lead tag editing state
  const [workspaceLabels, setWorkspaceLabels] = useState<WorkspaceLeadLabel[]>([]);
  const [labelManagerOpen, setLabelManagerOpen] = useState(false);
  const [quickTagLead, setQuickTagLead] = useState<Lead | null>(null);
  const [savingLeadTagsId, setSavingLeadTagsId] = useState<string | null>(null);

  const canAssignLeads = hasPermission('leads:assign');
  const isSalesExecutive = user?.role === 'Sales Executive';

  // Active Sales Executives eligible for lead assignment
  const [salesExecutives, setSalesExecutives] = useState<AssignableUser[]>([]);
  const [loadingExecs, setLoadingExecs] = useState(false);

  // Bulk / Single Assignment Modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignTargetLeadIds, setAssignTargetLeadIds] = useState<string[]>([]);
  const [assignExecutiveId, setAssignExecutiveId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  // AI Conversion Prediction state
  const [aiPredicting, setAiPredicting] = useState(false);
  const [aiPredictError, setAiPredictError] = useState<string | undefined>(undefined);
  const [batchPredicting, setBatchPredicting] = useState(false);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [formLabels, setFormLabels] = useState<LeadLabel[]>([]);
  const [saving, setSaving] = useState(false);

  // Detail Drawer
  const [detail, setDetail] = useState<LeadDetail | null>(null);
  const [detailTab, setDetailTab] = useState<
    'overview' | 'ai_copilot' | 'emails' | 'history' | 'notes' | 'deals'
  >('overview');
  const [noteText, setNoteText] = useState('');
  const [reassignOwner, setReassignOwner] = useState('');
  const [reassignReason, setReassignReason] = useState('');

  // Email Composer Modal
  const [composerLead, setComposerLead] = useState<Lead | LeadDetail | null>(null);
  const [composerDirection, setComposerDirection] = useState<'Outbound' | 'Inbound'>('Outbound');
  const [composerInitialSubject, setComposerInitialSubject] = useState('');
  const [composerInitialBody, setComposerInitialBody] = useState('');

  // Sync open lead into context-aware floating AI assistant
  useEffect(() => {
    if (detail) {
      setActiveCrmAiContext({
        type: 'lead',
        id: detail.id,
        label: `${detail.first_name} ${detail.last_name} (${detail.company_name})`,
      });
    } else {
      setActiveCrmAiContext(null);
    }
    return () => setActiveCrmAiContext(null);
  }, [detail?.id]);

  // Convert Modal
  const [convertLead, setConvertLead] = useState<Lead | null>(null);
  const [convertTitle, setConvertTitle] = useState('');
  const [convertValue, setConvertValue] = useState(0);
  const [convertStage, setConvertStage] = useState('Qualification');

  // Advanced Multi-Format Lead Import Modal (JSON, CSV, XLSX, XLS)
  const [importOpen, setImportOpen] = useState(false);

  const loadWorkspaceLabels = async () => {
    try {
      const res = await apiFetch<{ items: WorkspaceLeadLabel[] }>('/leads/labels');
      setWorkspaceLabels(res.items || []);
    } catch {
      // Non-blocking fallback if labels fail to load
    }
  };

  useEffect(() => {
    loadWorkspaceLabels();
  }, [user?.id]);

  const loadAssignableExecutives = async () => {
    if (!canAssignLeads) return;
    setLoadingExecs(true);
    try {
      const res = await apiFetch<{ items: AssignableUser[] }>('/leads/assignable-executives');
      setSalesExecutives(res.items || []);
    } catch {
      setSalesExecutives(assignableUsers.filter((u) => u.role === 'Sales Executive'));
    } finally {
      setLoadingExecs(false);
    }
  };

  useEffect(() => {
    loadAssignableExecutives();
  }, [canAssignLeads, user?.id]);

  const effectiveExecutives = useMemo(() => {
    if (salesExecutives.length > 0) return salesExecutives;
    return assignableUsers.filter((u) => u.role === 'Sales Executive');
  }, [salesExecutives, assignableUsers]);

  useEffect(() => {
    if (externalSearch !== search) {
      setSearch(externalSearch);
      setPage(1);
    }
  }, [externalSearch]);

  useEffect(() => {
    if (openCreateSignal > 0 && hasPermission('leads:create')) {
      openCreateModal();
    }
  }, [openCreateSignal]);

  const buildFilterQueryParams = (includePagination = false) => {
    const qs = new URLSearchParams({
      status: statusFilter,
      source: sourceFilter,
      priority: priorityFilter,
      tier: tierFilter,
      tag: tagFilter,
      search,
      sortBy,
      sortDir,
    });
    if (includePagination) {
      qs.set('page', String(page));
      qs.set('limit', '10');
    }
    if (canAssignLeads && assignmentStatusFilter !== 'All') {
      qs.set('assignment_status', assignmentStatusFilter);
    }
    if (canAssignLeads && assignedToFilter !== 'All') {
      qs.set('assigned_to', assignedToFilter);
    }
    return qs;
  };

  const loadLeads = async () => {
    setLoading(true);
    try {
      const qs = buildFilterQueryParams(true);
      const res = await apiFetch<any>(`/leads?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      setStatusCounts(res.statusCounts || {});
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load leads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, [
    page,
    statusFilter,
    sourceFilter,
    priorityFilter,
    tierFilter,
    tagFilter,
    assignmentStatusFilter,
    assignedToFilter,
    search,
    sortBy,
    sortDir,
  ]);

  const handleExportFilteredCsv = async () => {
    setExportingCsv(true);
    try {
      const qs = buildFilterQueryParams(false);
      const filename = hasActiveFilters ? 'sosapient_filtered_leads.csv' : 'sosapient_leads.csv';
      await downloadCsv(`/leads/export?${qs.toString()}`, filename);
      toast.success(
        hasActiveFilters
          ? `Exported ${total} filtered lead${total === 1 ? '' : 's'} to CSV.`
          : `Exported ${total} lead${total === 1 ? '' : 's'} to CSV.`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to export leads CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleCreateWorkspaceLabel = async (payload: { name: string; color: LeadLabelColor }) => {
    try {
      await apiFetch('/leads/labels', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success(`Label "${payload.name}" created.`);
      await loadWorkspaceLabels();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to create label.');
      throw err;
    }
  };

  const handleUpdateWorkspaceLabel = async (
    labelId: string,
    payload: { name: string; color: LeadLabelColor }
  ) => {
    try {
      const res = await apiFetch<{ cascadedLeads?: number }>(`/leads/labels/${labelId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      toast.success(
        `Label updated${res.cascadedLeads ? ` across ${res.cascadedLeads} lead(s)` : ''}.`
      );
      await Promise.all([loadWorkspaceLabels(), loadLeads()]);
      if (detail) {
        openDetail(detail.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update label.');
      throw err;
    }
  };

  const handleDeleteWorkspaceLabel = async (labelId: string) => {
    const target = workspaceLabels.find((w) => w.id === labelId);
    try {
      await apiFetch(`/leads/labels/${labelId}?removeFromLeads=true`, {
        method: 'DELETE',
      });
      toast.success(`Label "${target?.name || 'Label'}" deleted.`);
      if (target && tagFilter.toLowerCase() === target.name.toLowerCase()) {
        setTagFilter('All');
      }
      await Promise.all([loadWorkspaceLabels(), loadLeads()]);
      if (detail) {
        openDetail(detail.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to delete label.');
      throw err;
    }
  };

  const handleUpdateLeadTags = async (leadId: string, nextLabels: LeadLabel[]) => {
    setSavingLeadTagsId(leadId);
    try {
      const res = await apiFetch<{
        id: string;
        labels: LeadLabel[];
        tags: string[];
        workspaceLabels?: WorkspaceLeadLabel[];
      }>(`/leads/${leadId}/tags`, {
        method: 'PATCH',
        body: JSON.stringify({ labels: nextLabels, saveToWorkspace: true }),
      });

      setItems((prev) =>
        prev.map((item) =>
          item.id === leadId ? { ...item, labels: res.labels, tags: res.tags } : item
        )
      );
      setDetail((prev) =>
        prev && prev.id === leadId ? { ...prev, labels: res.labels, tags: res.tags } : prev
      );
      setQuickTagLead((prev) =>
        prev && prev.id === leadId ? { ...prev, labels: res.labels, tags: res.tags } : prev
      );
      await loadWorkspaceLabels();
      toast.success('Lead tags updated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update lead tags.');
    } finally {
      setSavingLeadTagsId(null);
    }
  };

  const handleRescoreLead = async (leadId: string) => {
    setRescoring(true);
    try {
      const res = await apiFetch<any>(`/leads/${leadId}/rescore`, { method: 'POST' });
      setDetail((prev) =>
        prev && prev.id === leadId
          ? {
              ...prev,
              lead_score: res.lead_score,
              score_tier: res.score_tier,
              priority: res.priority,
              last_scored_at: res.last_scored_at,
              scoreBreakdown: res.scoreBreakdown,
              scoringConfig: res.scoringConfig,
            }
          : prev
      );
      loadLeads();
      toast.success(`Lead rescored: ${res.lead_score}/100 (${res.score_tier})`);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to rescore lead.');
    } finally {
      setRescoring(false);
    }
  };

  const handleAiPredictLead = async (leadId: string) => {
    setAiPredicting(true);
    setAiPredictError(undefined);
    try {
      const res = await apiFetch<any>(`/leads/${leadId}/ai-predict`, { method: 'POST' });
      setDetail((prev) =>
        prev && prev.id === leadId
          ? {
              ...prev,
              conversion_probability: res.conversion_probability,
              engagement_score: res.engagement_score,
              engagementMetrics: res.engagementMetrics,
              ai_prediction: res.ai_prediction,
            }
          : prev
      );
      setItems((prev) =>
        prev.map((item) =>
          item.id === leadId
            ? {
                ...item,
                conversion_probability: res.conversion_probability,
                engagement_score: res.engagement_score,
                ai_prediction: res.ai_prediction,
              }
            : item
        )
      );
      toast.success(`AI conversion probability updated: ${res.conversion_probability}%`);
    } catch (err: any) {
      const msg = err?.message || 'AI prediction failed.';
      setAiPredictError(msg);
      toast.error(msg);
    } finally {
      setAiPredicting(false);
    }
  };

  const handleBatchAiPredict = async (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    setBatchPredicting(true);
    try {
      const res = await apiFetch<{ succeeded: number; failed: number }>('/leads/ai-predict-batch', {
        method: 'POST',
        body: JSON.stringify({ ids: targetIds.slice(0, 10) }),
      });
      toast.success(
        `AI scored ${res.succeeded} lead(s)${res.failed ? ` (${res.failed} failed)` : ''}.`
      );
      setSelectedIds([]);
      loadLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Batch AI prediction failed.');
    } finally {
      setBatchPredicting(false);
    }
  };

  const openAssignModal = (targetIds: string[]) => {
    if (!canAssignLeads || targetIds.length === 0) return;
    setAssignTargetLeadIds(targetIds);
    setAssignExecutiveId(effectiveExecutives[0]?.id || '');
    setAssignReason('');
    setAssignModalOpen(true);
    loadAssignableExecutives();
  };

  const selectedAssignLeads = useMemo(() => {
    const idSet = new Set(assignTargetLeadIds);
    const matches = items.filter((l) => idSet.has(l.id));
    if (detail && idSet.has(detail.id) && !matches.some((m) => m.id === detail.id)) {
      matches.push(detail);
    }
    return matches;
  }, [assignTargetLeadIds, items, detail]);

  const alreadyAssignedCount = useMemo(
    () => selectedAssignLeads.filter((l) => Boolean(l.assigned_to)).length,
    [selectedAssignLeads]
  );

  const selectedExecutiveMeta = useMemo(
    () => effectiveExecutives.find((e) => e.id === assignExecutiveId) || null,
    [effectiveExecutives, assignExecutiveId]
  );

  const handleConfirmBulkAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignExecutiveId || assignTargetLeadIds.length === 0) {
      toast.error('Select an active Sales Executive to assign leads.');
      return;
    }
    setAssignSubmitting(true);
    try {
      const res = await apiFetch<BulkAssignResult>('/leads/bulk-assign', {
        method: 'POST',
        body: JSON.stringify({
          leadIds: assignTargetLeadIds,
          assignedTo: assignExecutiveId,
          reason: assignReason.trim() || undefined,
        }),
      });
      if (res.assignedCount > 0) {
        const parts = [];
        if (res.newlyAssignedCount > 0) parts.push(`${res.newlyAssignedCount} newly assigned`);
        if (res.reassignedCount > 0) parts.push(`${res.reassignedCount} reassigned`);
        if (res.skippedSameOwnerCount > 0)
          parts.push(`${res.skippedSameOwnerCount} already owned by this executive`);
        toast.success(
          `Assigned ${res.assignedCount} lead(s) to ${res.targetExecutive.full_name} (${parts.join(', ')}).`
        );
      } else if (res.skippedSameOwnerCount > 0) {
        toast.info(
          `All ${res.skippedSameOwnerCount} selected lead(s) are already assigned to ${res.targetExecutive.full_name}.`
        );
      }
      if (res.failedCount > 0) {
        toast.warning(`${res.failedCount} lead(s) could not be assigned.`);
      }
      setAssignModalOpen(false);
      setAssignTargetLeadIds([]);
      setSelectedIds([]);
      loadLeads();
      loadAssignableExecutives();
      if (detail && assignTargetLeadIds.includes(detail.id)) {
        openDetail(detail.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Lead assignment failed.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setEditingLead(null);
    setForm({
      ...EMPTY_FORM,
      assigned_to: isSalesExecutive ? user?.id || '' : '',
    });
    setFormLabels([]);
    setFormOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setForm({
      first_name: lead.first_name,
      last_name: lead.last_name,
      company_name: lead.company_name,
      email: lead.email,
      phone: lead.phone || '',
      industry: lead.industry || 'Technology',
      designation: lead.designation || '',
      city: lead.city || '',
      country: lead.country || 'India',
      lead_source: lead.lead_source || 'Website',
      lead_status: lead.lead_status,
      priority: lead.priority,
      assigned_to: lead.assigned_to || '',
      estimated_budget: lead.estimated_budget || 0,
      interested_service: lead.interested_service || '',
      expected_closing_date: lead.expected_closing_date || '',
      next_follow_up_date: lead.next_follow_up_date || '',
      description: lead.description || '',
    });
    setFormLabels(resolveLeadLabels(lead.labels, lead.tags, workspaceLabels));
    setFormOpen(true);
  };

  const openDetail = async (id: string) => {
    setAiPredictError(undefined);
    try {
      const data = await apiFetch<LeadDetail>(`/leads/${id}`);
      setDetail(data);
      setDetailTab('overview');
      setReassignOwner(data.assigned_to || '');
      setReassignReason('');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load lead details.');
    }
  };

  useEffect(() => {
    if (focusedLeadTarget?.leadId && focusedLeadTarget.signal > 0) {
      openDetail(focusedLeadTarget.leadId);
    }
  }, [focusedLeadTarget?.leadId, focusedLeadTarget?.signal]);

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        labels: formLabels.map((l) => ({ name: l.name, color: l.color })),
        tags: formLabels.map((l) => l.name),
      };
      if (editingLead) {
        await apiFetch(`/leads/${editingLead.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Lead updated.');
      } else {
        await apiFetch('/leads', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Lead created.');
      }
      setFormOpen(false);
      loadLeads();
      loadWorkspaceLabels();
      if (detail && editingLead && detail.id === editingLead.id) {
        openDetail(detail.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !reassignOwner) return;
    try {
      await apiFetch(`/leads/${detail.id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          assignedTo: reassignOwner,
          reason: reassignReason.trim() || 'Owner reassigned via CRM',
        }),
      });
      toast.success('Lead assigned and logged in assignment history.');
      setReassignReason('');
      await openDetail(detail.id);
      loadLeads();
      loadAssignableExecutives();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to assign lead.');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !noteText.trim()) return;
    try {
      await apiFetch(`/leads/${detail.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ text: noteText.trim() }),
      });
      setNoteText('');
      toast.success('Note added.');
      openDetail(detail.id);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add note.');
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertLead) return;
    try {
      const res = await apiFetch<{ message: string }>(`/leads/${convertLead.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          deal_title: convertTitle,
          deal_value: convertValue,
          pipeline_stage: convertStage,
        }),
      });
      toast.success(res.message);
      setConvertLead(null);
      loadLeads();
      if (detail && detail.id === convertLead.id) {
        openDetail(detail.id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Conversion failed.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      await apiFetch('/leads/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds }),
      });
      toast.success(`Removed ${selectedIds.length} lead(s).`);
      setSelectedIds([]);
      loadLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Bulk delete failed.');
    }
  };

  const handleViewImportedLeads = () => {
    setSearch('');
    setSourceFilter('All');
    setPriorityFilter('All');
    setTierFilter('All');
    setTagFilter('All');
    setAssignmentStatusFilter('All');
    setAssignedToFilter('All');
    setStatusFilter('New');
    setSortBy('created_at');
    setSortDir('desc');
    setPage(1);
    loadLeads();
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      statusFilter !== 'All' ||
      sourceFilter !== 'All' ||
      priorityFilter !== 'All' ||
      tierFilter !== 'All' ||
      tagFilter !== 'All' ||
      assignmentStatusFilter !== 'All' ||
      assignedToFilter !== 'All'
  );

  const canSelectRows =
    canAssignLeads || hasPermission('leads:delete') || hasPermission('leads:update');

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={isSalesExecutive ? 'My Assigned Leads' : 'Leads'}
        count={total}
        countLabel={total === 1 ? 'lead' : 'leads'}
        subtitle={
          isSalesExecutive
            ? 'Showing only leads assigned to you. Track follow-ups, score prospects, and convert qualified leads into INR deals.'
            : 'Manage prospects in INR, assign leads in bulk to Sales Executives, organize with color-coded labels, and export filtered CSV reports.'
        }
        actions={
          <>
            {hasPermission('leads:update') && (
              <button
                type="button"
                onClick={() => setLabelManagerOpen(true)}
                className={CRM_BTN_SECONDARY}
                title="Create, edit, recolor, or remove lead labels"
              >
                <Tag className="h-3.5 w-3.5 text-[#635BDB]" />
                <span>Manage Labels</span>
              </button>
            )}
            {hasPermission('leads:update') && items.length > 0 && (
              <button
                type="button"
                disabled={batchPredicting}
                onClick={() => handleBatchAiPredict(items.map((l) => l.id))}
                className={CRM_BTN_SECONDARY}
                title="Predict conversion probability for visible leads using live engagement signals"
              >
                {batchPredicting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#635BDB]" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#635BDB]" />
                )}
                <span>{batchPredicting ? 'AI Scoring...' : 'AI Score Page'}</span>
              </button>
            )}
            {hasPermission('leads:create') && (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className={CRM_BTN_SECONDARY}
                title="Import leads from JSON, CSV, XLSX, or XLS files"
              >
                <Upload className="h-3.5 w-3.5 text-[#635BDB]" />
                <span>Import Leads</span>
              </button>
            )}
            {hasPermission('leads:export') && (
              <button
                type="button"
                disabled={exportingCsv || total === 0}
                onClick={handleExportFilteredCsv}
                className={`${CRM_BTN_SECONDARY} disabled:opacity-50 ${
                  hasActiveFilters
                    ? 'border-[#635BDB]/50 text-[#635BDB] dark:text-[#A5B4FC] bg-[#635BDB]/5 dark:bg-[#635BDB]/15'
                    : ''
                }`}
                title={
                  hasActiveFilters
                    ? `Export the ${total} currently filtered lead(s) to CSV`
                    : `Export all ${total} accessible lead(s) to CSV`
                }
              >
                {exportingCsv ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>
                  {exportingCsv
                    ? 'Exporting...'
                    : hasActiveFilters
                      ? `Export Filtered CSV (${total})`
                      : 'Export CSV'}
                </span>
              </button>
            )}
            {hasPermission('leads:create') && (
              <button type="button" onClick={openCreateModal} className={CRM_BTN_PRIMARY}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add Lead</span>
              </button>
            )}
          </>
        }
      />

      {/* AI Natural Language Search & Who-to-Contact-Next Priority Strip */}
      <AiNaturalSearchPanel onSelectLeadId={(leadId) => openDetail(leadId)} />

      {/* Zoho-Style Status List View Tabs */}
      <ViewTabsBar
        activeId={statusFilter}
        onChange={(st) => {
          setStatusFilter(st);
          setPage(1);
        }}
        tabs={LEAD_STATUSES.map((st) => ({
          id: st,
          label: st === 'All' ? (isSalesExecutive ? 'All My Leads' : 'All Leads') : st,
          count: statusCounts[st] ?? 0,
        }))}
      />

      {/* Unified Search & Filter Toolbar */}
      <FilterToolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by name, company, email, tag, or lead ID..."
        hasActiveFilters={hasActiveFilters}
        onResetFilters={() => {
          setSearch('');
          setStatusFilter('All');
          setSourceFilter('All');
          setPriorityFilter('All');
          setTierFilter('All');
          setTagFilter('All');
          setAssignmentStatusFilter('All');
          setAssignedToFilter('All');
          setPage(1);
        }}
      >
        {canAssignLeads && (
          <>
            <select
              value={assignmentStatusFilter}
              onChange={(e) => {
                setAssignmentStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by assignment status"
              className={CRM_SELECT}
            >
              <option value="All">All Assignments</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="REASSIGNED">Reassigned</option>
            </select>
            <select
              value={assignedToFilter}
              onChange={(e) => {
                setAssignedToFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by assigned executive"
              className={CRM_SELECT}
            >
              <option value="All">All Sales Executives</option>
              <option value="unassigned">Unassigned Leads</option>
              {effectiveExecutives.map((exec) => (
                <option key={exec.id} value={exec.id}>
                  {exec.first_name} {exec.last_name}
                  {exec.employee_code ? ` (${exec.employee_code})` : ''}
                </option>
              ))}
            </select>
          </>
        )}
        <select
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by lead source"
          className={CRM_SELECT}
        >
          <option value="All">All Sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by priority"
          className={CRM_SELECT}
        >
          <option value="All">All Priorities</option>
          {['Urgent', 'High', 'Medium', 'Low'].map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select
          value={tierFilter}
          onChange={(e) => {
            setTierFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by score tier"
          className={CRM_SELECT}
        >
          <option value="All">All Score Tiers</option>
          <option value="Hot">Hot Prospects</option>
          <option value="Warm">Warm Prospects</option>
          <option value="Cold">Cold Prospects</option>
        </select>
        <select
          value={tagFilter}
          onChange={(e) => {
            setTagFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by tag or label"
          className={CRM_SELECT}
        >
          <option value="All">All Labels</option>
          {workspaceLabels.map((lbl) => (
            <option key={lbl.id} value={lbl.name}>
              {lbl.name}
            </option>
          ))}
        </select>
      </FilterToolbar>

      {/* Contextual Bulk Actions Bar */}
      <BulkActionBar
        selectedCount={selectedIds.length}
        itemLabel={selectedIds.length === 1 ? 'lead' : 'leads'}
        onClear={() => setSelectedIds([])}
      >
        {canAssignLeads && (
          <button
            type="button"
            onClick={() => openAssignModal(selectedIds)}
            className={CRM_BTN_PRIMARY}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Assign Leads ({selectedIds.length})</span>
          </button>
        )}
        {hasPermission('leads:update') && (
          <button
            type="button"
            disabled={batchPredicting}
            onClick={() => handleBatchAiPredict(selectedIds)}
            className={CRM_BTN_SECONDARY}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#635BDB]" />
            <span>AI Predict Selected</span>
          </button>
        )}
        {hasPermission('leads:delete') && (
          <button type="button" onClick={handleBulkDelete} className={CRM_BTN_DANGER}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete ({selectedIds.length})</span>
          </button>
        )}
      </BulkActionBar>

      {/* Rapid Status Quick-Filter Bar above Leads Table */}
      <div
        role="group"
        aria-label="Quick status filters"
        className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xs"
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
            <Filter className="h-3.5 w-3.5 text-[#635BDB] dark:text-[#A5B4FC]" aria-hidden="true" />
            <span>Quick Filter</span>
          </span>

          <button
            type="button"
            aria-pressed={statusFilter === 'All'}
            onClick={() => {
              setStatusFilter('All');
              setSelectedIds([]);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              statusFilter === 'All'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 shadow-2xs'
                : 'bg-slate-50/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC]'
            }`}
          >
            <span>All</span>
            <span
              className={`font-mono tabular-nums text-[11px] ${
                statusFilter === 'All'
                  ? 'text-white/80 dark:text-slate-600'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {statusCounts.All ?? total}
            </span>
          </button>

          {QUICK_STATUS_FILTERS.map((item) => {
            const isActive = statusFilter === item.id;
            const count = statusCounts[item.id] ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setStatusFilter(isActive ? 'All' : item.id);
                  setSelectedIds([]);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  isActive
                    ? item.activeClass
                    : 'bg-slate-50/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    isActive ? 'bg-white' : item.dot
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    isActive ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tagFilter !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setTagFilter('All');
                setPage(1);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC] text-xs font-medium hover:bg-[#635BDB]/20 transition-colors whitespace-nowrap"
            >
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>Label: {tagFilter}</span>
              <X className="h-3 w-3 ml-0.5" aria-hidden="true" />
            </button>
          )}
          {statusFilter !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('All');
                setSelectedIds([]);
                setPage(1);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] transition-colors whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear status ({statusFilter})</span>
            </button>
          )}
        </div>
      </div>

      {/* Enterprise Leads Data Grid */}
      {loading ? (
        <DataTableShell>
          <SkeletonRows rows={7} />
        </DataTableShell>
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching leads found"
          description="Try clearing your search or status filter, or create a new lead for your pipeline."
          actionLabel={hasPermission('leads:create') ? 'Add First Lead' : undefined}
          onAction={openCreateModal}
        />
      ) : (
        <DataTableShell
          footer={
            <TablePagination
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={10}
              onPageChange={setPage}
            />
          }
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {canSelectRows && (
                  <th className="py-3 pl-4 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === items.length && items.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? items.map((i) => i.id) : [])
                      }
                      aria-label="Select all leads"
                      className="rounded border-slate-300 dark:border-slate-600 accent-[#635BDB]"
                    />
                  </th>
                )}
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('first_name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 uppercase tracking-wider"
                  >
                    <span>Lead</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('company_name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 uppercase tracking-wider"
                  >
                    <span>Company &amp; Source</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Tags &amp; Labels</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('lead_score')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 uppercase tracking-wider"
                  >
                    <span>Score</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('conversion_probability')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 uppercase tracking-wider"
                  >
                    <span>Win Prob.</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('estimated_budget')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 uppercase tracking-wider"
                  >
                    <span>Est. Budget (INR)</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Assigned To</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {items.map((lead) => {
                const score = Number(lead.lead_score || 0);
                const tier = lead.score_tier || 'Cold';
                const barColor =
                  tier === 'Hot'
                    ? 'bg-rose-500'
                    : tier === 'Warm'
                      ? 'bg-amber-500'
                      : 'bg-slate-400 dark:bg-slate-600';
                const winProb =
                  typeof lead.conversion_probability === 'number'
                    ? lead.conversion_probability
                    : null;
                const probColor =
                  winProb === null
                    ? 'text-slate-400'
                    : winProb >= 70
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : winProb >= 40
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-rose-700 dark:text-rose-400';

                return (
                  <tr
                    key={lead.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {canSelectRows && (
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, lead.id]
                                : prev.filter((id) => id !== lead.id)
                            )
                          }
                          aria-label={`Select ${lead.first_name} ${lead.last_name}`}
                          className="rounded border-slate-300 dark:border-slate-600 accent-[#635BDB]"
                        />
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => openDetail(lead.id)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#635BDB] dark:group-hover:text-[#A5B4FC] transition-colors">
                          {[lead.first_name, lead.last_name].filter(Boolean).join(' ')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {lead.designation || lead.email || lead.phone || lead.city || 'Business Lead'} ·{' '}
                          <span className="font-mono">{lead.lead_code}</span>
                        </p>
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{lead.company_name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lead.lead_source} · {lead.industry}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <LeadTagsCell
                        labels={resolveLeadLabels(lead.labels, lead.tags, workspaceLabels)}
                        activeTagFilter={tagFilter}
                        canEdit={hasPermission('leads:update')}
                        onFilterByTag={(tagName) => {
                          setTagFilter((prev) =>
                            prev.toLowerCase() === tagName.toLowerCase() ? 'All' : tagName
                          );
                          setPage(1);
                        }}
                        onEditTags={() => setQuickTagLead(lead)}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => openDetail(lead.id)}
                        className="text-left w-24 space-y-1 group"
                        title="Inspect lead score breakdown"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {score}
                          </span>
                          <StatusLabel status={tier} />
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
                          />
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => openDetail(lead.id)}
                        className="text-left group"
                        title="Open AI conversion prediction details"
                      >
                        <span className={`font-mono tabular-nums font-semibold ${probColor}`}>
                          {winProb !== null ? `${winProb}%` : '—'}
                        </span>
                        <p className="text-[10px] text-slate-400 font-mono tabular-nums">
                          Eng. {lead.engagement_score ?? 0}
                        </p>
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <StatusLabel status={lead.lead_status} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusLabel status={lead.priority} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatCurrency(lead.estimated_budget)}
                    </td>
                    <td className="py-3 px-4">
                      {lead.assigned_to && lead.owner_name ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Avatar name={lead.owner_name} color={lead.owner_color} size="xs" />
                            <span className="text-slate-700 dark:text-slate-300 truncate max-w-[115px] font-medium">
                              {lead.owner_name}
                            </span>
                          </div>
                          {lead.assignment_status === 'REASSIGNED' && (
                            <p className="text-[10px] text-[#635BDB] dark:text-[#A5B4FC] pl-8 font-medium">
                              Reassigned
                            </p>
                          )}
                        </div>
                      ) : (
                        <StatusLabel status="Unassigned" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        {canAssignLeads && (
                          <button
                            type="button"
                            onClick={() => openAssignModal([lead.id])}
                            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] font-medium whitespace-nowrap"
                            title={lead.assigned_to ? 'Reassign lead' : 'Assign lead to Sales Executive'}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>{lead.assigned_to ? 'Reassign' : 'Assign'}</span>
                          </button>
                        )}
                        {hasPermission('leads:update') && (
                          <button
                            type="button"
                            onClick={() => {
                              setComposerDirection('Outbound');
                              setComposerLead(lead);
                            }}
                            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-[#635BDB] dark:hover:text-[#A5B4FC] font-medium whitespace-nowrap"
                            title={`Email ${lead.first_name} ${lead.last_name}`}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Email</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetail(lead.id)}
                          className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium whitespace-nowrap"
                        >
                          View
                        </button>
                        {lead.lead_status !== 'Converted' && hasPermission('leads:convert') && (
                          <button
                            type="button"
                            onClick={() => {
                              setConvertLead(lead);
                              setConvertTitle(
                                `${lead.company_name} — ${lead.interested_service || 'Enterprise Deal'}`
                              );
                              setConvertValue(lead.estimated_budget || 0);
                              setConvertStage('Qualification');
                            }}
                            className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium whitespace-nowrap"
                          >
                            Convert
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {/* Zoho-Style Lead Record Detail Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.first_name} ${detail.last_name}` : ''}
        subtitle={detail ? `${detail.company_name} · ${detail.lead_code}` : ''}
      >
        {detail && (
          <div>
            <RecordDetailBanner
              leading={
                <Avatar
                  name={`${detail.first_name} ${detail.last_name}`}
                  color={detail.owner_color || '#635BDB'}
                  size="md"
                />
              }
              title={`${detail.first_name} ${detail.last_name}`}
              meta={
                <>
                  <span>{detail.designation || detail.company_name}</span>
                  <span>·</span>
                  <StatusLabel status={detail.lead_status} />
                  <span>·</span>
                  <StatusLabel status={detail.priority} />
                </>
              }
              actions={
                <>
                  {hasPermission('leads:update') && (
                    <button
                      type="button"
                      onClick={() => {
                        setComposerDirection('Outbound');
                        setComposerLead(detail);
                      }}
                      className={CRM_BTN_PRIMARY}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Compose Email</span>
                    </button>
                  )}
                  {hasPermission('leads:update') && (
                    <button
                      type="button"
                      onClick={() => openEditModal(detail)}
                      className={CRM_BTN_SECONDARY}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                  {detail.lead_status !== 'Converted' && hasPermission('leads:convert') && (
                    <button
                      type="button"
                      onClick={() => {
                        setConvertLead(detail);
                        setConvertTitle(
                          `${detail.company_name} — ${detail.interested_service || 'Enterprise Deal'}`
                        );
                        setConvertValue(detail.estimated_budget || 0);
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      <span>Convert to Deal</span>
                    </button>
                  )}
                </>
              }
            />

            {/* Quick color-coded tags summary strip in Detail Drawer header */}
            {resolveLeadLabels(detail.labels, detail.tags, workspaceLabels).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pb-3 -mt-1">
                {resolveLeadLabels(detail.labels, detail.tags, workspaceLabels).map((lbl) => (
                  <LeadTagChip
                    key={lbl.name.toLowerCase()}
                    label={lbl}
                    size="xs"
                    onClick={() => {
                      setTagFilter(lbl.name);
                      setPage(1);
                    }}
                  />
                ))}
              </div>
            )}

            <RecordTabs
              activeId={detailTab}
              onChange={(id) => setDetailTab(id as any)}
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'ai_copilot', label: 'AI Copilot' },
                { id: 'emails', label: 'Emails', count: detail.emailLogs?.length || 0 },
                { id: 'history', label: 'Ownership Trail', count: detail.assignmentHistory.length },
                { id: 'notes', label: 'Notes', count: detail.notes.length },
                { id: 'deals', label: 'Deals & Activities', count: detail.relatedDeals.length + detail.activities.length },
              ]}
            />

            {detailTab === 'ai_copilot' && (
              <AiLeadCopilotTab
                lead={detail}
                canUpdateLead={hasPermission('leads:update')}
                onOpenEmailComposer={(subject, body) => {
                  setComposerDirection('Outbound');
                  setComposerInitialSubject(subject);
                  setComposerInitialBody(body);
                  setComposerLead(detail);
                }}
                onSaveCallSummaryNote={async (text) => {
                  await apiFetch(`/leads/${detail.id}/notes`, {
                    method: 'POST',
                    body: JSON.stringify({ text }),
                  });
                  await openDetail(detail.id);
                }}
                onApplySuggestedTags={async (suggestedTags) => {
                  const existing = resolveLeadLabels(detail.labels, detail.tags, workspaceLabels);
                  const existingNames = new Set(existing.map((l) => l.name.toLowerCase()));
                  const additions: LeadLabel[] = suggestedTags
                    .filter((t) => t.trim() && !existingNames.has(t.trim().toLowerCase()))
                    .map((t) => ({ name: t.trim().slice(0, 40), color: 'indigo' as LeadLabelColor }));
                  if (additions.length === 0) {
                    toast.info('All suggested tags are already on this lead.');
                    return;
                  }
                  await handleUpdateLeadTags(detail.id, [...existing, ...additions]);
                }}
              />
            )}

            {detailTab === 'overview' && (
              <div className="space-y-5">
                {/* Custom Color-Coded Tags & Label Management */}
                <InfoSection
                  title="Tags & Labels"
                  action={
                    hasPermission('leads:update') ? (
                      <button
                        type="button"
                        onClick={() => setLabelManagerOpen(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline"
                      >
                        <Tag className="h-3 w-3" />
                        <span>Manage Labels</span>
                      </button>
                    ) : null
                  }
                >
                  <LeadTagEditor
                    selectedLabels={resolveLeadLabels(detail.labels, detail.tags, workspaceLabels)}
                    workspaceLabels={workspaceLabels}
                    canEdit={hasPermission('leads:update')}
                    saving={savingLeadTagsId === detail.id}
                    onChange={(nextLabels) => handleUpdateLeadTags(detail.id, nextLabels)}
                    onOpenLabelManager={
                      hasPermission('leads:update') ? () => setLabelManagerOpen(true) : undefined
                    }
                  />
                </InfoSection>

                {/* AI Conversion Probability Panel (Live Engagement + Gemini Prediction) */}
                <AiLeadScoringPanel
                  conversionProbability={detail.conversion_probability}
                  engagementScore={detail.engagement_score}
                  engagementMetrics={detail.engagementMetrics}
                  prediction={detail.ai_prediction}
                  predicting={aiPredicting}
                  error={aiPredictError}
                  canPredict={hasPermission('leads:update')}
                  onPredict={() => handleAiPredictLead(detail.id)}
                />

                {/* Automated Rule-Based Lead Score Breakdown */}
                <InfoSection
                  title="Automated Lead Score"
                  action={
                    hasPermission('leads:update') ? (
                      <button
                        type="button"
                        disabled={rescoring}
                        onClick={() => handleRescoreLead(detail.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#635BDB] dark:text-[#A5B4FC] hover:underline disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3 w-3 ${rescoring ? 'animate-spin' : ''}`} />
                        <span>Rescore Rules</span>
                      </button>
                    ) : null
                  }
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Flame
                          className={`h-4 w-4 ${
                            detail.score_tier === 'Hot'
                              ? 'text-rose-600 dark:text-rose-400'
                              : detail.score_tier === 'Warm'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-400'
                          }`}
                        />
                        <StatusLabel status={detail.score_tier || 'Cold'} />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          · Hot ≥ {detail.scoringConfig?.hotThreshold ?? 70} · Warm ≥ {detail.scoringConfig?.warmThreshold ?? 40}
                          {detail.last_scored_at ? ` · Updated ${formatDateTime(detail.last_scored_at)}` : ''}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {detail.lead_score ?? 0}
                        </span>
                        <span className="text-xs font-mono text-slate-400"> / 100</span>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          detail.score_tier === 'Hot'
                            ? 'bg-rose-500'
                            : detail.score_tier === 'Warm'
                              ? 'bg-amber-500'
                              : 'bg-slate-400 dark:bg-slate-600'
                        }`}
                        style={{
                          width: `${Math.max(4, Math.min(100, Number(detail.lead_score || 0)))}%`,
                        }}
                      />
                    </div>

                    {detail.scoreBreakdown && detail.scoreBreakdown.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                        {detail.scoreBreakdown.map((item) => (
                          <div
                            key={item.rule_id}
                            className="py-2 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                                {item.rule_name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {item.category} ·{' '}
                                {item.matched_reason ||
                                  (item.field
                                    ? formatRuleCondition(item.field, item.operator || '', item.value || '')
                                    : item.rule_name)}
                              </p>
                            </div>
                            <span
                              className={`font-mono tabular-nums font-semibold shrink-0 ${
                                item.points >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {item.points > 0 ? `+${item.points}` : item.points}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        No active scoring rules matched this lead profile yet.
                      </p>
                    )}
                  </div>
                </InfoSection>

                {/* Lead Profile Information Grid */}
                <InfoSection title="Lead Information">
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <InfoField label="Work Email" value={detail.email || '—'} />
                    <InfoField label="Phone" value={detail.phone || '—'} mono />
                    <InfoField label="Company" value={detail.company_name} />
                    <InfoField label="Designation" value={detail.designation || '—'} />
                    <InfoField
                      label="Website"
                      value={
                        getSafeWebsiteHref(detail.website) ? (
                          <a
                            href={getSafeWebsiteHref(detail.website) || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#635BDB] dark:text-[#A5B4FC] hover:underline break-all"
                          >
                            {detail.website}
                          </a>
                        ) : (
                          '—'
                        )
                      }
                    />
                    <InfoField label="City / Location" value={[detail.city, detail.state, detail.country].filter(Boolean).join(', ') || '—'} />
                    {detail.address && (
                      <div className="sm:col-span-2">
                        <InfoField label="Address" value={detail.address} />
                      </div>
                    )}
                    <InfoField label="Estimated Budget (INR)" value={formatCurrency(detail.estimated_budget)} mono />
                    <InfoField label="Interested Service" value={detail.interested_service || '—'} />
                    <InfoField label="Lead Source" value={detail.lead_source} />
                    <InfoField label="Category / Industry" value={detail.industry || '—'} />
                    <InfoField label="Expected Close" value={formatShortDate(detail.expected_closing_date)} mono />
                    <InfoField label="Assigned Sales Executive" value={detail.owner_name || 'Unassigned'} />
                    <InfoField
                      label="Assignment Status"
                      value={
                        <StatusLabel
                          status={
                            detail.assignment_status ||
                            (detail.assigned_to ? 'ASSIGNED' : 'UNASSIGNED')
                          }
                        />
                      }
                    />
                    <InfoField
                      label="Assigned Date"
                      value={detail.assigned_at ? formatDateTime(detail.assigned_at) : '—'}
                      mono
                    />
                  </dl>
                  {detail.description && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Context &amp; Requirements
                      </p>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                        {detail.description}
                      </p>
                    </div>
                  )}
                </InfoSection>

                {detail.customer && (
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs">
                    <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                      Linked Deduplicated Customer Record · {detail.customer.customer_code}
                    </p>
                    <p className="text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {detail.customer.company_name} ({detail.customer.primary_email})
                    </p>
                  </div>
                )}

                {canAssignLeads && effectiveExecutives.length > 0 && (
                  <InfoSection
                    title={detail.assigned_to ? 'Reassign Lead Ownership' : 'Assign Lead to Sales Executive'}
                  >
                    <form onSubmit={handleReassign} className="space-y-3">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#635BDB]" />
                        <span>
                          Only active Sales Executives are eligible. Every assignment is preserved in the audit trail.
                        </span>
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          required
                          value={reassignOwner}
                          onChange={(e) => setReassignOwner(e.target.value)}
                          className={`${CRM_SELECT} w-full`}
                        >
                          <option value="">Select active Sales Executive...</option>
                          {effectiveExecutives.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.first_name} {u.last_name}
                              {u.employee_code ? ` · ${u.employee_code}` : ''} ·{' '}
                              {u.designation || 'Sales Executive'}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={reassignReason}
                          onChange={(e) => setReassignReason(e.target.value)}
                          placeholder="Reason for assignment / reassignment..."
                          className={CRM_INPUT}
                        />
                      </div>
                      <button type="submit" disabled={!reassignOwner} className={CRM_BTN_PRIMARY}>
                        {detail.assigned_to ? 'Save Reassignment' : 'Assign Lead'}
                      </button>
                    </form>
                  </InfoSection>
                )}
              </div>
            )}

            {detailTab === 'emails' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Correspondence logged for {detail.first_name} {detail.last_name} ({detail.email})
                  </div>
                  {hasPermission('leads:update') && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setComposerDirection('Outbound');
                          setComposerLead(detail);
                        }}
                        className={CRM_BTN_PRIMARY}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Compose Email</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setComposerDirection('Inbound');
                          setComposerLead(detail);
                        }}
                        className={CRM_BTN_SECONDARY}
                      >
                        <Inbox className="h-3.5 w-3.5" />
                        <span>Log Reply</span>
                      </button>
                    </div>
                  )}
                </div>

                <LeadSequenceEnrollmentsPanel
                  leadId={detail.id}
                  canManage={hasPermission('leads:update')}
                  onUpdated={() => openDetail(detail.id)}
                />

                {!detail.emailLogs || detail.emailLogs.length === 0 ? (
                  <EmptyState
                    title="No emails logged yet"
                    description="Use Compose Email to send a templated message or Log Reply to record an inbound response."
                  />
                ) : (
                  <div className="space-y-3">
                    {detail.emailLogs.map((log) => (
                      <article
                        key={log.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {log.subject}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <StatusLabel status={log.direction} />
                              <span>·</span>
                              <StatusLabel status={log.status} />
                              <span>·</span>
                              <span>
                                {log.direction === 'Inbound' ? 'From' : 'To'} {log.recipient_email}
                              </span>
                              {log.template_name && (
                                <>
                                  <span>·</span>
                                  <span>Template: {log.template_name}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                            <p className="font-mono tabular-nums">{formatDateTime(log.sent_at)}</p>
                            <p>{log.sent_by_name || 'Sales Team'}</p>
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50/70 dark:bg-slate-900/50 rounded-lg p-3 border border-slate-100 dark:border-slate-800">
                          {log.body}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailTab === 'history' && (
              <InfoSection title={`Ownership Trail · ${detail.lead_code}`}>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
                  <History className="h-3.5 w-3.5 text-[#635BDB]" />
                  <span>Complete chronological assignment history</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detail.assignmentHistory.map((h) => (
                      <div key={h.id} className="py-3 first:pt-0 last:pb-0 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {h.previous_owner_name
                                ? `${h.previous_owner_name} → ${h.new_owner_name}`
                                : `Assigned to ${h.new_owner_name}`}
                            </p>
                            <StatusLabel
                              status={h.action_type || (h.previous_owner_name ? 'REASSIGNED' : 'ASSIGNED')}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {formatDateTime(h.reassigned_at)}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 mt-1">
                          {h.reason || 'Ownership updated'} · By {h.reassigned_by_name || 'System'}
                        </p>
                      </div>
                    ))}
                </div>
              </InfoSection>
            )}

            {detailTab === 'notes' && (
              <div className="space-y-4">
                <InfoSection title="Add a Note">
                  <form onSubmit={handleAddNote} className="space-y-3">
                    <textarea
                      rows={3}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Record call insights, stakeholder feedback, or next steps..."
                      className={CRM_TEXTAREA}
                    />
                    <button type="submit" className={CRM_BTN_PRIMARY}>
                      Add Note
                    </button>
                  </form>
                </InfoSection>
                <InfoSection title={`Saved Notes (${detail.notes.length})`}>
                  {detail.notes.length === 0 ? (
                    <p className="text-xs text-slate-500">No notes recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detail.notes.map((n) => (
                        <div key={n.id} className="py-3 first:pt-0 last:pb-0 text-xs">
                          <div className="flex items-center justify-between text-slate-500">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{n.author}</span>
                            <span className="font-mono text-[11px]">{formatDateTime(n.created_at)}</span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">{n.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </InfoSection>
              </div>
            )}

            {detailTab === 'deals' && (
              <div className="space-y-5">
                <InfoSection title={`Linked Deals (${detail.relatedDeals.length})`}>
                  {detail.relatedDeals.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No deals linked yet. Use Convert to Deal to create one without duplicating customer records.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detail.relatedDeals.map((d) => (
                        <div key={d.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{d.deal_title}</p>
                            <p className="text-slate-500">{d.deal_code} · {d.pipeline_stage}</p>
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(d.deal_value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </InfoSection>

                <InfoSection title={`Linked Activities (${detail.activities.length})`}>
                  {detail.activities.length === 0 ? (
                    <p className="text-xs text-slate-500">No activities scheduled for this lead.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detail.activities.map((a) => (
                        <div key={a.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">{a.title}</p>
                            <p className="text-slate-500">{a.activity_type} · {a.owner_name}</p>
                          </div>
                          <div className="text-right">
                            <StatusLabel status={a.status} />
                            <p className="font-mono text-[11px] text-slate-400 mt-0.5">{formatShortDate(a.due_date)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </InfoSection>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Zoho-Style Grouped Create / Edit Lead Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingLead ? `Edit Lead · ${editingLead.lead_code}` : 'Add New Lead'}
        subtitle="Duplicate email + company combinations are checked automatically."
      >
        <form onSubmit={handleSaveLead} className="space-y-5">
          <FormSection title="Contact & Company Information">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>First Name *</label>
                <input
                  required
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Last Name *</label>
                <input
                  required
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Company Name *</label>
                <input
                  required
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Work Email *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Designation</label>
                <input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
            </div>
          </FormSection>

          <FormSection title="Qualification & Pipeline">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>Lead Source</label>
                <select
                  value={form.lead_source}
                  onChange={(e) => setForm({ ...form, lead_source: e.target.value })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {LEAD_SOURCES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Status</label>
                <select
                  value={form.lead_status}
                  onChange={(e) => setForm({ ...form, lead_status: e.target.value })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {LEAD_STATUSES.filter((s) => s !== 'All').map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {['Low', 'Medium', 'High', 'Urgent'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Estimated Budget (INR ₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.estimated_budget}
                  onChange={(e) => setForm({ ...form, estimated_budget: Number(e.target.value) })}
                  className={`${CRM_INPUT} font-mono`}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Interested Product / Service</label>
                <input
                  value={form.interested_service}
                  onChange={(e) => setForm({ ...form, interested_service: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              {canAssignLeads && (
                <div>
                  <label className={CRM_LABEL}>Assigned Sales Executive</label>
                  <select
                    value={form.assigned_to}
                    onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                    className={`${CRM_SELECT} w-full`}
                  >
                    <option value="">Leave Unassigned</option>
                    {effectiveExecutives.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.first_name} {u.last_name}
                        {u.employee_code ? ` · ${u.employee_code}` : ''} ({u.designation || 'Sales Executive'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </FormSection>

          <FormSection title="Tags & Labels">
            <LeadTagEditor
              selectedLabels={formLabels}
              workspaceLabels={workspaceLabels}
              canEdit={true}
              onChange={setFormLabels}
              onOpenLabelManager={
                hasPermission('leads:update') ? () => setLabelManagerOpen(true) : undefined
              }
            />
          </FormSection>

          <div>
            <label className={CRM_LABEL}>Description / Notes</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={CRM_TEXTAREA}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={CRM_BTN_PRIMARY}>
              {saving ? 'Saving...' : editingLead ? 'Save Changes' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert Lead to Deal Modal */}
      <Modal
        open={Boolean(convertLead)}
        onClose={() => setConvertLead(null)}
        title="Convert Lead to Deal"
        subtitle="Automatically reuses an existing Customer record if this company/email already exists."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleConvert} className="space-y-4">
          <div>
            <label className={CRM_LABEL}>Deal Title *</label>
            <input
              required
              value={convertTitle}
              onChange={(e) => setConvertTitle(e.target.value)}
              className={CRM_INPUT}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={CRM_LABEL}>Deal Value (INR ₹)</label>
              <input
                type="number"
                min={0}
                required
                value={convertValue}
                onChange={(e) => setConvertValue(Number(e.target.value))}
                className={`${CRM_INPUT} font-mono`}
              />
            </div>
            <div>
              <label className={CRM_LABEL}>Initial Pipeline Stage</label>
              <select
                value={convertStage}
                onChange={(e) => setConvertStage(e.target.value)}
                className={`${CRM_SELECT} w-full`}
              >
                {['Qualification', 'Needs Analysis', 'Proposal', 'Negotiation', 'Contract Sent'].map(
                  (st) => (
                    <option key={st} value={st}>{st}</option>
                  )
                )}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setConvertLead(null)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              Confirm Conversion
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk / Single Lead Assignment Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => !assignSubmitting && setAssignModalOpen(false)}
        title={assignTargetLeadIds.length > 1 ? 'Bulk Assign Leads' : 'Assign Lead'}
        subtitle="Assign selected leads to an active Sales Executive. Every change is logged to the ownership audit trail."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleConfirmBulkAssign} className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Selected Leads
              </span>
              <span className="font-mono tabular-nums font-bold text-[#635BDB] dark:text-[#A5B4FC]">
                {assignTargetLeadIds.length}{' '}
                {assignTargetLeadIds.length === 1 ? 'lead' : 'leads'}
              </span>
            </div>
            {selectedAssignLeads.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                {selectedAssignLeads.slice(0, 5).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {l.first_name} {l.last_name}
                      </span>{' '}
                      · {l.company_name} ({l.lead_code})
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                      {l.owner_name || 'Unassigned'}
                    </span>
                  </div>
                ))}
                {selectedAssignLeads.length > 5 && (
                  <p className="text-[11px] text-slate-400">
                    +{selectedAssignLeads.length - 5} more lead(s) selected
                  </p>
                )}
              </div>
            )}
          </div>

          {alreadyAssignedCount > 0 && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p>
                <span className="font-semibold">
                  {alreadyAssignedCount} of {assignTargetLeadIds.length}
                </span>{' '}
                selected lead(s) are already assigned and will be{' '}
                <span className="font-semibold">reassigned</span>. Previous ownership records remain
                preserved in Assignment History.
              </p>
            </div>
          )}

          <div>
            <label className={CRM_LABEL}>Select Active Sales Executive *</label>
            <select
              required
              disabled={loadingExecs || assignSubmitting}
              value={assignExecutiveId}
              onChange={(e) => setAssignExecutiveId(e.target.value)}
              className={`${CRM_SELECT} w-full`}
            >
              <option value="">
                {loadingExecs ? 'Loading Sales Executives...' : 'Choose an active Sales Executive...'}
              </option>
              {effectiveExecutives.map((exec) => (
                <option key={exec.id} value={exec.id}>
                  {exec.first_name} {exec.last_name}
                  {exec.employee_code ? ` · ${exec.employee_code}` : ''} ·{' '}
                  {exec.designation || 'Sales Executive'} · {exec.department || 'Sales'} ·{' '}
                  {exec.employment_status || 'Active'}
                  {typeof exec.assigned_lead_count === 'number'
                    ? ` (${exec.assigned_lead_count} assigned)`
                    : ''}
                </option>
              ))}
            </select>
            {effectiveExecutives.length === 0 && !loadingExecs && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                No active Sales Executives are available within your team scope.
              </p>
            )}
          </div>

          {selectedExecutiveMeta && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 bg-white dark:bg-slate-900/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  name={`${selectedExecutiveMeta.first_name} ${selectedExecutiveMeta.last_name}`}
                  color={selectedExecutiveMeta.avatar_color}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {selectedExecutiveMeta.first_name} {selectedExecutiveMeta.last_name}{' '}
                    {selectedExecutiveMeta.employee_code && (
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({selectedExecutiveMeta.employee_code})
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {selectedExecutiveMeta.designation || 'Sales Executive'} ·{' '}
                    {selectedExecutiveMeta.department || 'Sales'}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <StatusLabel status={selectedExecutiveMeta.employment_status || 'Active'} />
                {typeof selectedExecutiveMeta.active_lead_count === 'number' && (
                  <p className="text-[10px] font-mono tabular-nums text-slate-500 mt-0.5">
                    {selectedExecutiveMeta.active_lead_count} active leads
                  </p>
                )}
              </div>
            </div>
          )}

          <div>
            <label className={CRM_LABEL}>Assignment Note / Reason (Optional)</label>
            <input
              type="text"
              value={assignReason}
              onChange={(e) => setAssignReason(e.target.value)}
              placeholder="e.g., Regional territory routing, workload balancing..."
              className={CRM_INPUT}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={assignSubmitting}
              onClick={() => setAssignModalOpen(false)}
              className={CRM_BTN_SECONDARY}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assignSubmitting || !assignExecutiveId}
              className={CRM_BTN_PRIMARY}
            >
              {assignSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Assigning...</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Confirm Assignment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Advanced Multi-Format Lead Import Modal (.json, .csv, .xlsx, .xls) */}
      <LeadImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          loadLeads();
          loadWorkspaceLabels();
        }}
        onViewNewLeads={handleViewImportedLeads}
      />

      {/* Quick Edit Lead Tags Modal (triggered directly from Leads Table) */}
      <Modal
        open={Boolean(quickTagLead)}
        onClose={() => setQuickTagLead(null)}
        title={
          quickTagLead
            ? `Tags · ${quickTagLead.first_name} ${quickTagLead.last_name}`
            : 'Edit Lead Tags'
        }
        subtitle={
          quickTagLead
            ? `${quickTagLead.company_name} · ${quickTagLead.lead_code}`
            : undefined
        }
        maxWidth="max-w-lg"
      >
        {quickTagLead && (
          <div className="space-y-4">
            <LeadTagEditor
              selectedLabels={resolveLeadLabels(
                quickTagLead.labels,
                quickTagLead.tags,
                workspaceLabels
              )}
              workspaceLabels={workspaceLabels}
              canEdit={hasPermission('leads:update')}
              saving={savingLeadTagsId === quickTagLead.id}
              onChange={(nextLabels) => handleUpdateLeadTags(quickTagLead.id, nextLabels)}
              onOpenLabelManager={() => {
                setQuickTagLead(null);
                setLabelManagerOpen(true);
              }}
            />
            <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setQuickTagLead(null)}
                className={CRM_BTN_SECONDARY}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Workspace Color-Coded Label Manager Modal */}
      <LabelManagerModal
        open={labelManagerOpen}
        onClose={() => setLabelManagerOpen(false)}
        labels={workspaceLabels}
        onCreateLabel={handleCreateWorkspaceLabel}
        onUpdateLabel={handleUpdateWorkspaceLabel}
        onDeleteLabel={handleDeleteWorkspaceLabel}
      />

      {/* Email Template Composer Modal */}
      <EmailComposerModal
        open={Boolean(composerLead)}
        onClose={() => {
          setComposerLead(null);
          setComposerInitialSubject('');
          setComposerInitialBody('');
        }}
        lead={composerLead}
        initialDirection={composerDirection}
        initialSubject={composerInitialSubject}
        initialBody={composerInitialBody}
        onSent={() => {
          loadLeads();
          if (detail && composerLead && detail.id === composerLead.id) {
            openDetail(detail.id);
          }
        }}
      />
    </div>
  );
}
