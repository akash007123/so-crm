import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const emailLogSchema = new mongoose.Schema(
  {
    email_type: { type: String, enum: ['lead', 'welcome', 'system'], default: 'lead' },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    contact_name: { type: String, required: true, trim: true },
    company_name: { type: String, required: true, trim: true },
    recipient_email: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 240 },
    body: { type: String, required: true, trim: true, maxlength: 20000 },
    template_id: { type: mongoose.Schema.Types.ObjectId, ref: 'EmailTemplate', default: null },
    template_name: { type: String, default: '' },
    direction: { type: String, enum: ['Outbound', 'Inbound'], default: 'Outbound' },
    status: { type: String, enum: ['Sent', 'Logged', 'Replied', 'Draft', 'Failed'], default: 'Sent' },
    message_id: { type: String, default: '' },
    error_message: { type: String, default: '' },
    sent_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sent_at: { type: Date, default: Date.now },
  },
  baseSchemaOptions
);

emailLogSchema.index({ lead_id: 1, sent_at: -1 });
emailLogSchema.index({ user_id: 1, email_type: 1, sent_at: -1 });
emailLogSchema.index({ sent_by: 1, sent_at: -1 });
emailLogSchema.index({ direction: 1 });

export const EmailLog =
  mongoose.models.EmailLog || mongoose.model('EmailLog', emailLogSchema);
