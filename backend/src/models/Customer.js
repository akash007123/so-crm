import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const customerSchema = new mongoose.Schema(
  {
    customer_code: { type: String, required: true, unique: true, trim: true },
    company_name: { type: String, required: true, trim: true, maxlength: 140 },
    normalized_company: { type: String, required: true, lowercase: true, trim: true },
    primary_contact_name: { type: String, required: true, trim: true, maxlength: 120 },
    primary_email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    industry: { type: String, default: '', trim: true },
    website: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    country: { type: String, default: 'United States', trim: true },
    created_from_lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
  },
  baseSchemaOptions
);

// Compound unique index enforces zero duplicate customer creation on lead conversion
customerSchema.index({ normalized_company: 1, primary_email: 1 }, { unique: true });

export const Customer =
  mongoose.models.Customer || mongoose.model('Customer', customerSchema);
