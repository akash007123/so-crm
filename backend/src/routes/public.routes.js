import { Router } from 'express';
import { submitPublicInquiry } from '../controllers/public.controller.js';
import { publicFormRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { publicInquirySchema } from '../validators/public.validator.js';

export const publicRouter = Router();

publicRouter.post(
  '/inquiries',
  publicFormRateLimiter,
  validateRequest(publicInquirySchema),
  submitPublicInquiry
);
