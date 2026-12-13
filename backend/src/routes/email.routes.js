import { Router } from 'express';
import {
  createTemplate,
  deleteTemplate,
  listEmailLogs,
  listTemplates,
  sendOrLogEmail,
  updateTemplate,
} from '../controllers/email.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  emailTemplateSchema,
  emailTemplateUpdateSchema,
  sendEmailSchema,
} from '../validators/email.validator.js';

export const emailRouter = Router();
emailRouter.use(requireAuth);

emailRouter.get('/templates', requirePermission('leads:read'), listTemplates);
emailRouter.post('/templates', requirePermission('leads:read'), validateRequest(emailTemplateSchema), createTemplate);
emailRouter.patch('/templates/:id', requirePermission('leads:read'), validateRequest(emailTemplateUpdateSchema), updateTemplate);
emailRouter.delete('/templates/:id', requirePermission('leads:read'), deleteTemplate);

emailRouter.get('/logs', requirePermission('leads:read'), listEmailLogs);
emailRouter.post('/send', requirePermission('leads:update'), validateRequest(sendEmailSchema), sendOrLogEmail);
