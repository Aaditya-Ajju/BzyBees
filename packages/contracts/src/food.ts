import { z } from 'zod';
import { AddressSnapshotSchema } from './parcel.js';

export const VENDOR_ONBOARDING_STATUSES = [
  'pending',
  'active',
  'suspended',
  'rejected',
] as const;

export type VendorOnboardingStatus = (typeof VENDOR_ONBOARDING_STATUSES)[number];

export const FOOD_ORDER_STATUSES = [
  'placed',
  'vendor_accepted',
  'preparing',
  'ready_for_pickup',
  'picked_up',
  'delivered',
  'vendor_rejected',
  'vendor_timeout',
  'cancelled',
] as const;

export type FoodOrderStatus = (typeof FOOD_ORDER_STATUSES)[number];
export const FoodOrderStatusSchema = z.enum(FOOD_ORDER_STATUSES);

export const ALLOWED_FOOD_TRANSITIONS: Record<FoodOrderStatus, readonly FoodOrderStatus[]> = {
  placed: ['vendor_accepted', 'vendor_rejected', 'vendor_timeout', 'cancelled'],
  vendor_accepted: ['preparing', 'cancelled'],
  preparing: ['ready_for_pickup', 'cancelled'],
  ready_for_pickup: ['picked_up', 'cancelled'],
  picked_up: ['delivered'],
  delivered: [],
  vendor_rejected: [],
  vendor_timeout: [],
  cancelled: [],
};

export const CreateFoodOrderItemSchema = z.object({
  menuItemId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20),
});

export const CreateFoodOrderSchema = z
  .object({
    vendorId: z.string().trim().min(1),
    deliveryAddress: AddressSnapshotSchema,
    items: z.array(CreateFoodOrderItemSchema).min(1).max(30),
    specialInstructions: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    const totals = new Map<string, number>();
    for (const item of data.items) {
      const next = (totals.get(item.menuItemId) ?? 0) + item.quantity;
      if (next > 20) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['items'],
          message: 'Maximum quantity per menu item is 20',
        });
        return;
      }
      totals.set(item.menuItemId, next);
    }
  });

export type CreateFoodOrderRequest = z.infer<typeof CreateFoodOrderSchema>;

export const UpdateFoodStatusSchema = z.object({
  status: z.enum([
    'vendor_accepted',
    'preparing',
    'ready_for_pickup',
    'picked_up',
    'delivered',
    'vendor_rejected',
    'vendor_timeout',
    'cancelled',
  ]),
  reasonCode: z.string().trim().min(2).max(64).optional(),
  note: z.string().trim().max(300).optional(),
});

export type UpdateFoodStatusRequest = z.infer<typeof UpdateFoodStatusSchema>;

export const AssignFoodPartnerSchema = z.object({
  partnerId: z.string().trim().min(1),
});

export type AssignFoodPartnerRequest = z.infer<typeof AssignFoodPartnerSchema>;

export const VendorPublicSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  city: z.string(),
  pincode: z.string(),
  cuisineTypes: z.array(z.string()),
  acceptingOrders: z.boolean(),
  isTestSeed: z.boolean(),
});

export type VendorPublic = z.infer<typeof VendorPublicSchema>;

export const MenuItemPublicSchema = z.object({
  id: z.string(),
  vendorId: z.string(),
  categoryName: z.string(),
  name: z.string(),
  description: z.string(),
  priceMinor: z.number().int().nonnegative(),
  currency: z.literal('INR'),
  isAvailable: z.boolean(),
});

export type MenuItemPublic = z.infer<typeof MenuItemPublicSchema>;

export const FoodOrderItemSnapshotSchema = z.object({
  menuItemId: z.string(),
  name: z.string(),
  quantity: z.number().int().positive(),
  unitPriceMinor: z.number().int().nonnegative(),
  totalMinor: z.number().int().nonnegative(),
});

export type FoodOrderItemSnapshot = z.infer<typeof FoodOrderItemSnapshotSchema>;

export const FoodPriceSnapshotSchema = z.object({
  subtotalMinor: z.number().int().nonnegative(),
  feesMinor: z.number().int().nonnegative(),
  taxMinor: z.number().int().nonnegative(),
  discountMinor: z.number().int().nonnegative(),
  totalMinor: z.number().int().nonnegative(),
  currency: z.literal('INR'),
});

export type FoodPriceSnapshot = z.infer<typeof FoodPriceSnapshotSchema>;

export const FoodOrderEventPublicSchema = z.object({
  id: z.string(),
  fromStatus: FoodOrderStatusSchema.nullable(),
  toStatus: FoodOrderStatusSchema,
  actorRole: z.string(),
  reasonCode: z.string().nullable(),
  createdAt: z.string().datetime(),
});

export type FoodOrderEventPublic = z.infer<typeof FoodOrderEventPublicSchema>;

export const FoodOrderPublicSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  serviceType: z.literal('food'),
  customerId: z.string(),
  vendorId: z.string(),
  assignedPartnerId: z.string().nullable(),
  status: FoodOrderStatusSchema,
  deliveryAddress: AddressSnapshotSchema,
  items: z.array(FoodOrderItemSnapshotSchema),
  priceSnapshot: FoodPriceSnapshotSchema,
  specialInstructions: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  events: z.array(FoodOrderEventPublicSchema).optional(),
});

export type FoodOrderPublic = z.infer<typeof FoodOrderPublicSchema>;
