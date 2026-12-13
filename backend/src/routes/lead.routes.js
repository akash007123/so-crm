import { Router } from 'express';
import {
  addLeadNote,
  bulkDeleteLeads,
  convertLeadToDeal,
  createLead,
  deleteLead,
  exportLeadsCsv,
  getLeadDetail,
  importLeads,
  listLeads,
  predictLeadConversion,
  predictLeadsConversionBatch,
  rescoreLead,
  updateLead,
} from '../controllers/lead.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  leadAiBatchPredictSchema,
  leadBulkDeleteSchema,
  leadConvertSchema,
  leadCreateSchema,
  leadImportSchema,
  leadNoteSchema,
  leadUpdateSchema,
} from '../validators/lead.validator.js';

export const leadRouter = Router();
leadRouter.use(requireAuth);

leadRouter.get('/', requirePermission('leads:read'), listLeads);
leadRouter.get('/export', requirePermission('leads:export'), exportLeadsCsv);
leadRouter.post('/import', requirePermission('leads:create'), validateRequest(leadImportSchema), importLeads);
leadRouter.post('/bulk-delete', requirePermission('leads:delete'), validateRequest(leadBulkDeleteSchema), bulkDeleteLeads);
leadRouter.post(
  '/ai-predict-batch',
  requirePermission('leads:update'),
  aiRateLimiter,
  validateRequest(leadAiBatchPredictSchema),
  predictLeadsConversionBatch
);
leadRouter.post('/', requirePermission('leads:create'), validateRequest(leadCreateSchema), createLead);
leadRouter.get('/:id', requirePermission('leads:read'), getLeadDetail);
leadRouter.patch('/:id', requirePermission('leads:update'), validateRequest(leadUpdateSchema), updateLead);
leadRouter.post('/:id/rescore', requirePermission('leads:update'), rescoreLead);
leadRouter.post('/:id/ai-predict', requirePermission('leads:update'), aiRateLimiter, predictLeadConversion);
leadRouter.post('/:id/notes', requirePermission('leads:update'), validateRequest(leadNoteSchema), addLeadNote);
leadRouter.post('/:id/convert', requirePermission('leads:convert'), validateRequest(leadConvertSchema), convertLeadToDeal);
leadRouter.delete('/:id', requirePermission('leads:delete'), deleteLead);
