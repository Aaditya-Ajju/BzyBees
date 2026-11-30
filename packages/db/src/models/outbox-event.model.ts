import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const outboxEventSchema = new Schema(
  {
    eventType: {
      type: String,
      required: true,
    },
    payload: {
      type: Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'processing', 'delivered', 'failed'],
      default: 'pending',
    },
    attempts: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: (v: number) => Number.isInteger(v) && v >= 0,
        message: 'attempts must be a non-negative integer',
      },
    },
    lastError: {
      type: String,
      default: null,
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'outboxEvents',
    timestamps: { createdAt: true, updatedAt: false },
    autoIndex: false,
  },
);

outboxEventSchema.index({ status: 1, createdAt: 1 });

export type OutboxEventDocument = InferSchemaType<typeof outboxEventSchema>;
export const OutboxEventModel = getOrCreateModel('OutboxEvent', outboxEventSchema);
