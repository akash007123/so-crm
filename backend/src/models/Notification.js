import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const notificationSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 600 },
    type: { type: String, enum: ['info', 'success', 'warning', 'alert'], default: 'info' },
    entity_type: { type: String, default: '', trim: true },
    entity_id: { type: String, default: '', trim: true },
    is_read: { type: Number, enum: [0, 1], default: 0 },
  },
  baseSchemaOptions
);

notificationSchema.index({ user_id: 1, is_read: 1, created_at: -1 });

export const Notification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
