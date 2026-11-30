import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const userSchema = new Schema(
  {
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phoneE164: {
      type: String,
      trim: true,
    },
    passwordHash: {
      type: String,
      select: false,
      default: null,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    marketingConsentAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'users',
    timestamps: true,
    autoIndex: false,
  },
);

userSchema.pre('validate', function (next) {
  if (!this.email && !this.phoneE164) {
    this.invalidate('email', 'Either email or phoneE164 must be provided');
  }
  next();
});

userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
);
userSchema.index(
  { phoneE164: 1 },
  { unique: true, partialFilterExpression: { phoneE164: { $type: 'string' } } },
);

export type UserDocument = InferSchemaType<typeof userSchema>;
export const UserModel = getOrCreateModel('User', userSchema);
