import { Router } from 'express';
import {
  assessDealRisk,
  assessDealsRiskBatchController,
  createDeal,
  deleteDeal,
  exportDealsCsv,
  getDealDetail,
  listDeals,
  updateDeal,
  updateDealStage,
} from '../controllers/deal.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  dealAiRiskBatchSchema,
  dealCreateSchema,
  dealStageSchema,
  dealUpdateSchema,
} from '../validators/deal.validator.js';

export const dealRouter = Router();
dealRouter.use(requireAuth);

dealRouter.get('/', requirePermission('deals:read'), listDeals);
dealRouter.get('/export', requirePermission('deals:export'), exportDealsCsv);
dealRouter.post('/', requirePermission('deals:create'), validateRequest(dealCreateSchema), createDeal);
dealRouter.post(
  '/ai-risk-batch',
  aiRateLimiter,
  requirePermission('deals:read'),
  validateRequest(dealAiRiskBatchSchema),
  assessDealsRiskBatchController
);
dealRouter.get('/:id', requirePermission('deals:read'), getDealDetail);
dealRouter.post('/:id/ai-risk', aiRateLimiter, requirePermission('deals:read'), assessDealRisk);
dealRouter.patch('/:id/stage', requirePermission('deals:stage'), validateRequest(dealStageSchema), updateDealStage);
dealRouter.patch('/:id', requirePermission('deals:update'), validateRequest(dealUpdateSchema), updateDeal);
dealRouter.delete('/:id', requirePermission('deals:delete'), deleteDeal);
