import { Router } from 'express';
import {
  createDeal,
  deleteDeal,
  exportDealsCsv,
  getDealDetail,
  listDeals,
  updateDeal,
  updateDealStage,
} from '../controllers/deal.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  dealCreateSchema,
  dealStageSchema,
  dealUpdateSchema,
} from '../validators/deal.validator.js';

export const dealRouter = Router();
dealRouter.use(requireAuth);

dealRouter.get('/', requirePermission('deals:read'), listDeals);
dealRouter.get('/export', requirePermission('deals:export'), exportDealsCsv);
dealRouter.post('/', requirePermission('deals:create'), validateRequest(dealCreateSchema), createDeal);
dealRouter.get('/:id', requirePermission('deals:read'), getDealDetail);
dealRouter.patch('/:id/stage', requirePermission('deals:stage'), validateRequest(dealStageSchema), updateDealStage);
dealRouter.patch('/:id', requirePermission('deals:update'), validateRequest(dealUpdateSchema), updateDeal);
dealRouter.delete('/:id', requirePermission('deals:delete'), deleteDeal);
