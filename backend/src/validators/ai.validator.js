import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2000, 'Message must be 2000 characters or fewer.'),
  conversationId: z.string().trim().regex(objectIdRegex, 'Invalid conversationId.').optional().nullable(),
  contextPage: z.string().trim().max(60).optional().default('dashboard'),
});

export const aiCreateConversationSchema = z.object({
  title: z.string().trim().max(140).optional().default('New CRM Conversation'),
  contextPage: z.string().trim().max(60).optional().default('dashboard'),
});

export const aiFeedbackSchema = z.object({
  messageId: z.string().trim().regex(objectIdRegex, 'Invalid messageId.'),
  rating: z.enum(['up', 'down']),
  comment: z.string().trim().max(500).optional().default(''),
});

export const aiConfirmActionSchema = z.object({
  messageId: z.string().trim().regex(objectIdRegex, 'Invalid messageId.'),
  actionId: z.string().trim().min(4).max(120),
  decision: z.enum(['confirm', 'cancel']),
});

export const aiKnowledgeCreateSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(240),
  sourceType: z.enum(['crm_doc', 'faq', 'sop']).default('sop'),
  content: z.string().trim().min(20, 'Content must be at least 20 characters.').max(50000),
  visibility: z.enum(['public_crm', 'role_scoped']).default('public_crm'),
  allowedRoles: z.array(z.enum(['Admin', 'Manager', 'Sales Executive', 'HR'])).min(1).default(['Admin', 'Manager', 'Sales Executive', 'HR']),
  tags: z.array(z.string().trim().max(40)).max(12).optional().default([]),
});

export const aiAdminConfigSchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.enum(['gemini', 'openai']).optional(),
  model: z.string().trim().min(2).max(80).optional(),
  openaiModel: z.string().trim().min(2).max(80).optional(),
  embeddingModel: z.string().trim().min(2).max(80).optional(),
  openaiEmbeddingModel: z.string().trim().min(2).max(80).optional(),
  vectorProvider: z.enum(['mongodb', 'mongodb_atlas']).optional(),
  maxResults: z.number().int().min(3).max(25).optional(),
  maxHistoryMessages: z.number().int().min(2).max(20).optional(),
  allowWriteActions: z.boolean().optional(),
});
