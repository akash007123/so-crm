import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const leadAssignmentHistorySchema = new mongoose.Schema(
  {
    lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true },
    previous_owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    new_owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reassigned_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, default: 'Owner reassigned', trim: true, maxlength: 300 },
    reassigned_at: { type: Date, default: Date.now },
  },
  baseSchemaOptions
);

leadAssignmentHistorySchema.index({ lead_id: 1, reassigned_at: -1 });

export const LeadAssignmentHistory =
  mongoose.models.LeadAssignmentHistory ||
  mongoose.model('LeadAssignmentHistory', leadAssignmentHistorySchema);
