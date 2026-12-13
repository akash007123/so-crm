import { API_BASE, apiFetch, getAccessToken } from '../api/client';
import type { AiSourceCard } from '../components/ai-assistant/AiSourceCards';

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

export async function fetchAiHealth(): Promise<AiHealthStatus> {
  return apiFetch<AiHealthStatus>('/ai/health');
}

export async function fetchAiSuggestions(page: string): Promise<string[]> {
  const res = await apiFetch<{ suggestions: string[] }>(`/ai/suggestions?page=${encodeURIComponent(page)}`);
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
  signal,
  onStatus,
  onToken,
  onDone,
  onError,
}: {
  message: string;
  conversationId: string | null;
  contextPage: string;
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
    body: JSON.stringify({ message, conversationId: conversationId || null, contextPage }),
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

export async function fetchAdminAiConfig(): Promise<{ config: AiAdminConfig; status: AiHealthStatus }> {
  return apiFetch('/ai/admin/config');
}

export async function updateAdminAiConfig(patch: Partial<AiAdminConfig>): Promise<{ config: AiAdminConfig; status: AiHealthStatus }> {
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

export async function reindexAdminKnowledge(forceReembed = false): Promise<{ stats: Record<string, any> }> {
  return apiFetch('/ai/knowledge/reindex', { method: 'POST', body: JSON.stringify({ forceReembed }) });
}

export async function fetchAdminAiMetrics(): Promise<any> {
  return apiFetch('/ai/admin/metrics');
}
