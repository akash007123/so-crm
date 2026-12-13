import { Router } from 'express';
import {
  createActivity,
  createEmployee,
  createTarget,
  deleteActivity,
  deleteEmployee,
  deleteTarget,
  listActivities,
  listEmployees,
  listNotifications,
  listTargets,
  markAllNotificationsRead,
  markNotificationRead,
  updateActivity,
  updateEmployee,
} from '../controllers/workspace.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  activityCreateSchema,
  activityUpdateSchema,
  employeeCreateSchema,
  employeeUpdateSchema,
  targetCreateSchema,
} from '../validators/workspace.validator.js';

export const workspaceRouter = Router();

// Employees
workspaceRouter.get('/employees', requireAuth, requirePermission('employees:read'), listEmployees);
workspaceRouter.post('/employees', requireAuth, requirePermission('employees:create'), validateRequest(employeeCreateSchema), createEmployee);
workspaceRouter.patch('/employees/:id', requireAuth, requirePermission('employees:update'), validateRequest(employeeUpdateSchema), updateEmployee);
workspaceRouter.delete('/employees/:id', requireAuth, requirePermission('employees:delete'), deleteEmployee);

// Activities & Follow-ups
workspaceRouter.get('/activities', requireAuth, requirePermission('activities:read'), listActivities);
workspaceRouter.post('/activities', requireAuth, requirePermission('activities:create'), validateRequest(activityCreateSchema), createActivity);
workspaceRouter.patch('/activities/:id', requireAuth, requirePermission('activities:update'), validateRequest(activityUpdateSchema), updateActivity);
workspaceRouter.delete('/activities/:id', requireAuth, requirePermission('activities:delete'), deleteActivity);

// Sales Targets
workspaceRouter.get('/targets', requireAuth, requirePermission('targets:read'), listTargets);
workspaceRouter.post('/targets', requireAuth, requirePermission('targets:manage'), validateRequest(targetCreateSchema), createTarget);
workspaceRouter.delete('/targets/:id', requireAuth, requirePermission('targets:manage'), deleteTarget);

// Notifications
workspaceRouter.get('/notifications', requireAuth, requirePermission('notifications:read'), listNotifications);
workspaceRouter.patch('/notifications/:id/read', requireAuth, requirePermission('notifications:read'), markNotificationRead);
workspaceRouter.post('/notifications/read-all', requireAuth, requirePermission('notifications:read'), markAllNotificationsRead);
