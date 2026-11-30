import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const partnerAssignmentSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    partnerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['assigned', 'picked_up', 'delivered', 'reassigned', 'cancelled'],
      default: 'assigned',
    },
    assignedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  {
    collection: 'partnerAssignments',
    timestamps: true,
    autoIndex: false,
  },
);

partnerAssignmentSchema.index(
  { orderId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['assigned', 'picked_up'] } },
  },
);
partnerAssignmentSchema.index({ partnerId: 1, status: 1 });

export type PartnerAssignmentDocument = InferSchemaType<typeof partnerAssignmentSchema>;
export const PartnerAssignmentModel = getOrCreateModel(
  'PartnerAssignment',
  partnerAssignmentSchema,
);
