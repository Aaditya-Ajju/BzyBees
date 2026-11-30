import { VENDOR_ONBOARDING_STATUSES } from '@bzybees/contracts/food';
import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const vendorSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    pincode: {
      type: String,
      required: true,
      trim: true,
    },
    cuisineTypes: {
      type: [String],
      default: [],
    },
    onboardingStatus: {
      type: String,
      required: true,
      enum: VENDOR_ONBOARDING_STATUSES,
      default: 'pending',
    },
    acceptingOrders: {
      type: Boolean,
      required: true,
      default: false,
    },
    isTestSeed: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    collection: 'vendors',
    timestamps: true,
    autoIndex: false,
  },
);

vendorSchema.index({ isTestSeed: 1, onboardingStatus: 1, acceptingOrders: 1 });

export type VendorDocument = InferSchemaType<typeof vendorSchema>;
export const VendorModel = getOrCreateModel('Vendor', vendorSchema);
