import { API_BASE, apiFetch, getAccessToken } from '../api/client';
import type { AiSourceCard } from '../components/ai-assistant/AiSourceCards';

export interface AiActiveContextEntity {
  type: 'lead' | 'deal';
  id: string;
  label: string;
}

type ContextListener = (ctx: AiActiveContextEntity | null) => void;
let currentAiContextEntity: AiActiveContextEntity | null = null;
const contextListeners = new Set<ContextListener>();

export function setActiveCrmAiContext(ctx: AiActiveContextEntity | null) {
  currentAiContextEntity = ctx;
  contextListeners.forEach((fn) => fn(ctx));
}

export function subscribeActiveCrmAiContext(listener: ContextListener) {
  contextListeners.add(listener);
  listener(currentAiContextEntity);
  return () => {
    contextListeners.delete(listener);
  };
}

export interface AiPendingAction {
  actionId: string;
  actionType: '' | 'update_lead_status' | 'create_follow_up' | 'add_lead_note' | 'update_deal_stage';
  summary: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  payload: Record<string, any>;
  status: 'none' | 'pending' | 'confirmed' | 'cancelled' | 'executed' | 'failed';
}

export interface AiMessageItem {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  language?: string;
  toolsUsed?: string[];
  sources?: AiSourceCard[];
  pendingAction?: AiPendingAction;
  feedback?: { rating: 'up' | 'down' | ''; comment?: string };
  provider?: string;
  model?: string;
  latencyMs?: number;
  created_at?: string;
}

export interface AiConversationItem {
  id: string;
  title: string;
  contextPage: string;
  messageCount: number;
  lastMessageAt: string;
}

export interface AiModuleToggles {
  assistant: boolean;
  leadIntelligence: boolean;
  communications: boolean;
  naturalSearch: boolean;
  analyticsInsights: boolean;
  dailyBrief: boolean;
  automations: boolean;
}

export interface AiHealthStatus {
  enabled: boolean;
  provider: 'gemini' | 'openai';
  activeModel: string;
  activeEmbeddingModel: string;
  vectorProvider: 'mongodb' | 'mongodb_atlas';
  vectorIndexName: string;
  providersConfigured: { gemini: boolean; openai: boolean };
  ready: boolean;
  allowWriteActions: boolean;
  dailyRequestLimit?: number;
  modules?: AiModuleToggles;
  knowledgeDocuments: number;
  knowledgeChunks: number;
}

export interface AiAdminConfig {
  enabled: boolean;
  provider: 'gemini' | 'openai';
  model: string;
  openaiModel: string;
  embeddingModel: string;
  openaiEmbeddingModel: string;
  vectorProvider: 'mongodb' | 'mongodb_atlas';
  maxResults: number;
  maxHistoryMessages: number;
  allowWriteActions: boolean;
  dailyRequestLimit: number;
  modules: AiModuleToggles;
}

export interface AiKnowledgeDoc {
  id: string;
  sourceType: string;
  sourceCollection: string;
  sourceId: string;
  title: string;
  visibility: string;
  allowedRoles: string[];
  tags: string[];
  chunkCount: number;
  status: string;
  lastIndexedAt?: string;
}

export interface AiLeadIntelligenceResult {
  leadId: string;
  mode: 'live_ai' | 'deterministic';
  provider: string;
  model: string;
  generatedAt: string;
  verifiedFacts: Record<string, any>;
  engagementMetrics: Record<string, any>;
  summary: string;
  businessOverview: string;
  interactionSummary: string;
  qualification: {
    buyingIntent: 'High' | 'Medium' | 'Low';
    relevanceScore: number;
    fitAssessment: string;
    missingInformation: string[];
    discoveryQuestions: string[];
    recommendedNextAction: string;
  };
  enrichmentSuggestions: {
    suggestedCategory: string;
    suggestedServices: string[];
    suggestedTags: string[];
    suggestedPriority: 'High' | 'Medium' | 'Low';
    businessType: string;
  };
  enrichmentDisclaimer: string;
  potentialDuplicates: Array<{
    id: string;
    lead_code: string;
    full_name: string;
    company_name: string;
    email: string;
    phone: string;
    city: string;
    lead_status: string;
    similarityScore: number;
    reasons: string[];
  }>;
}

export interface AiLeadRecommendationItem {
  id: string;
  lead_code: string;
  full_name: string;
  company_name: string;
  lead_status: string;
  score_tier: string;
  lead_score: number;
  conversion_probability: number | null;
  estimated_budget: number;
  phone: string;
  email: string;
  next_follow_up_date: string;
  owner_name: string;
  daysUntouched: number;
  followUpOverdue: boolean;
  isGoingCold: boolean;
  urgencyScore: number;
  urgencyLevel: 'Critical' | 'High' | 'Normal';
  suggestedChannel: string;
  reasons: string[];
}

export interface AiNaturalSearchResult {
  query: string;
  mode: 'live_ai' | 'deterministic';
  provider: string;
  model: string;
  interpretation: string;
  parsedFilters: Record<string, any>;
  filterChips: Array<{ key: string; label: string }>;
  totalMatches: number;
  items: Array<{
    id: string;
    lead_code: string;
    first_name: string;
    last_name: string;
    company_name: string;
    email: string;
    phone: string;
    website: string;
    industry: string;
    city: string;
    lead_source: string;
    lead_status: string;
    priority: string;
    lead_score: number;
    score_tier: string;
    conversion_probability: number | null;
    estimated_budget: number;
    currency: string;
    next_follow_up_date: string;
    owner_name: string;
    tags: string[];
    created_at: string;
  }>;
}

export interface AiAnalyticsInsightsResult {
  mode: 'live_ai' | 'deterministic';
  provider: string;
  model: string;
  generatedAt: string;
  verifiedMetrics: Record<string, any>;
  executiveSummary: string;
  keyHighlights: string[];
  bottlenecksAndRisks: string[];
  coachingRecommendations: string[];
  priorityActions: string[];
}

export interface AiDailyBriefResult {
  mode: 'sales_scope' | 'hr_scope';
  greeting: string;
  summary: string;
  stats: {
    dueTodayActivities: number;
    overdueActivities: number;
    overdueLeadFollowUps: number;
    goingColdLeads: number;
    closingSoonDeals: number;
  };
  todaysActivities: Array<{
    id: string;
    title: string;
    activity_type: string;
    priority: string;
    due_date: string;
    status: string;
  }>;
  overdueActivities: Array<{
    id: string;
    title: string;
    activity_type: string;
    priority: string;
    due_date: string;
    status: string;
  }>;
  priorityContacts: AiLeadRecommendationItem[];
  goingColdLeads: AiLeadRecommendationItem[];
  closingSoonDeals: Array<{
    id: string;
    deal_code: string;
    deal_title: string;
    deal_value: number;
    pipeline_stage: string;
    health_status: string;
    expected_closing_date: string;
  }>;
  suggestedTaskDrafts: Array<{
    leadId: string;
    leadName: string;
    companyName: string;
    activity_type: string;
    title: string;
    priority: string;
    due_date: string;
    reason: string;
  }>;
  generatedAt: string;
}

export interface AiAutomationRuleItem {
  id: string;
  name: string;
  description: string;
  trigger:
    | 'lead_created'
    | 'lead_assigned'
    | 'lead_status_changed'
    | 'followup_overdue'
    | 'deal_stage_changed';
  action:
    | 'generate_lead_summary'
    | 'suggest_priority'
    | 'draft_followup_message'
    | 'notify_assigned_rep'
    | 'create_followup_task_draft';
  conditions: {
    lead_status?: string;
    score_tier?: string;
    min_budget?: number;
    industry?: string;
    deal_stage?: string;
  };
  enabled: boolean;
  runCount: number;
  lastRunAt?: string | null;
}

export interface AiAutomationLogItem {
  id: string;
  ruleId: string;
  ruleName: string;
  trigger: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  mode: string;
  status: 'success' | 'skipped' | 'error';
  summary: string;
  errorMessage?: string;
  latencyMs: number;
  created_at: string;
}

export async function fetchAiHealth(): Promise<AiHealthStatus> {
  return apiFetch<AiHealthStatus>('/ai/health');
}

export async function fetchAiSuggestions(page: string): Promise<string[]> {
  const res = await apiFetch<{ suggestions: string[] }>(
    `/ai/suggestions?page=${encodeURIComponent(page)}`
  );
  return res.suggestions || [];
}

export async function fetchAiConversations(): Promise<AiConversationItem[]> {
  const res = await apiFetch<{ conversations: AiConversationItem[] }>('/ai/conversations');
  return res.conversations || [];
}

export async function fetchAiConversationMessages(
  id: string
): Promise<{ conversation: AiConversationItem; messages: AiMessageItem[] }> {
  return apiFetch(`/ai/conversations/${encodeURIComponent(id)}/messages`);
}

export async function deleteAiConversation(id: string): Promise<void> {
  await apiFetch(`/ai/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function submitAiMessageFeedback(
  messageId: string,
  rating: 'up' | 'down',
  comment = ''
): Promise<void> {
  await apiFetch('/ai/feedback', {
    method: 'POST',
    body: JSON.stringify({ messageId, rating, comment }),
  });
}

export async function confirmAiPendingAction(
  messageId: string,
  actionId: string,
  decision: 'confirm' | 'cancel'
): Promise<{ status: string; message: string }> {
  return apiFetch('/ai/actions/confirm', {
    method: 'POST',
    body: JSON.stringify({ messageId, actionId, decision }),
  });
}

export async function streamAiChat({
  message,
  conversationId,
  contextPage,
  contextEntity,
  signal,
  onStatus,
  onToken,
  onDone,
  onError,
}: {
  message: string;
  conversationId: string | null;
  contextPage: string;
  contextEntity?: { type: 'lead' | 'deal'; id: string } | null;
  signal?: AbortSignal;
  onStatus?: (text: string) => void;
  onToken?: (delta: string) => void;
  onDone?: (payload: {
    conversationId: string;
    conversationTitle: string;
    message: AiMessageItem;
    sources: AiSourceCard[];
    pendingAction: AiPendingAction | null;
    toolsUsed: string[];
    latencyMs: number;
  }) => void;
  onError?: (errorMessage: string) => void;
}): Promise<void> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'VantageCRM',
    Accept: 'text/event-stream',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/ai/chat/stream`, {
    method: 'POST',
    headers,
    credentials: 'include',
    signal,
    body: JSON.stringify({
      message,
      conversationId: conversationId || null,
      contextPage,
      contextEntity: contextEntity || null,
    }),
  });

  if (!res.ok || !res.body) {
    let errMsg = `AI request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore
    }
    onError?.(errMsg);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchFrame = (rawFrame: string) => {
    const lines = rawFrame.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) return;
    let parsed: any = null;
    try {
      parsed = JSON.parse(dataLines.join('\n'));
    } catch {
      return;
    }
    if (eventName === 'status') onStatus?.(parsed?.text || '');
    else if (eventName === 'token') onToken?.(parsed?.delta || '');
    else if (eventName === 'done') onDone?.(parsed);
    else if (eventName === 'error') onError?.(parsed?.error || 'AI streaming error.');
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';
    for (const frame of frames) {
      if (frame.trim()) dispatchFrame(frame);
    }
  }
  if (buffer.trim()) dispatchFrame(buffer);
}

// Lead Intelligence, Communications, Natural Search, Analytics & Daily Brief
export async function analyzeLeadWithAi(leadId: string): Promise<AiLeadIntelligenceResult> {
  return apiFetch<AiLeadIntelligenceResult>(`/ai/leads/${encodeURIComponent(leadId)}/intelligence`, {
    method: 'POST',
  });
}

export async function fetchLeadRecommendations(limit = 8): Promise<{
  totalOpenLeads: number;
  overdueCount: number;
  goingColdCount: number;
  recommendedContacts: AiLeadRecommendationItem[];
  goingColdLeads: AiLeadRecommendationItem[];
  generatedAt: string;
}> {
  return apiFetch(`/ai/leads/recommendations?limit=${encodeURIComponent(String(limit))}`);
}

export async function generateLeadCommunicationApi(
  leadId: string,
  payload: {
    channel: 'whatsapp' | 'email' | 'call_script' | 'call_summary';
    style?: string;
    scenario?: string;
    customInstruction?: string;
    callNotes?: string;
  }
): Promise<any> {
  return apiFetch(`/ai/leads/${encodeURIComponent(leadId)}/communicate`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function runNaturalLeadSearch(
  query: string,
  limit = 25
): Promise<AiNaturalSearchResult> {
  return apiFetch<AiNaturalSearchResult>('/ai/search/leads', {
    method: 'POST',
    body: JSON.stringify({ query, limit }),
  });
}

export async function generateAnalyticsInsightsApi(
  range: 'all' | '30d' | '90d' | '1y' = 'all'
): Promise<AiAnalyticsInsightsResult> {
  return apiFetch<AiAnalyticsInsightsResult>('/ai/analytics/insights', {
    method: 'POST',
    body: JSON.stringify({ range }),
  });
}

export async function fetchWorkspaceDailyBrief(): Promise<AiDailyBriefResult> {
  return apiFetch<AiDailyBriefResult>('/ai/workspace/daily-brief');
}

// Automations (Admin)
export async function fetchAiAutomations(): Promise<{ rules: AiAutomationRuleItem[] }> {
  return apiFetch('/ai/automations');
}

export async function createAiAutomationApi(
  payload: Omit<AiAutomationRuleItem, 'id' | 'runCount' | 'lastRunAt'>
): Promise<{ rule: AiAutomationRuleItem }> {
  return apiFetch('/ai/automations', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAiAutomationApi(
  id: string,
  patch: Partial<AiAutomationRuleItem>
): Promise<{ rule: AiAutomationRuleItem }> {
  return apiFetch(`/ai/automations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function deleteAiAutomationApi(id: string): Promise<void> {
  await apiFetch(`/ai/automations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function runAiAutomationApi(
  id: string,
  targetId?: string | null
): Promise<{ status: string; summary: string }> {
  return apiFetch(`/ai/automations/${encodeURIComponent(id)}/run`, {
    method: 'POST',
    body: JSON.stringify({ targetId: targetId || null }),
  });
}

export async function fetchAiAutomationLogs(): Promise<{ logs: AiAutomationLogItem[] }> {
  return apiFetch('/ai/automations/logs');
}

// Admin Config & Knowledge
export async function fetchAdminAiConfig(): Promise<{
  config: AiAdminConfig;
  status: AiHealthStatus;
}> {
  return apiFetch('/ai/admin/config');
}

export async function updateAdminAiConfig(
  patch: Partial<AiAdminConfig>
): Promise<{ config: AiAdminConfig; status: AiHealthStatus }> {
  return apiFetch('/ai/admin/config', { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function fetchAdminKnowledgeSources(): Promise<{
  documents: AiKnowledgeDoc[];
  summary: { totalDocuments: number; totalChunks: number; embeddedChunks: number };
}> {
  return apiFetch('/ai/knowledge/sources');
}

export async function createAdminKnowledgeSource(payload: {
  title: string;
  sourceType: 'crm_doc' | 'faq' | 'sop';
  content: string;
  visibility: 'public_crm' | 'role_scoped';
  allowedRoles: string[];
  tags?: string[];
}): Promise<{ document: AiKnowledgeDoc; chunkCount: number; embedded: boolean }> {
  return apiFetch('/ai/knowledge/sources', { method: 'POST', body: JSON.stringify(payload) });
}

export async function deleteAdminKnowledgeSource(id: string): Promise<void> {
  await apiFetch(`/ai/knowledge/sources/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function reindexAdminKnowledge(
  forceReembed = false
): Promise<{ stats: Record<string, any> }> {
  return apiFetch('/ai/knowledge/reindex', {
    method: 'POST',
    body: JSON.stringify({ forceReembed }),
  });
}

export async function fetchAdminAiMetrics(): Promise<any> {
  return apiFetch('/ai/admin/metrics');
}
