import mongoose from 'mongoose';
import { USER_ROLES } from '../constants/rbac.js';
import { baseSchemaOptions } from './schemaOptions.js';

const userSchema = new mongoose.Schema(
  {
    first_name: { type: String, required: true, trim: true, maxlength: 60 },
    last_name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, default: '', trim: true, maxlength: 30 },
    password_hash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true, default: 'Sales Executive' },
    status: { type: String, enum: ['active', 'inactive', 'pending'], default: 'pending' },
    manager_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    department: { type: String, default: 'Sales', trim: true, maxlength: 80 },
    designation: { type: String, default: 'Sales Executive', trim: true, maxlength: 100 },
    avatar_color: { type: String, default: '#635BDB' },
    last_login_at: { type: Date, default: null },
  },
  baseSchemaOptions
);

userSchema.index({ manager_id: 1, status: 1 });
userSchema.index({ role: 1, status: 1 });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
