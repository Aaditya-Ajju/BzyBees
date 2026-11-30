import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const vendorUserSchema = new Schema(
  {
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    storeRole: {
      type: String,
      required: true,
      enum: ['owner', 'manager', 'staff'],
      default: 'manager',
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    collection: 'vendorUsers',
    timestamps: true,
    autoIndex: false,
  },
);

vendorUserSchema.index({ vendorId: 1, userId: 1 }, { unique: true });
vendorUserSchema.index({ userId: 1, isActive: 1 });

export type VendorUserDocument = InferSchemaType<typeof vendorUserSchema>;
export const VendorUserModel = getOrCreateModel('VendorUser', vendorUserSchema);
