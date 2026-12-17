import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  Copy,
  ExternalLink,
  FileText,
  HelpCircle,
  Loader2,
  Mail,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  analyzeLeadWithAi,
  generateLeadCommunicationApi,
  type AiLeadIntelligenceResult,
} from '../../services/aiService';
import type { LeadDetail } from '../../types/crm';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_SELECT,
  CRM_TEXTAREA,
  InfoSection,
} from '../ui/CrmDesignSystem';
import { StatusLabel } from '../ui/Primitives';

const WHATSAPP_STYLES = [
  'Professional',
  'Friendly',
  'Short',
  'Sales-oriented',
  'Follow-up reminder',
] as const;

const EMAIL_SCENARIOS = [
  { id: 'initial_outreach', label: 'Initial Outreach' },
  { id: 'service_introduction', label: 'Service Introduction' },
  { id: 'proposal', label: 'Proposal Email' },
  { id: 'follow_up', label: 'Follow-up Email' },
  { id: 'meeting_scheduling', label: 'Meeting Scheduling' },
  { id: 'requirement_collection', label: 'Requirement Collection' },
  { id: 're_engagement', label: 'Re-engagement' },
  { id: 'thank_you', label: 'Thank-You Recap' },
] as const;

function isSafeWhatsAppHref(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'wa.me' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function AiLeadCopilotTab({
  lead,
  canUpdateLead,
  onOpenEmailComposer,
  onSaveCallSummaryNote,
  onApplySuggestedTags,
}: {
  lead: LeadDetail;
  canUpdateLead: boolean;
  onOpenEmailComposer: (subject: string, body: string) => void;
  onSaveCallSummaryNote: (noteText: string) => Promise<void>;
  onApplySuggestedTags?: (tags: string[]) => Promise<void>;
}) {
  const [intelligence, setIntelligence] = useState<AiLeadIntelligenceResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [intelError, setIntelError] = useState('');

  // Communication Studio state
  const [commTab, setCommTab] = useState<'whatsapp' | 'email' | 'call_script' | 'call_summary'>(
    'whatsapp'
  );
  const [waStyle, setWaStyle] = useState<(typeof WHATSAPP_STYLES)[number]>('Professional');
  const [emailScenario, setEmailScenario] = useState<string>('follow_up');
  const [customInstruction, setCustomInstruction] = useState('');
  const [callNotesInput, setCallNotesInput] = useState('');
  const [generatingComm, setGeneratingComm] = useState(false);
  const [commResult, setCommResult] = useState<any>(null);
  const [editableText, setEditableText] = useState('');
  const [editableSubject, setEditableSubject] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [applyingTags, setApplyingTags] = useState(false);

  useEffect(() => {
    setIntelligence(null);
    setIntelError('');
    setCommResult(null);
    setEditableText('');
    setEditableSubject('');
    setCallNotesInput('');
  }, [lead.id]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setIntelError('');
    try {
      const res = await analyzeLeadWithAi(lead.id);
      setIntelligence(res);
    } catch (err: any) {
      const msg = err?.message || 'Unable to run AI Lead Intelligence.';
      setIntelError(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateComm = async () => {
    if (commTab === 'call_summary' && callNotesInput.trim().length < 10) {
      toast.error('Please enter at least 10 characters of call notes to summarize.');
      return;
    }
    setGeneratingComm(true);
    try {
      const res = await generateLeadCommunicationApi(lead.id, {
        channel: commTab,
        style: waStyle,
        scenario: emailScenario,
        customInstruction: customInstruction.trim(),
        callNotes: callNotesInput.trim(),
      });
      setCommResult(res);
      if (commTab === 'whatsapp') {
        setEditableText(res.message || '');
      } else if (commTab === 'email') {
        setEditableSubject(res.subject || '');
        setEditableText(res.body || '');
      }
      toast.success('AI draft generated. Review before using.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not generate AI draft.');
    } finally {
      setGeneratingComm(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success('Copied to clipboard.');
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      toast.error('Copy failed.');
    }
  };

  const handleSaveNote = async () => {
    if (!commResult?.noteDraft) return;
    setSavingNote(true);
    try {
      await onSaveCallSummaryNote(commResult.noteDraft);
      toast.success('Call summary saved to lead notes.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleApplyTags = async () => {
    if (!onApplySuggestedTags || !intelligence?.enrichmentSuggestions?.suggestedTags?.length) return;
    setApplyingTags(true);
    try {
      await onApplySuggestedTags(intelligence.enrichmentSuggestions.suggestedTags);
    } finally {
      setApplyingTags(false);
    }
  };

  const safeWaHref = (() => {
    if (commTab !== 'whatsapp' || !editableText.trim()) return null;
    const baseHref = isSafeWhatsAppHref(commResult?.whatsappUrl);
    if (!baseHref) return null;
    const parsed = new URL(baseHref);
    parsed.searchParams.set('text', editableText.slice(0, 1500));
    return parsed.toString();
  })();

  return (
    <div className="space-y-5">
      {/* 1. AI Lead Intelligence, Summary, Qualification & Duplicate Check */}
      <InfoSection
        title="AI Lead Intelligence & Qualification"
        action={
          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#635BDB] hover:bg-[#5249C9] text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            {analyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Brain className="h-3.5 w-3.5" />
            )}
            <span>{analyzing ? 'Analyzing...' : intelligence ? 'Refresh Analysis' : 'Run AI Analysis'}</span>
          </button>
        }
      >
        {!intelligence && !analyzing && (
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
            <p>
              Generate an instant executive brief for{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {lead.company_name}
              </span>{' '}
              grounded strictly in verified CRM facts — including buying intent, missing
              qualification fields, tailored discovery questions, enrichment suggestions, and a
              non-destructive duplicate scan.
            </p>
            {intelError && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                {intelError}
              </div>
            )}
          </div>
        )}

        {analyzing && (
          <div className="py-6 flex items-center justify-center gap-2.5 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#635BDB]" />
            <span>Analyzing CRM interactions, engagement metrics, and duplicate signals...</span>
          </div>
        )}

        {intelligence && !analyzing && (
          <div className="space-y-4">
            {/* Summary */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#635BDB] dark:text-[#A5B4FC]">
                  Executive Lead Brief
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {intelligence.mode === 'live_ai' ? `${intelligence.provider} · ${intelligence.model}` : 'CRM Rules Engine'}
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 leading-relaxed">
                {intelligence.summary}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {intelligence.interactionSummary}
              </p>
            </div>

            {/* Qualification Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
                <p className="text-[11px] text-slate-500">Buying Intent</p>
                <div className="mt-1">
                  <StatusLabel
                    status={
                      intelligence.qualification.buyingIntent === 'High'
                        ? 'Hot'
                        : intelligence.qualification.buyingIntent === 'Medium'
                          ? 'Warm'
                          : 'Cold'
                    }
                  />
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
                <p className="text-[11px] text-slate-500">Fit Relevance</p>
                <p className="text-base font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {intelligence.qualification.relevanceScore} / 100
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
                <p className="text-[11px] text-slate-500">Suggested Priority</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                  {intelligence.enrichmentSuggestions.suggestedPriority}
                </p>
              </div>
            </div>

            {/* Recommended Next Action */}
            <div className="p-3 rounded-lg bg-[#635BDB]/8 dark:bg-[#635BDB]/15 border border-[#635BDB]/25 text-xs">
              <p className="font-semibold text-[#4F46E5] dark:text-[#C7D2FE]">Recommended Next Action</p>
              <p className="text-slate-800 dark:text-slate-200 mt-0.5">
                {intelligence.qualification.recommendedNextAction}
              </p>
            </div>

            {/* Missing Info & Discovery Questions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <span>Missing Qualification Info</span>
                </p>
                {intelligence.qualification.missingInformation.length > 0 ? (
                  <ul className="space-y-1 text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {intelligence.qualification.missingInformation.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-emerald-600 dark:text-emerald-400">
                    Core qualification fields are populated.
                  </p>
                )}
              </div>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-[#635BDB]" />
                  <span>Discovery Questions</span>
                </p>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400 list-disc pl-4">
                  {intelligence.qualification.discoveryQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* AI Enrichment Suggestions (Clearly Marked vs Verified Facts) */}
            <div className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#635BDB]" />
                  <span>AI Enrichment Suggestions (Unverified — Review First)</span>
                </span>
                {canUpdateLead &&
                  onApplySuggestedTags &&
                  intelligence.enrichmentSuggestions.suggestedTags.length > 0 && (
                    <button
                      type="button"
                      disabled={applyingTags}
                      onClick={handleApplyTags}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#635BDB] dark:text-[#A5B4FC] hover:underline disabled:opacity-50"
                    >
                      <Tag className="h-3 w-3" />
                      <span>{applyingTags ? 'Applying...' : 'Add Suggested Tags'}</span>
                    </button>
                  )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-slate-400">Category: </span>
                  <span className="font-medium">{intelligence.enrichmentSuggestions.suggestedCategory}</span>
                </div>
                <div>
                  <span className="text-slate-400">Business Type: </span>
                  <span className="font-medium">{intelligence.enrichmentSuggestions.businessType}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">Suggested Services: </span>
                  <span className="font-medium">
                    {intelligence.enrichmentSuggestions.suggestedServices.join(', ') || '—'}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">Suggested Tags: </span>
                  <span className="font-medium">
                    {intelligence.enrichmentSuggestions.suggestedTags.join(', ') || '—'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">{intelligence.enrichmentDisclaimer}</p>
            </div>

            {/* Potential Duplicate Alerts (Non-Destructive) */}
            {intelligence.potentialDuplicates.length > 0 && (
              <div className="p-3.5 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25 space-y-2 text-xs">
                <p className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <span>
                    Potential Duplicate Lead(s) Detected ({intelligence.potentialDuplicates.length}) — Manual Review Only
                  </span>
                </p>
                <div className="divide-y divide-amber-200/70 dark:divide-amber-800/60">
                  {intelligence.potentialDuplicates.map((dup) => (
                    <div key={dup.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {dup.full_name} · {dup.company_name}{' '}
                          <span className="font-mono text-[11px] text-slate-500">({dup.lead_code})</span>
                        </p>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          {dup.reasons.join(' · ')}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/50 text-amber-950 dark:text-amber-200">
                        {dup.similarityScore}% match
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </InfoSection>

      {/* 2. AI Communication & Calling Studio */}
      <InfoSection title="AI Communication & Calling Studio">
        <div className="space-y-4">
          {/* Channel Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
              { id: 'email', label: 'Sales Email', icon: Mail },
              { id: 'call_script', label: 'Call Script', icon: PhoneCall },
              { id: 'call_summary', label: 'Call Notes', icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              const active = commTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCommTab(item.id as any);
                    setCommResult(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#635BDB] text-white border-[#635BDB]'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#635BDB]/60'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Controls per Channel */}
          <div className="space-y-3">
            {commTab === 'whatsapp' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Message Style
                  </label>
                  <select
                    value={waStyle}
                    onChange={(e) => setWaStyle(e.target.value as any)}
                    className={`${CRM_SELECT} w-full`}
                  >
                    {WHATSAPP_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Optional Focus / Offer Hint
                  </label>
                  <input
                    type="text"
                    value={customInstruction}
                    onChange={(e) => setCustomInstruction(e.target.value)}
                    placeholder="e.g., Mention free 15-min website audit"
                    className={CRM_INPUT}
                  />
                </div>
              </div>
            )}

            {commTab === 'email' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Email Scenario
                  </label>
                  <select
                    value={emailScenario}
                    onChange={(e) => setEmailScenario(e.target.value)}
                    className={`${CRM_SELECT} w-full`}
                  >
                    {EMAIL_SCENARIOS.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Optional Context / CTA
                  </label>
                  <input
                    type="text"
                    value={customInstruction}
                    onChange={(e) => setCustomInstruction(e.target.value)}
                    placeholder="e.g., Propose Friday 11 AM demo call"
                    className={CRM_INPUT}
                  />
                </div>
              </div>
            )}

            {commTab === 'call_script' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Call Goal (Optional)
                </label>
                <input
                  type="text"
                  value={customInstruction}
                  onChange={(e) => setCustomInstruction(e.target.value)}
                  placeholder="e.g., Qualify budget and book technical demo"
                  className={CRM_INPUT}
                />
              </div>
            )}

            {commTab === 'call_summary' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Paste or Type Manual Call Notes (Text-based summary — audio recording not required)
                </label>
                <textarea
                  rows={4}
                  value={callNotesInput}
                  onChange={(e) => setCallNotesInput(e.target.value)}
                  placeholder="Example: Spoke with owner for 8 mins. Interested in website + CRM setup. Budget around 2.5 lakh INR. Wants proposal by Thursday; concerned about 3-week timeline."
                  className={CRM_TEXTAREA}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                Drafts require your review before sending or saving.
              </span>
              <button
                type="button"
                disabled={generatingComm}
                onClick={handleGenerateComm}
                className={CRM_BTN_PRIMARY}
              >
                {generatingComm ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>
                  {generatingComm
                    ? 'Generating...'
                    : commTab === 'call_summary'
                      ? 'Summarize Call Notes'
                      : 'Generate AI Draft'}
                </span>
              </button>
            </div>
          </div>

          {/* Generated Result Display */}
          {commResult && commTab === 'whatsapp' && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Editable WhatsApp Message
                </label>
                <textarea
                  rows={4}
                  value={editableText}
                  onChange={(e) => setEditableText(e.target.value)}
                  className={CRM_TEXTAREA}
                />
              </div>
              {commResult.bestTimeHint && (
                <p className="text-[11px] text-slate-500">Suggested timing: {commResult.bestTimeHint}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('wa', editableText)}
                  className={CRM_BTN_SECONDARY}
                >
                  {copiedKey === 'wa' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy Message</span>
                </button>
                {safeWaHref ? (
                  <a
                    href={safeWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open in WhatsApp</span>
                  </a>
                ) : (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400">
                    Add a valid phone number on this lead to enable direct WhatsApp launch.
                  </span>
                )}
              </div>
            </div>
          )}

          {commResult && commTab === 'email' && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={editableSubject}
                  onChange={(e) => setEditableSubject(e.target.value)}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Email Body
                </label>
                <textarea
                  rows={7}
                  value={editableText}
                  onChange={(e) => setEditableText(e.target.value)}
                  className={CRM_TEXTAREA}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('email', `Subject: ${editableSubject}\n\n${editableText}`)}
                  className={CRM_BTN_SECONDARY}
                >
                  {copiedKey === 'email' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenEmailComposer(editableSubject, editableText)}
                  className={CRM_BTN_PRIMARY}
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Open in Email Composer</span>
                </button>
              </div>
            </div>
          )}

          {commResult && commTab === 'call_script' && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <p className="font-semibold text-slate-800 dark:text-slate-100">Opening Line</p>
                <p className="text-slate-700 dark:text-slate-300 mt-1">{commResult.openingLine}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">
                  Discovery Questions
                </p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                  {(commResult.discoveryQuestions || []).map((q: string, idx: number) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-[#635BDB]/8 dark:bg-[#635BDB]/15 border border-[#635BDB]/20">
                <p className="font-semibold text-[#4F46E5] dark:text-[#C7D2FE]">Value Pitch</p>
                <p className="text-slate-800 dark:text-slate-200 mt-1">{commResult.valuePitch}</p>
              </div>
              {Array.isArray(commResult.objectionHandlers) && commResult.objectionHandlers.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Objection Handling
                  </p>
                  {commResult.objectionHandlers.map((oh: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <p className="font-medium text-rose-700 dark:text-rose-400">
                        “{oh.objection}”
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 mt-0.5">{oh.response}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <p className="font-semibold text-slate-800 dark:text-slate-100">Closing Statement</p>
                <p className="text-slate-700 dark:text-slate-300 mt-1">{commResult.closingStatement}</p>
              </div>
            </div>
          )}

          {commResult && commTab === 'call_summary' && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Structured Call Recap
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  Interest: {commResult.interestLevel || 'Medium'}
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">{commResult.summary}</p>
              {Array.isArray(commResult.customerObjections) && commResult.customerObjections.length > 0 && (
                <div>
                  <p className="font-semibold text-amber-700 dark:text-amber-300">Objections Noted</p>
                  <ul className="list-disc pl-4 mt-0.5 text-slate-600 dark:text-slate-300">
                    {commResult.customerObjections.map((o: string, i: number) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </div>
              )}
              {Array.isArray(commResult.nextSteps) && commResult.nextSteps.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Next Steps</p>
                  <ul className="list-disc pl-4 mt-0.5 text-slate-600 dark:text-slate-300">
                    {commResult.nextSteps.map((n: string, i: number) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canUpdateLead && (
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={handleSaveNote}
                    className={CRM_BTN_PRIMARY}
                  >
                    {savingNote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    <span>Save Summary to Lead Notes</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy('call_sum', commResult.noteDraft || commResult.summary || '')}
                  className={CRM_BTN_SECONDARY}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Note</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </InfoSection>
    </div>
  );
}
