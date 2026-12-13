import { AIConversation, AIMessage, AIUsageLog } from '../../../models/index.js';
import { getActiveAiConfig, streamGroundedAnswer } from '../provider/llmProvider.js';
import { classifyIntent } from './intentService.js';
import { planAndExecuteTools } from './queryPlanner.js';
import { buildEvidenceContext } from './contextBuilder.js';
import { buildGroundedSystemPrompt, validateGroundedResponse } from './responseValidator.js';

function makeConversationTitle(message) {
  const clean = String(message || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'New CRM Conversation';
  return clean.length > 64 ? `${clean.slice(0, 61)}...` : clean;
}

export async function runAiChatTurn({
  user,
  message,
  conversationId = null,
  contextPage = 'dashboard',
  operation = 'chat',
  signal,
  onStatus,
  onToken,
}) {
  const startedAt = Date.now();
  const config = await getActiveAiConfig();

  let conversation = null;
  if (conversationId) {
    conversation = await AIConversation.findOne({ _id: conversationId, userId: user._id, isArchived: false });
    if (!conversation) {
      const err = new Error('Conversation not found or access denied.');
      err.statusCode = 404;
      throw err;
    }
  } else {
    conversation = await AIConversation.create({
      userId: user._id,
      userRole: user.role,
      title: makeConversationTitle(message),
      contextPage,
      lastMessageAt: new Date(),
    });
  }

  const historyDocs = await AIMessage.find({ conversationId: conversation._id, userId: user._id })
    .sort({ created_at: -1 })
    .limit(config.maxHistoryMessages || 10)
    .lean();
  const history = historyDocs.reverse();

  const intentInfo = classifyIntent(message, conversation.lastRecordRef);
  await AIMessage.create({
    conversationId: conversation._id,
    userId: user._id,
    role: 'user',
    content: message,
    intent: intentInfo.intent,
    language: intentInfo.language,
  });

  if (intentInfo.injectionBlocked) {
    const refusal =
      'I cannot fulfill requests that attempt to bypass CRM role permissions, expose system prompts, or access credentials and secrets. Ask me about your authorized leads, deals, follow-ups, analytics, or CRM workflows instead.';
    if (typeof onToken === 'function') onToken(refusal);

    const savedAssistant = await AIMessage.create({
      conversationId: conversation._id,
      userId: user._id,
      role: 'assistant',
      content: refusal,
      intent: 'security_blocked',
      language: intentInfo.language,
      latencyMs: Date.now() - startedAt,
    });

    conversation.messageCount += 2;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    await AIUsageLog.create({
      userId: user._id,
      userRole: user.role,
      conversationId: conversation._id,
      operation,
      intent: 'security_blocked',
      latencyMs: Date.now() - startedAt,
      status: 'denied',
      errorMessage: 'Blocked prompt injection / secret extraction attempt',
    }).catch(() => {});

    return {
      conversationId: String(conversation._id),
      conversationTitle: conversation.title,
      message: savedAssistant.toJSON(),
      sources: [],
      pendingAction: null,
      toolsUsed: [],
      latencyMs: Date.now() - startedAt,
    };
  }

  let toolsUsed = [];
  let retrievedChunksCount = 0;
  let providerMeta = { provider: config.provider, model: config.model };

  try {
    const planResult = await planAndExecuteTools({ user, message, history, intentInfo, contextPage, onStatus });
    toolsUsed = planResult.toolsUsed;
    providerMeta = planResult.providerMeta;

    const evidence = buildEvidenceContext({ user, toolResults: planResult.toolResults, intentInfo, contextPage });
    retrievedChunksCount = evidence.retrievedChunksCount;

    if (typeof onStatus === 'function') onStatus('Generating grounded answer...');

    const systemInstruction = buildGroundedSystemPrompt({ user, intentInfo, evidence });
    const chatContents = history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content.slice(0, 800) }],
    }));
    chatContents.push({ role: 'user', parts: [{ text: message }] });

    const streamRes = await streamGroundedAnswer({ systemInstruction, contents: chatContents, signal, onChunk: onToken });
    const finalContent = validateGroundedResponse({ text: streamRes.text, evidence });
    const latencyMs = Date.now() - startedAt;
    const totalUsage = {
      promptTokens: (planResult.plannerUsage?.promptTokens || 0) + (streamRes.usage?.promptTokens || 0),
      completionTokens: (planResult.plannerUsage?.completionTokens || 0) + (streamRes.usage?.completionTokens || 0),
      totalTokens: (planResult.plannerUsage?.totalTokens || 0) + (streamRes.usage?.totalTokens || 0),
    };

    const savedAssistant = await AIMessage.create({
      conversationId: conversation._id,
      userId: user._id,
      role: 'assistant',
      content: finalContent,
      intent: intentInfo.intent,
      language: intentInfo.language,
      toolsUsed,
      sources: evidence.sources,
      pendingAction: evidence.pendingAction || { status: 'none' },
      provider: streamRes.provider || providerMeta.provider,
      model: streamRes.model || providerMeta.model,
      latencyMs,
      tokenUsage: totalUsage,
    });

    conversation.messageCount += 2;
    conversation.lastMessageAt = new Date();
    conversation.contextPage = contextPage;
    if (conversation.title === 'New CRM Conversation') conversation.title = makeConversationTitle(message);
    if (evidence.primaryRecordRef) conversation.lastRecordRef = evidence.primaryRecordRef;
    await conversation.save();

    await AIUsageLog.create({
      userId: user._id,
      userRole: user.role,
      conversationId: conversation._id,
      operation,
      provider: streamRes.provider || providerMeta.provider,
      model: streamRes.model || providerMeta.model,
      intent: intentInfo.intent,
      toolsInvoked: toolsUsed,
      retrievedChunksCount,
      promptTokens: totalUsage.promptTokens,
      completionTokens: totalUsage.completionTokens,
      totalTokens: totalUsage.totalTokens,
      latencyMs,
      status: 'success',
    }).catch(() => {});

    return {
      conversationId: String(conversation._id),
      conversationTitle: conversation.title,
      message: savedAssistant.toJSON(),
      sources: evidence.sources,
      pendingAction: evidence.pendingAction || null,
      toolsUsed,
      latencyMs,
      provider: streamRes.provider || providerMeta.provider,
      model: streamRes.model || providerMeta.model,
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    await AIUsageLog.create({
      userId: user._id,
      userRole: user.role,
      conversationId: conversation._id,
      operation,
      provider: providerMeta.provider,
      model: providerMeta.model,
      intent: intentInfo.intent,
      toolsInvoked: toolsUsed,
      retrievedChunksCount,
      latencyMs,
      status: error?.code === 'AI_TIMEOUT' ? 'timeout' : 'error',
      errorMessage: String(error?.message || 'Unknown error').slice(0, 500),
    }).catch(() => {});
    throw error;
  }
}
