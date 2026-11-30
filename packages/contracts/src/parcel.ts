import { z } from 'zod';

export const PARCEL_ORDER_STATUSES = [
  'requested',
  'assigned',
  'picked_up',
  'delivered',
  'cancelled',
] as const;

export type ParcelOrderStatus = (typeof PARCEL_ORDER_STATUSES)[number];

export const ParcelOrderStatusSchema = z.enum(PARCEL_ORDER_STATUSES);

export const ALLOWED_PARCEL_TRANSITIONS: Record<ParcelOrderStatus, readonly ParcelOrderStatus[]> = {
  requested: ['assigned', 'cancelled'],
  assigned: ['picked_up', 'cancelled'],
  picked_up: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const AddressSnapshotSchema = z.object({
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, 'Valid phone number required'),
  line1: z.string().trim().min(3).max(200),
  landmark: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, '6-digit pincode required'),
});

export type AddressSnapshot = z.infer<typeof AddressSnapshotSchema>;

export const ParcelServiceDetailsSchema = z.object({
  packageDescription: z.string().trim().min(3).max(500),
  estimatedWeightKg: z.number().positive().max(100).optional(),
  isFragile: z.boolean().default(false),
});

export type ParcelServiceDetails = z.infer<typeof ParcelServiceDetailsSchema>;

export const CreateParcelOrderSchema = z.object({
  pickupAddress: AddressSnapshotSchema,
  deliveryAddress: AddressSnapshotSchema,
  serviceDetails: ParcelServiceDetailsSchema,
  specialInstructions: z.string().trim().max(300).optional(),
});

export type CreateParcelOrderRequest = z.infer<typeof CreateParcelOrderSchema>;

export const AssignParcelPartnerSchema = z.object({
  partnerId: z.string().trim().min(1),
});

export type AssignParcelPartnerRequest = z.infer<typeof AssignParcelPartnerSchema>;

export const UpdateParcelStatusSchema = z.object({
  status: z.enum(['picked_up', 'delivered', 'cancelled']),
  reasonCode: z.string().trim().min(2).max(64).optional(),
  note: z.string().trim().max(300).optional(),
});

export type UpdateParcelStatusRequest = z.infer<typeof UpdateParcelStatusSchema>;

export const ParcelOrderEventPublicSchema = z.object({
  id: z.string(),
  fromStatus: ParcelOrderStatusSchema.nullable(),
  toStatus: ParcelOrderStatusSchema,
  actorRole: z.string(),
  reasonCode: z.string().nullable(),
  createdAt: z.string().datetime(),
});

export type ParcelOrderEventPublic = z.infer<typeof ParcelOrderEventPublicSchema>;

export const ParcelOrderPublicSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  serviceType: z.literal('parcel'),
  customerId: z.string(),
  assignedPartnerId: z.string().nullable(),
  status: ParcelOrderStatusSchema,
  pickupAddress: AddressSnapshotSchema,
  deliveryAddress: AddressSnapshotSchema,
  serviceDetails: ParcelServiceDetailsSchema,
  specialInstructions: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  events: z.array(ParcelOrderEventPublicSchema).optional(),
});

export type ParcelOrderPublic = z.infer<typeof ParcelOrderPublicSchema>;
