import { AuditLog, Notification } from '../models/index.js';

export async function writeAuditLog({
  userId = null,
  userName,
  userRole,
  action,
  module,
  recordId = '',
  previousValue = null,
  newValue = null,
  ipAddress = '',
}) {
  try {
    await AuditLog.create({
      user_id: userId || null,
      user_name: userName,
      user_role: userRole,
      action,
      module,
      record_id: recordId ? String(recordId) : '',
      previous_value: previousValue ? JSON.stringify(previousValue) : null,
      new_value: newValue ? JSON.stringify(newValue) : null,
      ip_address: ipAddress,
    });
  } catch (err) {
    console.error('[AuditLog Write Error]', err.message);
  }
}

export async function createNotification({
  userId,
  title,
  message,
  type = 'info',
  entityType = '',
  entityId = '',
}) {
  if (!userId) return null;
  try {
    return await Notification.create({
      user_id: userId,
      title,
      message,
      type,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : '',
      is_read: 0,
    });
  } catch (err) {
    console.error('[Notification Create Error]', err.message);
    return null;
  }
}
