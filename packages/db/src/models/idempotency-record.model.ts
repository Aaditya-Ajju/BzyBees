import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const idempotencyRecordSchema = new Schema(
  {
    scope: {
      type: String,
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
    },
    requestHash: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['processing', 'completed', 'failed'],
      default: 'processing',
    },
    responseBody: {
      type: Schema.Types.Mixed,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'idempotencyRecords',
    timestamps: { createdAt: true, updatedAt: false },
    autoIndex: false,
  },
);

idempotencyRecordSchema.index({ scope: 1, idempotencyKey: 1 }, { unique: true });
idempotencyRecordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type IdempotencyRecordDocument = InferSchemaType<typeof idempotencyRecordSchema>;
export const IdempotencyRecordModel = getOrCreateModel(
  'IdempotencyRecord',
  idempotencyRecordSchema,
);
