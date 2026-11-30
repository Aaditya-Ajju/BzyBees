import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const menuItemSchema = new Schema(
  {
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
    },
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
    priceMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v: number) => Number.isInteger(v) && v >= 0,
        message: 'priceMinor must be a non-negative integer',
      },
    },
    currency: {
      type: String,
      required: true,
      enum: ['INR'],
      default: 'INR',
    },
    isAvailable: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    collection: 'menuItems',
    timestamps: true,
    autoIndex: false,
  },
);

menuItemSchema.index({ vendorId: 1, isAvailable: 1 });

export type MenuItemDocument = InferSchemaType<typeof menuItemSchema>;
export const MenuItemModel = getOrCreateModel('MenuItem', menuItemSchema);
