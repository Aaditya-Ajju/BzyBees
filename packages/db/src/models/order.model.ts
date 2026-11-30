import { FOOD_ORDER_STATUSES } from '@bzybees/contracts/food';
import { PARCEL_ORDER_STATUSES } from '@bzybees/contracts/parcel';
import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const ALL_ORDER_STATUSES = [...new Set([...PARCEL_ORDER_STATUSES, ...FOOD_ORDER_STATUSES])];

const addressSnapshotSchema = new Schema(
  {
    contactName: { type: String, required: true, trim: true },
    contactPhone: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const orderItemSnapshotSchema = new Schema(
  {
    menuItemId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true, trim: true },
    quantity: {
      type: Number,
      required: true,
      validate: {
        validator: (v: number) => Number.isInteger(v) && v > 0,
        message: 'quantity must be a positive integer',
      },
    },
    unitPriceMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v: number) => Number.isInteger(v) && v >= 0,
        message: 'unitPriceMinor must be a non-negative integer',
      },
    },
    totalMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v: number) => Number.isInteger(v) && v >= 0,
        message: 'totalMinor must be a non-negative integer',
      },
    },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: {
      type: String,
      required: true,
    },
    serviceType: {
      type: String,
      required: true,
      enum: ['parcel', 'food'],
      default: 'parcel',
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
    },
    assignedPartnerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: ALL_ORDER_STATUSES,
      default: 'requested',
    },
    pickupAddress: {
      type: addressSnapshotSchema,
      required: false,
      default: undefined,
    },
    deliveryAddress: {
      type: addressSnapshotSchema,
      required: true,
    },
    serviceDetails: {
      type: {
        packageDescription: { type: String, required: true, trim: true },
        estimatedWeightKg: { type: Number },
        isFragile: { type: Boolean, required: true, default: false },
      },
      required: false,
      default: undefined,
    },
    items: {
      type: [orderItemSnapshotSchema],
      default: [],
    },
    specialInstructions: {
      type: String,
      default: null,
    },
    priceSnapshot: {
      type: Schema.Types.Mixed,
      default: null,
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: ['not_required', 'pending', 'paid', 'refund_pending', 'refunded', 'failed'],
      default: 'not_required',
    },
    paymentMode: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'orders',
    timestamps: true,
    autoIndex: false,
  },
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ vendorId: 1, status: 1, createdAt: -1 });
orderSchema.index({ assignedPartnerId: 1, status: 1 });
orderSchema.index({ status: 1, createdAt: -1 });

export type OrderDocument = InferSchemaType<typeof orderSchema>;
export const OrderModel = getOrCreateModel('Order', orderSchema);
