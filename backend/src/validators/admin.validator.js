import { z } from 'zod';
import { USER_ROLES } from '../constants/rbac.js';
import { SCORING_CATEGORIES, SCORING_FIELDS, SCORING_OPERATORS } from '../constants/scoring.js';

export const createUserSchema = z.object({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  email: z.string().trim().email(),
  mobile: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8).max(100),
  role: z.enum(USER_ROLES),
  department: z.string().trim().max(80).optional().default('Sales'),
  designation: z.string().trim().max(100).optional().default('Executive'),
  manager_id: z.string().trim().optional().nullable(),
});

export const updateUserSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(['active', 'inactive', 'pending']).optional(),
  manager_id: z.string().trim().optional().nullable(),
  department: z.string().trim().max(80).optional(),
  designation: z.string().trim().max(100).optional(),
});

export const inviteUserSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(USER_ROLES),
  department: z.string().trim().max(80).optional().default('Sales'),
  designation: z.string().trim().max(100).optional().default('Sales Executive'),
  manager_id: z.string().trim().optional().nullable(),
});

export const updateRolePermissionsSchema = z.object({
  permissions: z.array(z.string().trim().max(50)),
});

export const scoringRuleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(SCORING_CATEGORIES).default('Intent'),
  field: z.enum(SCORING_FIELDS),
  operator: z.enum(SCORING_OPERATORS),
  value: z.string().trim().max(240).optional().default(''),
  points: z.coerce.number().int().min(-100).max(100),
  is_active: z.boolean().optional().default(true),
  description: z.string().trim().max(300).optional().default(''),
});

export const scoringRuleUpdateSchema = scoringRuleSchema.partial();

export const scoringConfigSchema = z
  .object({
    enabled: z.boolean(),
    hotThreshold: z.coerce.number().int().min(20).max(100),
    warmThreshold: z.coerce.number().int().min(5).max(95),
    autoSyncPriority: z.boolean(),
  })
  .refine((d) => d.hotThreshold > d.warmThreshold, {
    message: 'Hot prospect threshold must be higher than the Warm threshold.',
  });

export const dashboardLayoutSchema = z.object({
  scope: z.enum(['sales', 'hr']),
  kpiOrder: z.array(z.string().max(40)).max(20),
  hiddenKpis: z.array(z.string().max(40)).max(20),
  widgetOrder: z.array(z.string().max(40)).max(20),
  hiddenWidgets: z.array(z.string().max(40)).max(20),
  widgetSpans: z.record(z.string().max(40), z.enum(['5', '6', '7', '12'])).optional().default({}),
});
