import mongoose from 'mongoose';
import { DEAL_STAGES, PRIORITIES } from '../constants/scoring.js';
import { baseSchemaOptions } from './schemaOptions.js';

const dealNoteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    author: { type: String, required: true },
    created_at: { type: String, required: true },
  },
  { _id: false }
);

const dealSchema = new mongoose.Schema(
  {
    deal_code: { type: String, required: true, unique: true, trim: true },
    deal_title: { type: String, required: true, trim: true, maxlength: 160 },
    lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    company_name: { type: String, required: true, trim: true, maxlength: 140 },
    contact_person: { type: String, required: true, trim: true, maxlength: 120 },
    deal_value: { type: Number, required: true, min: 0, default: 0 },
    currency: { type: String, default: 'INR', trim: true },
    pipeline_stage: { type: String, enum: DEAL_STAGES, default: 'Qualification' },
    deal_status: { type: String, enum: ['Open', 'Won', 'Lost'], default: 'Open' },
    health_status: {
      type: String,
      enum: ['On Track', 'Need Attention', 'At Risk'],
      default: 'On Track',
    },
    probability: { type: Number, min: 0, max: 100, default: 20 },
    expected_closing_date: { type: String, default: '', trim: true },
    assigned_to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assigned_manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    product_service: { type: String, default: '', trim: true, maxlength: 140 },
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    notes: { type: [dealNoteSchema], default: [] },
    closed_at: { type: Date, default: null },
    is_deleted: { type: Boolean, default: false },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  baseSchemaOptions
);

dealSchema.index({ is_deleted: 1, assigned_to: 1, pipeline_stage: 1 });
dealSchema.index({ is_deleted: 1, deal_status: 1, closed_at: -1 });
dealSchema.index(
  { lead_id: 1 },
  {
    unique: true,
    partialFilterExpression: { lead_id: { $type: 'objectId' }, is_deleted: false },
  }
);

export const Deal = mongoose.models.Deal || mongoose.model('Deal', dealSchema);
