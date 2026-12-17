import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, FileText, Inbox, Mail, Send } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/client';
import { formatINR } from '../../utils/currency';
import { useAuth } from '../../context/AuthContext';
import type { EmailTemplate, EmailTemplateCategory, Lead, LeadDetail } from '../../types/crm';
import { Modal } from '../ui/Primitives';

export const EMAIL_TEMPLATE_CATEGORIES: EmailTemplateCategory[] = [
  'Introduction',
  'Follow-up',
  'Proposal',
  'Meeting Request',
  'Re-engagement',
  'Onboarding',
];

export const EMAIL_MERGE_VARIABLES = [
  { key: 'first_name', label: 'First Name', token: '{{first_name}}' },
  { key: 'last_name', label: 'Last Name', token: '{{last_name}}' },
  { key: 'company_name', label: 'Company', token: '{{company_name}}' },
  { key: 'interested_service', label: 'Service', token: '{{interested_service}}' },
  { key: 'estimated_budget', label: 'Budget', token: '{{estimated_budget}}' },
  { key: 'sender_name', label: 'Sender Name', token: '{{sender_name}}' },
  { key: 'sender_title', label: 'Sender Title', token: '{{sender_title}}' },
] as const;

export function interpolateEmailText(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_m, key: string) => {
    const val = vars[key.toLowerCase()];
    return val !== undefined ? val : '';
  });
}

interface EmailComposerModalProps {
  open: boolean;
  onClose: () => void;
  lead?: Lead | LeadDetail | null;
  initialTemplateId?: string | null;
  initialDirection?: 'Outbound' | 'Inbound';
  initialSubject?: string;
  initialBody?: string;
  onSent?: () => void;
}

export function EmailComposerModal({
  open,
  onClose,
  lead,
  initialTemplateId = null,
  initialDirection = 'Outbound',
  initialSubject = '',
  initialBody = '',
  onSent,
}: EmailComposerModalProps) {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [availableLeads, setAvailableLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [direction, setDirection] = useState<'Outbound' | 'Inbound'>(initialDirection);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateCategory, setNewTemplateCategory] = useState<EmailTemplateCategory>('Follow-up');
  const [sending, setSending] = useState(false);
  const [activeField, setActiveField] = useState<'subject' | 'body'>('body');

  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeLead: Lead | LeadDetail | null = useMemo(() => {
    if (lead) return lead;
    return availableLeads.find((item) => item.id === selectedLeadId) || null;
  }, [lead, availableLeads, selectedLeadId]);

  useEffect(() => {
    if (!open) return;
    setDirection(initialDirection);
    setPreviewMode(false);
    setSaveAsTemplate(false);
    setNewTemplateName('');
    setNewTemplateCategory('Follow-up');

    if (lead) {
      setSelectedLeadId(lead.id);
      setRecipientEmail(lead.email || '');
    } else {
      setSelectedLeadId('');
      setRecipientEmail('');
    }

    let cancelled = false;
    const loadData = async () => {
      try {
        const tplRes = await apiFetch<{ items: EmailTemplate[] }>('/emails/templates');
        if (cancelled) return;
        setTemplates(tplRes.items);

        if (initialSubject || initialBody) {
          setSelectedTemplateId('');
          setSubject(initialSubject || '');
          setBody(initialBody || '');
        } else if (initialTemplateId) {
          const found = tplRes.items.find((t) => t.id === initialTemplateId);
          if (found) {
            setSelectedTemplateId(found.id);
            setSubject(found.subject);
            setBody(found.body);
          } else {
            setSelectedTemplateId('');
            setSubject('');
            setBody('');
          }
        } else {
          setSelectedTemplateId('');
          setSubject('');
          setBody('');
        }
      } catch (err: any) {
        if (!cancelled) toast.error(err.message || 'Unable to load email templates');
      }

      if (!lead) {
        try {
          const leadsRes = await apiFetch<{ items: Lead[] }>('/leads?limit=100');
          if (cancelled) return;
          setAvailableLeads(leadsRes.items);
          if (leadsRes.items.length > 0) {
            setSelectedLeadId(leadsRes.items[0].id);
            setRecipientEmail(leadsRes.items[0].email || '');
          }
        } catch {
          // ignore
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [open, lead?.id, initialTemplateId, initialDirection]);

  const mergeVars = useMemo<Record<string, string>>(() => {
    return {
      first_name: activeLead?.first_name || 'Alex',
      last_name: activeLead?.last_name || 'Morgan',
      company_name: activeLead?.company_name || 'Acme Corp',
      interested_service: activeLead?.interested_service || 'our enterprise solution',
      estimated_budget: activeLead?.estimated_budget
        ? formatINR(activeLead.estimated_budget)
        : 'TBD',
      sender_name: user ? `${user.first_name} ${user.last_name}` : 'Sales Team',
      sender_title: user?.designation || user?.role || 'Sales Executive',
    };
  }, [activeLead, user]);

  const previewSubject = useMemo(() => interpolateEmailText(subject, mergeVars), [subject, mergeVars]);
  const previewBody = useMemo(() => interpolateEmailText(body, mergeVars), [body, mergeVars]);

  const handleSelectLead = (id: string) => {
    setSelectedLeadId(id);
    const match = availableLeads.find((l) => l.id === id);
    if (match) {
      setRecipientEmail(match.email || '');
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) {
      setSubject(tpl.subject);
      setBody(tpl.body);
    }
  };

  const handleInsertVariable = (token: string) => {
    if (activeField === 'subject') {
      const el = subjectInputRef.current;
      if (el) {
        const start = el.selectionStart ?? subject.length;
        const end = el.selectionEnd ?? subject.length;
        const next = subject.slice(0, start) + token + subject.slice(end);
        setSubject(next);
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        });
      } else {
        setSubject((prev) => prev + token);
      }
      return;
    }

    const el = bodyTextareaRef.current;
    if (el) {
      const start = el.selectionStart ?? body.length;
      const end = el.selectionEnd ?? body.length;
      const next = body.slice(0, start) + token + body.slice(end);
      setBody(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      setBody((prev) => prev + token);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLead) {
      toast.error('Please select a lead or contact first.');
      return;
    }
    if (!subject.trim() || !body.trim()) {
      toast.error('Subject and message body are required.');
      return;
    }
    if (saveAsTemplate && !newTemplateName.trim()) {
      toast.error('Enter a template name to save this message as a reusable template.');
      return;
    }

    setSending(true);
    try {
      await apiFetch('/emails/send', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: activeLead.id,
          recipient_email: recipientEmail.trim() || activeLead.email,
          subject: subject.trim(),
          body: body.trim(),
          template_id: selectedTemplateId || null,
          direction,
          status: direction === 'Inbound' ? 'Replied' : 'Sent',
          save_as_template: saveAsTemplate,
          new_template_name: saveAsTemplate ? newTemplateName.trim() : undefined,
          new_template_category: saveAsTemplate ? newTemplateCategory : undefined,
        }),
      });
      toast.success(
        direction === 'Inbound'
          ? `Inbound reply logged for ${activeLead.first_name} ${activeLead.last_name}`
          : `Email sent and logged for ${activeLead.first_name} ${activeLead.last_name}`
      );
      onSent?.();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Unable to log email');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={direction === 'Inbound' ? 'Log Received Contact Email' : 'Compose & Log Lead Email'}
      subtitle={
        activeLead
          ? `${activeLead.first_name} ${activeLead.last_name} · ${activeLead.company_name} (${activeLead.lead_code})`
          : 'Select a lead or contact to compose with merge variables and record to email history.'
      }
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Direction toggle + Preview switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setDirection('Outbound')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                direction === 'Outbound'
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Compose & Send</span>
            </button>
            <button
              type="button"
              onClick={() => setDirection('Inbound')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                direction === 'Inbound'
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Log Received Reply</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              previewMode
                ? 'border-[#635BDB] bg-[#635BDB]/10 text-[#635BDB] dark:text-[#A5B4FC]'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{previewMode ? 'Back to Editor' : 'Live Preview'}</span>
          </button>
        </div>

        {/* Lead / Contact & Template Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Lead / Contact *
            </label>
            {lead ? (
              <div className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-900 dark:text-slate-100">
                <span className="font-medium">{lead.first_name} {lead.last_name}</span>
                <span className="text-slate-500 dark:text-slate-400"> · {lead.company_name}</span>
              </div>
            ) : (
              <select
                required
                value={selectedLeadId}
                onChange={(e) => handleSelectLead(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">Select a lead or contact...</option>
                {availableLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.first_name} {l.last_name} — {l.company_name} ({l.lead_code})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {direction === 'Inbound' ? 'Contact Email' : 'Recipient Email'} *
            </label>
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="contact@company.com"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        {/* Template Selector (shown in Outbound mode or when templates exist) */}
        {direction === 'Outbound' && (
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Apply Email Template
            </label>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
              <select
                value={selectedTemplateId}
                onChange={(e) => handleApplyTemplate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">Blank message (compose from scratch)</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    [{tpl.category}] {tpl.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {previewMode ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 space-y-1 text-xs">
              <p className="text-slate-500 dark:text-slate-400">
                {direction === 'Inbound' ? 'From' : 'To'}:{' '}
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {activeLead ? `${activeLead.first_name} ${activeLead.last_name}` : 'Contact'} &lt;{recipientEmail || 'email@company.com'}&gt;
                </span>
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Subject:{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {previewSubject || '(No subject)'}
                </span>
              </p>
            </div>
            <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed min-h-[160px]">
              {previewBody || '(Empty message body)'}
            </div>
          </div>
        ) : (
          <>
            {/* Merge Variables Toolbar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Insert dynamic merge variable (resolved automatically on send):</span>
                <span className="font-mono">Target: {activeField}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {EMAIL_MERGE_VARIABLES.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => handleInsertVariable(v.token)}
                    className="px-2 py-1 text-[11px] font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-[#635BDB] hover:text-[#635BDB] dark:hover:text-[#A5B4FC] transition-colors"
                  >
                    {v.token}
                  </button>
                ))}
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Subject *
              </label>
              <input
                ref={subjectInputRef}
                required
                value={subject}
                onFocus={() => setActiveField('subject')}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Next steps for {{company_name}} — {{interested_service}}"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            {/* Body */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Message Body *
              </label>
              <textarea
                ref={bodyTextareaRef}
                required
                rows={8}
                value={body}
                onFocus={() => setActiveField('body')}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Hi {{first_name}},&#10;&#10;Following up on our discussion regarding {{interested_service}}..."
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 leading-relaxed"
              />
            </div>
          </>
        )}

        {/* Save as Reusable Template Option */}
        {direction === 'Outbound' && (
          <div className="pt-1 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsTemplate}
                onChange={(e) => setSaveAsTemplate(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-[#635BDB]"
              />
              <span>Also save this draft as a reusable team email template</span>
            </label>

            {saveAsTemplate && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="Template name (e.g., Q4 Renewal Follow-up)"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={newTemplateCategory}
                  onChange={(e) => setNewTemplateCategory(e.target.value as EmailTemplateCategory)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {EMAIL_TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Logged automatically to the lead&apos;s Email History &amp; Activity timeline.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] disabled:opacity-60 text-white text-xs font-semibold"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>
                {sending
                  ? 'Logging...'
                  : direction === 'Inbound'
                    ? 'Log Received Email'
                    : 'Send & Log Email'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
