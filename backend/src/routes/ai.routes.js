import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  aiAdminConfigSchema,
  aiChatSchema,
  aiConfirmActionSchema,
  aiCreateConversationSchema,
  aiFeedbackSchema,
  aiKnowledgeCreateSchema,
} from '../validators/ai.validator.js';
import {
  confirmAiAction,
  createConversation,
  createKnowledgeSource,
  deleteConversation,
  getAdminAiConfig,
  getAdminAiMetrics,
  getAiHealth,
  getAiSuggestions,
  getConversationMessages,
  listConversations,
  listKnowledgeSources,
  patchAdminAiConfig,
  postAiChat,
  postAiChatStream,
  removeKnowledgeSource,
  submitAiFeedback,
  triggerKnowledgeReindex,
} from '../controllers/ai.controller.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.post('/chat', aiRateLimiter, validateRequest(aiChatSchema), postAiChat);
aiRouter.post('/chat/stream', aiRateLimiter, validateRequest(aiChatSchema), postAiChatStream);
aiRouter.post('/actions/confirm', aiRateLimiter, validateRequest(aiConfirmActionSchema), confirmAiAction);

aiRouter.get('/conversations', listConversations);
aiRouter.post('/conversations', validateRequest(aiCreateConversationSchema), createConversation);
aiRouter.get('/conversations/:id', getConversationMessages);
aiRouter.get('/conversations/:id/messages', getConversationMessages);
aiRouter.delete('/conversations/:id', deleteConversation);

aiRouter.post('/feedback', validateRequest(aiFeedbackSchema), submitAiFeedback);
aiRouter.get('/suggestions', getAiSuggestions);
aiRouter.get('/health', getAiHealth);

aiRouter.get('/knowledge/sources', requirePermission('settings:manage'), listKnowledgeSources);
aiRouter.post('/knowledge/sources', requirePermission('settings:manage'), validateRequest(aiKnowledgeCreateSchema), createKnowledgeSource);
aiRouter.delete('/knowledge/sources/:id', requirePermission('settings:manage'), removeKnowledgeSource);
aiRouter.post('/knowledge/reindex', requirePermission('settings:manage'), triggerKnowledgeReindex);

aiRouter.get('/admin/config', requirePermission('settings:manage'), getAdminAiConfig);
aiRouter.patch('/admin/config', requirePermission('settings:manage'), validateRequest(aiAdminConfigSchema), patchAdminAiConfig);
aiRouter.get('/admin/metrics', requirePermission('settings:manage'), getAdminAiMetrics);
