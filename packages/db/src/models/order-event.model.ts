import { FOOD_ORDER_STATUSES } from '@bzybees/contracts/food';
import { PARCEL_ORDER_STATUSES } from '@bzybees/contracts/parcel';
import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const ALL_ORDER_STATUSES = [...new Set([...PARCEL_ORDER_STATUSES, ...FOOD_ORDER_STATUSES])];

const orderEventSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    fromStatus: {
      type: String,
      enum: [...ALL_ORDER_STATUSES, null],
      default: null,
    },
    toStatus: {
      type: String,
      required: true,
      enum: ALL_ORDER_STATUSES,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: {
      type: String,
      required: true,
    },
    reasonCode: {
      type: String,
      default: null,
    },
    note: {
      type: String,
      default: null,
    },
    requestId: {
      type: String,
      required: true,
    },
  },
  {
    collection: 'orderEvents',
    timestamps: { createdAt: true, updatedAt: false },
    autoIndex: false,
  },
);

orderEventSchema.index({ orderId: 1, createdAt: 1 });

export type OrderEventDocument = InferSchemaType<typeof orderEventSchema>;
export const OrderEventModel = getOrCreateModel('OrderEvent', orderEventSchema);
