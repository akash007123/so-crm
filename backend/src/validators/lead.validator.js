import { z } from 'zod';
import { DEAL_STAGES, LEAD_STATUSES, PRIORITIES } from '../constants/scoring.js';

export const leadCreateSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required.').max(80),
  last_name: z.string().trim().min(1, 'Last name is required.').max(80),
  company_name: z.string().trim().min(1, 'Company name is required.').max(140),
  email: z.string().trim().email('Valid email address is required.'),
  phone: z.string().trim().max(40).optional().default(''),
  alternate_phone: z.string().trim().max(40).optional().default(''),
  website: z.string().trim().max(200).optional().default(''),
  industry: z.string().trim().max(80).optional().default('Technology'),
  designation: z.string().trim().max(100).optional().default(''),
  country: z.string().trim().max(80).optional().default('United States'),
  state: z.string().trim().max(80).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  address: z.string().trim().max(240).optional().default(''),
  lead_source: z.string().trim().max(60).optional().default('Website'),
  lead_status: z.enum(LEAD_STATUSES).optional().default('New'),
  priority: z.enum(PRIORITIES).optional().default('Medium'),
  assigned_to: z.string().trim().optional().nullable(),
  estimated_budget: z.coerce.number().min(0).optional().default(0),
  interested_service: z.string().trim().max(140).optional().default(''),
  expected_closing_date: z.string().trim().max(30).optional().default(''),
  description: z.string().trim().max(2000).optional().default(''),
  next_follow_up_date: z.string().trim().max(30).optional().default(''),
  tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
  allowDuplicate: z.boolean().optional(),
});

export const leadUpdateSchema = leadCreateSchema
  .partial()
  .extend({
    reassign_reason: z.string().trim().max(300).optional(),
  });

export const leadNoteSchema = z.object({
  text: z.string().trim().min(1, 'Note text is required.').max(2000),
});

export const leadConvertSchema = z.object({
  deal_title: z.string().trim().min(2).max(160).optional(),
  deal_value: z.coerce.number().min(0).optional(),
  pipeline_stage: z.enum(DEAL_STAGES).optional().default('Qualification'),
  expected_closing_date: z.string().trim().max(30).optional(),
});

export const leadBulkDeleteSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, 'Select at least one lead.').max(200),
});

export const leadImportSchema = z.object({
  leads: z.array(z.record(z.any())).min(1, 'Provide between 1 and 200 leads.').max(200),
});

export const leadAiBatchPredictSchema = z.object({
  leadIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one lead to predict.')
    .max(10, 'Maximum 10 leads can be predicted in a single batch.'),
});
