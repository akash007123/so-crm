import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Eye,
  Mail,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import { EmailSequencesTab } from '../components/emails/EmailSequencesTab';
import {
  EMAIL_MERGE_VARIABLES,
  EMAIL_TEMPLATE_CATEGORIES,
  EmailComposerModal,
  interpolateEmailText,
} from '../components/leads/EmailComposerModal';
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
  ModuleHeader,
  SummaryRibbon,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  EmptyState,
  formatDateTime,
  Modal,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import type { EmailLog, EmailTemplate, EmailTemplateCategory } from '../types/crm';

const SAMPLE_PREVIEW_VARS: Record<string, string> = {
  first_name: 'Elena',
  last_name: 'Vance',
  company_name: 'Helios Robotics',
  interested_service: 'Enterprise Fleet Telemetry',
  estimated_budget: '₹1,45,000',
  sender_name: 'Alex Chen',
  sender_title: 'Senior Sales Executive',
};

const EMPTY_TEMPLATE_FORM = {
  name: '',
  category: 'Follow-up' as EmailTemplateCategory,
  subject: '',
  body: '',
  is_shared: true,
};

export function EmailTemplatesPage({ externalSearch = '' }: { externalSearch?: string }) {
  const { user, hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState<'templates' | 'sequences' | 'history'>('templates');
  const [sequenceCounts, setSequenceCounts] = useState({ sequences: 0, activeEnrollments: 0 });

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [templateSearch, setTemplateSearch] = useState('');

  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [directionFilter, setDirectionFilter] = useState<'All' | 'Outbound' | 'Inbound'>('All');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [form, setForm] = useState({ ...EMPTY_TEMPLATE_FORM });
  const [editorPreview, setEditorPreview] = useState(false);
  const [editorActiveField, setEditorActiveField] = useState<'subject' | 'body'>('body');
  const [savingTemplate, setSavingTemplate] = useState(false);
  const subjectRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerTemplateId, setComposerTemplateId] = useState<string | null>(null);
  const [composerDirection, setComposerDirection] = useState<'Outbound' | 'Inbound'>('Outbound');

  useEffect(() => {
    if (externalSearch) {
      setTemplateSearch(externalSearch);
      setHistorySearch(externalSearch);
    }
  }, [externalSearch]);

  const loadTemplates = async () => {
    setTemplatesLoading(true);
    try {
      const qs = new URLSearchParams();
      if (categoryFilter !== 'All') qs.set('category', categoryFilter);
      if (templateSearch.trim()) qs.set('search', templateSearch.trim());
      const res = await apiFetch<{ items: EmailTemplate[] }>(`/emails/templates?${qs.toString()}`);
      setTemplates(res.items);
    } catch (err: any) {
      toast.error(err.message || 'Unable to load email templates');
    } finally {
      setTemplatesLoading(false);
    }
  };

  const loadLogs = async () => {
    setLogsLoading(true);
    try {
      const qs = new URLSearchParams();
      if (directionFilter !== 'All') qs.set('direction', directionFilter);
      if (historySearch.trim()) qs.set('search', historySearch.trim());
      const res = await apiFetch<{ items: EmailLog[] }>(`/emails/logs?${qs.toString()}`);
      setLogs(res.items);
    } catch (err: any) {
      toast.error(err.message || 'Unable to load contact email history');
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, [categoryFilter, templateSearch]);

  useEffect(() => {
    loadLogs();
  }, [directionFilter, historySearch]);

  useEffect(() => {
    apiFetch<{ items: Array<{ active_enrollments?: number }> }>('/emails/sequences')
      .then((res) => {
        const items = res.items || [];
        setSequenceCounts({
          sequences: items.length,
          activeEnrollments: items.reduce((sum, s) => sum + (s.active_enrollments || 0), 0),
        });
      })
      .catch(() => {});
  }, []);

  const previewVars = useMemo(
    () => ({
      ...SAMPLE_PREVIEW_VARS,
      sender_name: user ? `${user.first_name} ${user.last_name}` : SAMPLE_PREVIEW_VARS.sender_name,
      sender_title: user?.designation || user?.role || SAMPLE_PREVIEW_VARS.sender_title,
    }),
    [user]
  );

  const openCreateTemplate = () => {
    setEditingTemplate(null);
    setForm({ ...EMPTY_TEMPLATE_FORM });
    setEditorPreview(false);
    setEditorOpen(true);
  };

  const openEditTemplate = (tpl: EmailTemplate) => {
    setEditingTemplate(tpl);
    setForm({
      name: tpl.name,
      category: tpl.category,
      subject: tpl.subject,
      body: tpl.body,
      is_shared: Boolean(tpl.is_shared),
    });
    setEditorPreview(false);
    setEditorOpen(true);
  };

  const openDuplicateTemplate = (tpl: EmailTemplate) => {
    setEditingTemplate(null);
    setForm({
      name: `${tpl.name} (Copy)`,
      category: tpl.category,
      subject: tpl.subject,
      body: tpl.body,
      is_shared: Boolean(tpl.is_shared),
    });
    setEditorPreview(false);
    setEditorOpen(true);
  };

  const handleInsertVariable = (token: string) => {
    if (editorActiveField === 'subject') {
      const el = subjectRef.current;
      if (el) {
        const start = el.selectionStart ?? form.subject.length;
        const end = el.selectionEnd ?? form.subject.length;
        const next = form.subject.slice(0, start) + token + form.subject.slice(end);
        setForm((prev) => ({ ...prev, subject: next }));
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        });
      } else {
        setForm((prev) => ({ ...prev, subject: prev.subject + token }));
      }
      return;
    }

    const el = bodyRef.current;
    if (el) {
      const start = el.selectionStart ?? form.body.length;
      const end = el.selectionEnd ?? form.body.length;
      const next = form.body.slice(0, start) + token + form.body.slice(end);
      setForm((prev) => ({ ...prev, body: next }));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      setForm((prev) => ({ ...prev, body: prev.body + token }));
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTemplate(true);
    try {
      if (editingTemplate) {
        await apiFetch(`/emails/templates/${editingTemplate.id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        toast.success('Email template updated');
      } else {
        await apiFetch('/emails/templates', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        toast.success('Email template created');
      }
      setEditorOpen(false);
      loadTemplates();
    } catch (err: any) {
      toast.error(err.message || 'Unable to save template');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (tpl: EmailTemplate) => {
    try {
      await apiFetch(`/emails/templates/${tpl.id}`, { method: 'DELETE' });
      toast.success(`Deleted "${tpl.name}"`);
      loadTemplates();
    } catch (err: any) {
      toast.error(err.message || 'Unable to delete template');
    }
  };

  const canModifyTemplate = (tpl: EmailTemplate) => {
    if (!user) return false;
    return user.role === 'Admin' || tpl.created_by === user.id;
  };

  const outboundCount = logs.filter((l) => l.direction === 'Outbound').length;
  const inboundCount = logs.filter((l) => l.direction === 'Inbound').length;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Emails, Sequences & Templates"
        count={
          activeTab === 'templates'
            ? templates.length
            : activeTab === 'sequences'
              ? sequenceCounts.sequences
              : logs.length
        }
        countLabel={
          activeTab === 'templates'
            ? 'templates'
            : activeTab === 'sequences'
              ? 'sequences'
              : 'emails'
        }
        subtitle="Build reusable outreach templates, configure stage-triggered multi-step follow-up sequences, and inspect lead email logs."
        actions={
          <>
            <button type="button" onClick={openCreateTemplate} className={CRM_BTN_SECONDARY}>
              <Plus className="h-3.5 w-3.5" />
              <span>New Template</span>
            </button>
            {hasPermission('leads:update') && (
              <button
                type="button"
                onClick={() => {
                  setComposerTemplateId(null);
                  setComposerDirection('Outbound');
                  setComposerOpen(true);
                }}
                className={CRM_BTN_PRIMARY}
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Compose / Log Email</span>
              </button>
            )}
          </>
        }
      />

      <SummaryRibbon
        items={[
          {
            label: 'Available Templates',
            value: templates.length,
            subtext: 'Shared workspace & personal drafts',
          },
          {
            label: 'Automated Sequences',
            value: sequenceCounts.sequences,
            subtext: `${sequenceCounts.activeEnrollments} active lead enrollments`,
            tone: 'sky',
          },
          {
            label: 'Outbound Emails Logged',
            value: outboundCount,
            subtext: 'Synced to lead timelines',
            tone: 'brand',
          },
          {
            label: 'Inbound Replies Logged',
            value: inboundCount,
            subtext: 'Auto-pauses active sequences',
            tone: 'emerald',
          },
        ]}
      />

      <ViewTabsBar
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'templates' | 'sequences' | 'history')}
        tabs={[
          { id: 'templates', label: 'Template Library', count: templates.length },
          { id: 'sequences', label: 'Automated Sequences', count: sequenceCounts.sequences },
          { id: 'history', label: 'Contact Email History', count: logs.length },
        ]}
      />

      {activeTab === 'templates' ? (
        <FilterToolbar
          search={templateSearch}
          onSearchChange={setTemplateSearch}
          searchPlaceholder="Search templates by name or subject..."
          hasActiveFilters={Boolean(templateSearch.trim() || categoryFilter !== 'All')}
          onResetFilters={() => {
            setTemplateSearch('');
            setCategoryFilter('All');
          }}
        >
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter templates by category"
            className={CRM_SELECT}
          >
            <option value="All">All Categories</option>
            {EMAIL_TEMPLATE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </FilterToolbar>
      ) : activeTab === 'history' ? (
        <FilterToolbar
          search={historySearch}
          onSearchChange={setHistorySearch}
          searchPlaceholder="Search contact, company, or subject..."
          hasActiveFilters={Boolean(historySearch.trim() || directionFilter !== 'All')}
          onResetFilters={() => {
            setHistorySearch('');
            setDirectionFilter('All');
          }}
        >
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as 'All' | 'Outbound' | 'Inbound')}
            aria-label="Filter email history by direction"
            className={CRM_SELECT}
          >
            <option value="All">All Directions</option>
            <option value="Outbound">Outbound Sent</option>
            <option value="Inbound">Inbound Replies</option>
          </select>
        </FilterToolbar>
      ) : null}

      {/* AUTOMATED SEQUENCES TAB */}
      {activeTab === 'sequences' && (
        <EmailSequencesTab
          templates={templates}
          externalSearch={externalSearch}
          onEmailsChanged={loadLogs}
          onCountsChange={setSequenceCounts}
        />
      )}

      {/* TEMPLATE LIBRARY TAB */}
      {activeTab === 'templates' && (
        <DataTableShell>
          {templatesLoading ? (
            <SkeletonRows rows={4} />
          ) : templates.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No matching email templates"
                description="Create a reusable template with merge fields like {{first_name}} and {{company_name}} to speed up lead outreach."
                actionLabel="Create Email Template"
                onAction={openCreateTemplate}
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                        {tpl.name}
                      </h2>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-medium text-[#635BDB] dark:text-[#A5B4FC]">
                        {tpl.category}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {tpl.is_shared ? 'Shared with team' : 'Private draft'}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Subject: {tpl.subject}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 whitespace-pre-line leading-relaxed">
                      {tpl.body}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-0.5 font-mono">
                      By {tpl.author_name || 'System'} · Updated {formatDateTime(tpl.updated_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasPermission('leads:update') && (
                      <button
                        type="button"
                        onClick={() => {
                          setComposerTemplateId(tpl.id);
                          setComposerDirection('Outbound');
                          setComposerOpen(true);
                        }}
                        className={CRM_BTN_PRIMARY}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Use Template</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openDuplicateTemplate(tpl)}
                      className={CRM_BTN_SECONDARY}
                      title="Duplicate template"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </button>
                    {canModifyTemplate(tpl) && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditTemplate(tpl)}
                          className={CRM_BTN_SECONDARY}
                          title="Edit template"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl)}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete template"
                          aria-label={`Delete ${tpl.name}`}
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
      )}

      {/* CONTACT EMAIL HISTORY TAB */}
      {activeTab === 'history' && (
        <DataTableShell>
          {logsLoading ? (
            <SkeletonRows rows={5} />
          ) : logs.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No email history logged yet"
                description="Send a templated email or log a received reply to start building your contact correspondence trail."
                actionLabel={hasPermission('leads:update') ? 'Compose / Log Email' : undefined}
                onAction={
                  hasPermission('leads:update')
                    ? () => {
                        setComposerTemplateId(null);
                        setComposerDirection('Outbound');
                        setComposerOpen(true);
                      }
                    : undefined
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <div
                    key={log.id}
                    className="p-4 sm:px-5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setExpandedLogId(isExpanded ? null : log.id);
                        }
                      }}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <Avatar
                          name={log.sent_by_name || log.contact_name}
                          color={log.sent_by_color || (log.direction === 'Inbound' ? '#0D9488' : '#635BDB')}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {log.subject}
                            </span>
                            <StatusLabel status={log.direction} />
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <StatusLabel status={log.status} />
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            {log.contact_name} · {log.company_name} ({log.recipient_email})
                            {log.lead_code ? ` · ${log.lead_code}` : ''}
                          </p>
                          {!isExpanded && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-1">
                              {log.body}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 text-right">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          <p className="font-mono tabular-nums">{formatDateTime(log.sent_at)}</p>
                          <p>{log.sent_by_name || 'System'}</p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3.5 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 sm:pl-11">
                        {log.template_name && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Template used:{' '}
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {log.template_name}
                            </span>
                          </p>
                        )}
                        <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50/80 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 rounded-lg p-3.5">
                          {log.body}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </DataTableShell>
      )}

      {/* Template Create / Edit Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingTemplate ? `Edit Template · ${editingTemplate.name}` : 'Create Reusable Email Template'}
        subtitle="Use dynamic merge fields to personalize outreach automatically for each lead."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Available across the Lead Detail drawer and Email Templates library.
            </p>
            <button
              type="button"
              onClick={() => setEditorPreview((p) => !p)}
              className={editorPreview ? CRM_BTN_PRIMARY : CRM_BTN_SECONDARY}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{editorPreview ? 'Back to Editor' : 'Sample Preview'}</span>
            </button>
          </div>

          <FormSection title="Template Metadata">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>Template Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Enterprise Discovery Follow-up"
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as EmailTemplateCategory })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {EMAIL_TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
          </FormSection>

          {editorPreview ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 space-y-3">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2.5 text-xs">
                <p className="text-slate-500 dark:text-slate-400">
                  Sample Contact:{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    Elena Vance · Helios Robotics
                  </span>
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  Subject:{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {interpolateEmailText(form.subject, previewVars) || '(No subject)'}
                  </span>
                </p>
              </div>
              <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed min-h-[150px]">
                {interpolateEmailText(form.body, previewVars) || '(Empty message body)'}
              </div>
            </div>
          ) : (
            <FormSection title="Message Content & Merge Fields">
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Click a merge variable to insert at cursor:</span>
                    <span className="font-mono">Target: {editorActiveField}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {EMAIL_MERGE_VARIABLES.map((v) => (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => handleInsertVariable(v.token)}
                        className="px-2 py-1 text-[11px] font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC]"
                      >
                        {v.token}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={CRM_LABEL}>Subject Line *</label>
                  <input
                    ref={subjectRef}
                    required
                    value={form.subject}
                    onFocus={() => setEditorActiveField('subject')}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Next steps for {{company_name}} — {{interested_service}}"
                    className={CRM_INPUT}
                  />
                </div>

                <div>
                  <label className={CRM_LABEL}>Body Content *</label>
                  <textarea
                    ref={bodyRef}
                    required
                    rows={8}
                    value={form.body}
                    onFocus={() => setEditorActiveField('body')}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    placeholder="Hi {{first_name}},&#10;&#10;Thank you for connecting with our team about {{interested_service}}..."
                    className={`${CRM_TEXTAREA} leading-relaxed`}
                  />
                </div>
              </div>
            </FormSection>
          )}

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_shared}
              onChange={(e) => setForm({ ...form, is_shared: e.target.checked })}
              className="rounded border-slate-300 dark:border-slate-600 accent-[#635BDB]"
            />
            <span>Share this template with all sales team members</span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setEditorOpen(false)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={savingTemplate} className={CRM_BTN_PRIMARY}>
              {savingTemplate ? 'Saving...' : editingTemplate ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      </Modal>

      <EmailComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        initialTemplateId={composerTemplateId}
        initialDirection={composerDirection}
        onSent={() => {
          loadTemplates();
          loadLogs();
        }}
      />
    </div>
  );
}
