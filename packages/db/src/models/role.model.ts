import { ALL_ROLES } from '@bzybees/contracts/roles';
import { type InferSchemaType, Schema } from 'mongoose';
import { getOrCreateModel } from './get-model.js';

const roleSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      enum: ALL_ROLES,
    },
  },
  {
    collection: 'roles',
    timestamps: true,
    autoIndex: false,
  },
);

roleSchema.index({ name: 1 }, { unique: true });

export type RoleDocument = InferSchemaType<typeof roleSchema>;
export const RoleModel = getOrCreateModel('Role', roleSchema);
