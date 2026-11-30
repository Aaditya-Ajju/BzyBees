import crypto from 'node:crypto';
import {
  ALLOWED_FOOD_TRANSITIONS,
  type FoodOrderEventPublic,
  type FoodOrderItemSnapshot,
  type FoodOrderPublic,
  type FoodOrderStatus,
  type FoodPriceSnapshot,
  type MenuItemPublic,
  type VendorPublic,
} from '@bzybees/contracts/food';
import type { AddressSnapshot } from '@bzybees/contracts/parcel';
import { ROLES, type Role } from '@bzybees/contracts/roles';
import {
  AuditLogModel,
  type DbObjectId,
  isValidObjectId,
  MenuItemModel,
  OrderEventModel,
  OrderModel,
  PartnerAssignmentModel,
  RoleModel,
  toObjectId,
  UserModel,
  UserRoleModel,
  VendorModel,
  VendorUserModel,
  withDatabaseTransaction,
} from '@bzybees/db';
import { z } from 'zod';

export class FoodNotFoundError extends Error {
  constructor(message = 'Food resource not found') {
    super(message);
    this.name = 'FoodNotFoundError';
  }
}

export class FoodForbiddenError extends Error {
  constructor(message = 'You do not have permission to access this food order') {
    super(message);
    this.name = 'FoodForbiddenError';
  }
}

export class FoodTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FoodTransitionError';
  }
}

export class FoodValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FoodValidationError';
  }
}

export interface CreateFoodOrderInput {
  customerId: string;
  vendorId: string;
  deliveryAddress: AddressSnapshot;
  items: { menuItemId: string; quantity: number }[];
  specialInstructions?: string;
  allowTestSeeds: boolean;
  ipAddress: string;
  requestId: string;
}

export interface AssignFoodPartnerInput {
  orderId: string;
  partnerId: string;
  actorId: string;
  actorRole: Role;
  ipAddress: string;
  requestId: string;
}

export interface TransitionFoodStatusInput {
  orderId: string;
  targetStatus: FoodOrderStatus;
  actorId: string;
  actorRoles: readonly Role[];
  reasonCode?: string;
  note?: string;
  ipAddress: string;
  requestId: string;
}

export interface FoodPaginationInput {
  limit?: number;
  cursor?: string;
}

const VendorCursorSchema = z.object({
  k: z.string(),
  id: z.string().refine((v) => isValidObjectId(v)),
});

const MenuCursorSchema = z.object({
  c: z.string(),
  n: z.string(),
  id: z.string().refine((v) => isValidObjectId(v)),
});

const OrderCursorSchema = z.object({
  t: z.string().datetime(),
  id: z.string().refine((v) => isValidObjectId(v)),
});

function encodeCursor(payload: Record<string, string>): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor<T>(raw: string, schema: z.ZodType<T>): T {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    const result = schema.safeParse(parsed);
    if (!result.success) {
      throw new FoodValidationError('Invalid pagination cursor');
    }
    return result.data;
  } catch (err) {
    if (err instanceof FoodValidationError) {
      throw err;
    }
    throw new FoodValidationError('Invalid pagination cursor');
  }
}

function resolveLimit(limit: number | undefined, fallback: number): number {
  if (limit === undefined) {
    return fallback;
  }
  return Math.max(1, Math.min(100, limit));
}

function generateFoodOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BBF-${datePart}-${randPart}`;
}

function assertValidObjectId(id: string, label: string): DbObjectId {
  if (!isValidObjectId(id)) {
    throw new FoodValidationError(`Invalid ${label}`);
  }
  return toObjectId(id);
}

function isOpsOrAdmin(roles: readonly Role[]): boolean {
  return roles.includes(ROLES.OPS) || roles.includes(ROLES.ADMIN);
}

function toPublicVendor(doc: {
  _id: DbObjectId;
  name: string;
  description: string;
  city: string;
  pincode: string;
  cuisineTypes: string[];
  acceptingOrders: boolean;
  isTestSeed: boolean;
}): VendorPublic {
  return {
    id: doc._id.toString(),
    name: doc.name,
    description: doc.description,
    city: doc.city,
    pincode: doc.pincode,
    cuisineTypes: doc.cuisineTypes,
    acceptingOrders: doc.acceptingOrders,
    isTestSeed: doc.isTestSeed,
  };
}

function toPublicMenuItem(doc: {
  _id: DbObjectId;
  vendorId: DbObjectId;
  categoryName: string;
  name: string;
  description: string;
  priceMinor: number;
}): MenuItemPublic {
  return {
    id: doc._id.toString(),
    vendorId: doc.vendorId.toString(),
    categoryName: doc.categoryName,
    name: doc.name,
    description: doc.description,
    priceMinor: doc.priceMinor,
    currency: 'INR',
    isAvailable: true,
  };
}

function toPublicAddress(addr: {
  contactName: string;
  contactPhone: string;
  line1: string;
  landmark?: string | null | undefined;
  city: string;
  pincode: string;
}): AddressSnapshot {
  return {
    contactName: addr.contactName,
    contactPhone: addr.contactPhone,
    line1: addr.line1,
    ...(addr.landmark ? { landmark: addr.landmark } : {}),
    city: addr.city,
    pincode: addr.pincode,
  };
}

function toPublicFoodOrder(
  doc: {
    _id: DbObjectId;
    orderNumber: string;
    customerId: DbObjectId;
    vendorId?: DbObjectId | null;
    assignedPartnerId?: DbObjectId | null;
    status: string;
    deliveryAddress: Parameters<typeof toPublicAddress>[0];
    items: {
      menuItemId: DbObjectId;
      name: string;
      quantity: number;
      unitPriceMinor: number;
      totalMinor: number;
    }[];
    priceSnapshot?: unknown;
    specialInstructions?: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
  events?: FoodOrderEventPublic[],
): FoodOrderPublic {
  const snapshot = (doc.priceSnapshot ?? {
    subtotalMinor: 0,
    feesMinor: 0,
    taxMinor: 0,
    discountMinor: 0,
    totalMinor: 0,
    currency: 'INR',
  }) as FoodPriceSnapshot;

  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    serviceType: 'food',
    customerId: doc.customerId.toString(),
    vendorId: doc.vendorId ? doc.vendorId.toString() : '',
    assignedPartnerId: doc.assignedPartnerId ? doc.assignedPartnerId.toString() : null,
    status: doc.status as FoodOrderStatus,
    deliveryAddress: toPublicAddress(doc.deliveryAddress),
    items: doc.items.map(
      (item): FoodOrderItemSnapshot => ({
        menuItemId: item.menuItemId.toString(),
        name: item.name,
        quantity: item.quantity,
        unitPriceMinor: item.unitPriceMinor,
        totalMinor: item.totalMinor,
      }),
    ),
    priceSnapshot: snapshot,
    specialInstructions: doc.specialInstructions ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    ...(events !== undefined ? { events } : {}),
  };
}

export class MongooseFoodRepository {
  private async getAuthorizedActiveVendorIds(userId: string): Promise<DbObjectId[]> {
    const userOid = assertValidObjectId(userId, 'userId');
    const links = await VendorUserModel.find({ userId: userOid, isActive: true }).lean();
    if (links.length === 0) {
      return [];
    }
    const vendorIds = links.map((l) => l.vendorId);
    const activeVendors = await VendorModel.find({
      _id: { $in: vendorIds },
      onboardingStatus: 'active',
    }).lean();
    return activeVendors.map((v) => v._id);
  }

  async listVendors(
    allowTestSeeds: boolean,
    pagination: FoodPaginationInput = {},
  ): Promise<{ vendors: VendorPublic[]; nextCursor: string | null }> {
    const limit = resolveLimit(pagination.limit, 50);
    const filter: Record<string, unknown> = { onboardingStatus: 'active' };
    if (!allowTestSeeds) {
      filter['isTestSeed'] = false;
    }
    if (pagination.cursor) {
      const c = decodeCursor(pagination.cursor, VendorCursorSchema);
      const oid = toObjectId(c.id);
      filter['$or'] = [{ name: { $gt: c.k } }, { name: c.k, _id: { $gt: oid } }];
    }
    const docs = await VendorModel.find(filter)
      .sort({ name: 1, _id: 1 })
      .limit(limit + 1)
      .lean();
    const hasMore = docs.length > limit;
    const pageDocs = hasMore ? docs.slice(0, limit) : docs;
    const last = pageDocs.at(-1);
    return {
      vendors: pageDocs.map((d) => toPublicVendor(d)),
      nextCursor: hasMore && last ? encodeCursor({ k: last.name, id: last._id.toString() }) : null,
    };
  }

  async getVendorMenu(
    vendorId: string,
    allowTestSeeds: boolean,
    pagination: FoodPaginationInput = {},
  ): Promise<{ vendor: VendorPublic; items: MenuItemPublic[]; nextCursor: string | null }> {
    const vendorOid = assertValidObjectId(vendorId, 'vendorId');
    const vendor = await VendorModel.findById(vendorOid).lean();
    if (vendor?.onboardingStatus !== 'active' || (vendor.isTestSeed && !allowTestSeeds)) {
      throw new FoodNotFoundError('Restaurant not found');
    }
    const limit = resolveLimit(pagination.limit, 100);
    const filter: Record<string, unknown> = { vendorId: vendorOid, isAvailable: true };
    if (pagination.cursor) {
      const c = decodeCursor(pagination.cursor, MenuCursorSchema);
      const oid = toObjectId(c.id);
      filter['$or'] = [
        { categoryName: { $gt: c.c } },
        { categoryName: c.c, name: { $gt: c.n } },
        { categoryName: c.c, name: c.n, _id: { $gt: oid } },
      ];
    }
    const items = await MenuItemModel.find(filter)
      .sort({ categoryName: 1, name: 1, _id: 1 })
      .limit(limit + 1)
      .lean();
    const hasMore = items.length > limit;
    const pageDocs = hasMore ? items.slice(0, limit) : items;
    const last = pageDocs.at(-1);

    return {
      vendor: toPublicVendor(vendor),
      items: pageDocs.map((i) => ({ ...toPublicMenuItem(i), isAvailable: i.isAvailable })),
      nextCursor:
        hasMore && last
          ? encodeCursor({ c: last.categoryName, n: last.name, id: last._id.toString() })
          : null,
    };
  }

  async createFoodOrder(input: CreateFoodOrderInput): Promise<FoodOrderPublic> {
    const customerOid = assertValidObjectId(input.customerId, 'customerId');
    const vendorOid = assertValidObjectId(input.vendorId, 'vendorId');

    const qtyByItem = new Map<string, number>();
    for (const item of input.items) {
      assertValidObjectId(item.menuItemId, 'menuItemId');
      const nextQty = (qtyByItem.get(item.menuItemId) ?? 0) + item.quantity;
      if (nextQty > 20) {
        throw new FoodValidationError('Maximum quantity per menu item is 20');
      }
      qtyByItem.set(item.menuItemId, nextQty);
    }
    const uniqueItemOids = [...qtyByItem.keys()].map((id) => toObjectId(id));

    return withDatabaseTransaction(async (session) => {
      const vendor = await VendorModel.findById(vendorOid).session(session).lean();
      if (!vendor || (vendor.isTestSeed && !input.allowTestSeeds)) {
        throw new FoodNotFoundError('Restaurant not found');
      }
      if (vendor.onboardingStatus !== 'active' || !vendor.acceptingOrders) {
        throw new FoodValidationError('Restaurant is not currently accepting orders');
      }

      const menuDocs = await MenuItemModel.find({
        _id: { $in: uniqueItemOids },
        vendorId: vendorOid,
        isAvailable: true,
      })
        .session(session)
        .lean();

      if (menuDocs.length !== uniqueItemOids.length) {
        throw new FoodValidationError(
          'One or more menu items are unavailable or do not belong to this restaurant',
        );
      }

      const menuById = new Map(menuDocs.map((m) => [m._id.toString(), m]));
      const snapshots: {
        menuItemId: DbObjectId;
        name: string;
        quantity: number;
        unitPriceMinor: number;
        totalMinor: number;
      }[] = [];

      let subtotalMinor = 0;
      for (const [menuItemId, quantity] of qtyByItem.entries()) {
        const menuDoc = menuById.get(menuItemId);
        if (!menuDoc) {
          throw new FoodValidationError('Invalid menu item');
        }
        const totalMinor = menuDoc.priceMinor * quantity;
        subtotalMinor += totalMinor;
        snapshots.push({
          menuItemId: menuDoc._id,
          name: menuDoc.name,
          quantity,
          unitPriceMinor: menuDoc.priceMinor,
          totalMinor,
        });
      }

      const priceSnapshot: FoodPriceSnapshot = {
        subtotalMinor,
        feesMinor: 0,
        taxMinor: 0,
        discountMinor: 0,
        totalMinor: subtotalMinor,
        currency: 'INR',
      };

      const orderNumber = generateFoodOrderNumber();
      const [created] = await OrderModel.create(
        [
          {
            orderNumber,
            serviceType: 'food',
            customerId: customerOid,
            vendorId: vendorOid,
            assignedPartnerId: null,
            status: 'placed',
            deliveryAddress: input.deliveryAddress,
            items: snapshots,
            priceSnapshot,
            specialInstructions: input.specialInstructions ?? null,
            paymentStatus: 'not_required',
            paymentMode: null,
          },
        ],
        { session },
      );

      if (!created) {
        throw new Error('Failed to create food order');
      }

      const [event] = await OrderEventModel.create(
        [
          {
            orderId: created._id,
            fromStatus: null,
            toStatus: 'placed',
            actorId: customerOid,
            actorRole: ROLES.CUSTOMER,
            reasonCode: null,
            note: null,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      await AuditLogModel.create(
        [
          {
            actorId: customerOid,
            actorRole: ROLES.CUSTOMER,
            action: 'food.order_created',
            resourceType: 'order',
            resourceId: created._id.toString(),
            metadata: { orderNumber, vendorId: vendorOid.toString(), totalMinor: subtotalMinor },
            ipAddress: input.ipAddress,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      const events: FoodOrderEventPublic[] = event
        ? [
            {
              id: event._id.toString(),
              fromStatus: null,
              toStatus: 'placed',
              actorRole: ROLES.CUSTOMER,
              reasonCode: null,
              createdAt: event.createdAt.toISOString(),
            },
          ]
        : [];

      return toPublicFoodOrder(created.toObject(), events);
    });
  }

  private async listFoodOrdersPage(
    baseFilter: Record<string, unknown>,
    pagination: FoodPaginationInput,
    defaultLimit: number,
  ): Promise<{ orders: FoodOrderPublic[]; nextCursor: string | null }> {
    const limit = resolveLimit(pagination.limit, defaultLimit);
    const filter: Record<string, unknown> = { ...baseFilter };
    if (pagination.cursor) {
      const c = decodeCursor(pagination.cursor, OrderCursorSchema);
      const cursorDate = new Date(c.t);
      const cursorOid = toObjectId(c.id);
      filter['$or'] = [
        { createdAt: { $lt: cursorDate } },
        { createdAt: cursorDate, _id: { $lt: cursorOid } },
      ];
    }
    const docs = await OrderModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    const hasMore = docs.length > limit;
    const pageDocs = hasMore ? docs.slice(0, limit) : docs;
    const last = pageDocs.at(-1);
    return {
      orders: pageDocs.map((d) => toPublicFoodOrder(d)),
      nextCursor:
        hasMore && last
          ? encodeCursor({ t: last.createdAt.toISOString(), id: last._id.toString() })
          : null,
    };
  }

  async listOrdersForCustomer(
    customerId: string,
    pagination: FoodPaginationInput = {},
  ): Promise<{ orders: FoodOrderPublic[]; nextCursor: string | null }> {
    const customerOid = assertValidObjectId(customerId, 'customerId');
    return this.listFoodOrdersPage({ serviceType: 'food', customerId: customerOid }, pagination, 50);
  }

  async listOrdersForVendor(
    vendorUserId: string,
    pagination: FoodPaginationInput = {},
  ): Promise<{ orders: FoodOrderPublic[]; nextCursor: string | null }> {
    const vendorIds = await this.getAuthorizedActiveVendorIds(vendorUserId);
    if (vendorIds.length === 0) {
      throw new FoodForbiddenError('No active authorized restaurant associated with this account');
    }
    return this.listFoodOrdersPage(
      { serviceType: 'food', vendorId: { $in: vendorIds } },
      pagination,
      50,
    );
  }

  async listOrdersForPartner(
    partnerId: string,
    pagination: FoodPaginationInput = {},
  ): Promise<{ orders: FoodOrderPublic[]; nextCursor: string | null }> {
    const partnerOid = assertValidObjectId(partnerId, 'partnerId');
    return this.listFoodOrdersPage(
      { serviceType: 'food', assignedPartnerId: partnerOid },
      pagination,
      50,
    );
  }

  async listOrdersForOps(
    status?: FoodOrderStatus,
    pagination: FoodPaginationInput = {},
  ): Promise<{ orders: FoodOrderPublic[]; nextCursor: string | null }> {
    const filter: Record<string, unknown> = { serviceType: 'food' };
    if (status) {
      filter['status'] = status;
    }
    return this.listFoodOrdersPage(filter, pagination, 100);
  }

  async getOrderById(
    orderId: string,
    actorId: string,
    actorRoles: readonly Role[],
  ): Promise<FoodOrderPublic> {
    const orderOid = assertValidObjectId(orderId, 'orderId');
    const doc = await OrderModel.findOne({ _id: orderOid, serviceType: 'food' }).lean();
    if (!doc) {
      throw new FoodNotFoundError('Food order not found');
    }

    const isOps = isOpsOrAdmin(actorRoles);
    const isOwner = doc.customerId.toString() === actorId;
    const isAssignedPartner =
      actorRoles.includes(ROLES.PARTNER) &&
      doc.assignedPartnerId?.toString() === actorId;

    let isAuthorizedVendor = false;
    if (actorRoles.includes(ROLES.VENDOR) && doc.vendorId) {
      const vendorIds = await this.getAuthorizedActiveVendorIds(actorId);
      const docVendorId = doc.vendorId.toString();
      isAuthorizedVendor = vendorIds.some((id) => id.toString() === docVendorId);
    }

    if (!isOps && !isOwner && !isAssignedPartner && !isAuthorizedVendor) {
      throw new FoodForbiddenError();
    }

    const events = await OrderEventModel.find({ orderId: orderOid })
      .sort({ createdAt: 1 })
      .lean();

    const publicEvents: FoodOrderEventPublic[] = events.map((ev) => ({
      id: ev._id.toString(),
      fromStatus: (ev.fromStatus as FoodOrderStatus | null) ?? null,
      toStatus: ev.toStatus as FoodOrderStatus,
      actorRole: ev.actorRole,
      reasonCode: ev.reasonCode ?? null,
      createdAt: ev.createdAt.toISOString(),
    }));

    return toPublicFoodOrder(doc, publicEvents);
  }

  async assignPartner(input: AssignFoodPartnerInput): Promise<FoodOrderPublic> {
    const orderOid = assertValidObjectId(input.orderId, 'orderId');
    const partnerOid = assertValidObjectId(input.partnerId, 'partnerId');
    const actorOid = assertValidObjectId(input.actorId, 'actorId');

    return withDatabaseTransaction(async (session) => {
      const partnerUser = await UserModel.findById(partnerOid).session(session).lean();
      if (!partnerUser?.isActive) {
        throw new FoodValidationError('Target partner account is not active');
      }
      const partnerRole = await RoleModel.findOne({ name: ROLES.PARTNER })
        .session(session)
        .lean();
      if (!partnerRole) {
        throw new Error('Partner role is not initialized');
      }
      const hasPartnerRole = await UserRoleModel.findOne({
        userId: partnerOid,
        roleId: partnerRole._id,
      })
        .session(session)
        .lean();
      if (!hasPartnerRole) {
        throw new FoodValidationError('Target user does not hold the partner role');
      }

      const existingOrder = await OrderModel.findOne({ _id: orderOid, serviceType: 'food' })
        .session(session)
        .lean();
      if (!existingOrder) {
        throw new FoodNotFoundError('Food order not found');
      }

      const assignableStatuses: FoodOrderStatus[] = [
        'placed',
        'vendor_accepted',
        'preparing',
        'ready_for_pickup',
      ];
      if (!assignableStatuses.includes(existingOrder.status as FoodOrderStatus)) {
        throw new FoodTransitionError(
          `Cannot assign partner when order status is ${existingOrder.status}`,
        );
      }

      const updatedOrder = await OrderModel.findOneAndUpdate(
        {
          _id: orderOid,
          serviceType: 'food',
          status: { $in: assignableStatuses },
          assignedPartnerId: null,
        },
        { $set: { assignedPartnerId: partnerOid } },
        { new: true, session },
      ).lean();

      if (!updatedOrder) {
        throw new FoodTransitionError('Order already has an assigned partner');
      }

      await PartnerAssignmentModel.create(
        [
          {
            orderId: orderOid,
            partnerId: partnerOid,
            assignedBy: actorOid,
            status: 'assigned',
          },
        ],
        { session },
      );

      await AuditLogModel.create(
        [
          {
            actorId: actorOid,
            actorRole: input.actorRole,
            action: 'food.partner_assigned',
            resourceType: 'order',
            resourceId: orderOid.toString(),
            metadata: { partnerId: partnerOid.toString() },
            ipAddress: input.ipAddress,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      return toPublicFoodOrder(updatedOrder);
    });
  }

  async transitionStatus(input: TransitionFoodStatusInput): Promise<FoodOrderPublic> {
    const orderOid = assertValidObjectId(input.orderId, 'orderId');
    const actorOid = assertValidObjectId(input.actorId, 'actorId');

    return withDatabaseTransaction(async (session) => {
      const existing = await OrderModel.findOne({ _id: orderOid, serviceType: 'food' })
        .session(session)
        .lean();
      if (!existing) {
        throw new FoodNotFoundError('Food order not found');
      }

      const currentStatus = existing.status as FoodOrderStatus;
      const isOps = isOpsOrAdmin(input.actorRoles);
      const isOwner = existing.customerId.toString() === input.actorId;
      const isAssignedPartner =
        input.actorRoles.includes(ROLES.PARTNER) &&
        existing.assignedPartnerId?.toString() === input.actorId;

      let isAuthorizedVendor = false;
      if (input.actorRoles.includes(ROLES.VENDOR) && existing.vendorId) {
        const vendorIds = await this.getAuthorizedActiveVendorIds(input.actorId);
        const orderVendorId = existing.vendorId.toString();
        isAuthorizedVendor = vendorIds.some((id) => id.toString() === orderVendorId);
      }

      if (!isOps && !isOwner && !isAssignedPartner && !isAuthorizedVendor) {
        throw new FoodForbiddenError();
      }

      const allowedNext = ALLOWED_FOOD_TRANSITIONS[currentStatus];
      if (!allowedNext.includes(input.targetStatus)) {
        throw new FoodTransitionError(
          `Invalid transition from ${currentStatus} to ${input.targetStatus}`,
        );
      }

      let actingRole: Role;
      if (
        isOps &&
        [
          'vendor_accepted',
          'vendor_rejected',
          'vendor_timeout',
          'preparing',
          'ready_for_pickup',
          'cancelled',
        ].includes(input.targetStatus)
      ) {
        if (
          ['vendor_rejected', 'vendor_timeout', 'cancelled'].includes(input.targetStatus) &&
          !input.reasonCode
        ) {
          throw new FoodValidationError(
            `Operations transition to ${input.targetStatus} requires a reasonCode`,
          );
        }
        actingRole = input.actorRoles.includes(ROLES.ADMIN) ? ROLES.ADMIN : ROLES.OPS;
      } else if (
        isAuthorizedVendor &&
        (
          (currentStatus === 'placed' &&
            (input.targetStatus === 'vendor_accepted' ||
              input.targetStatus === 'vendor_rejected')) ||
          (currentStatus === 'vendor_accepted' && input.targetStatus === 'preparing') ||
          (currentStatus === 'preparing' && input.targetStatus === 'ready_for_pickup')
        )
      ) {
        actingRole = ROLES.VENDOR;
      } else if (
        isAssignedPartner &&
        (
          (currentStatus === 'ready_for_pickup' && input.targetStatus === 'picked_up') ||
          (currentStatus === 'picked_up' && input.targetStatus === 'delivered')
        )
      ) {
        actingRole = ROLES.PARTNER;
      } else if (isOwner && currentStatus === 'placed' && input.targetStatus === 'cancelled') {
        actingRole = ROLES.CUSTOMER;
      } else {
        throw new FoodForbiddenError(
          'Your role is not permitted to perform this status transition',
        );
      }

      const updated = await OrderModel.findOneAndUpdate(
        { _id: orderOid, serviceType: 'food', status: currentStatus },
        { $set: { status: input.targetStatus } },
        { new: true, session },
      ).lean();

      if (!updated) {
        throw new FoodTransitionError('Order status changed concurrently');
      }

      if (
        input.targetStatus === 'picked_up' ||
        input.targetStatus === 'delivered' ||
        input.targetStatus === 'cancelled' ||
        input.targetStatus === 'vendor_rejected' ||
        input.targetStatus === 'vendor_timeout'
      ) {
        const assignmentStatus =
          input.targetStatus === 'picked_up' || input.targetStatus === 'delivered'
            ? input.targetStatus
            : 'cancelled';
        await PartnerAssignmentModel.updateOne(
          { orderId: orderOid, status: { $in: ['assigned', 'picked_up'] } },
          { $set: { status: assignmentStatus } },
          { session },
        );
      }

      await OrderEventModel.create(
        [
          {
            orderId: orderOid,
            fromStatus: currentStatus,
            toStatus: input.targetStatus,
            actorId: actorOid,
            actorRole: actingRole,
            reasonCode: input.reasonCode ?? null,
            note: isOps ? (input.note ?? null) : null,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      await AuditLogModel.create(
        [
          {
            actorId: actorOid,
            actorRole: actingRole,
            action: 'food.status_changed',
            resourceType: 'order',
            resourceId: orderOid.toString(),
            metadata: {
              fromStatus: currentStatus,
              toStatus: input.targetStatus,
              ...(input.reasonCode ? { reasonCode: input.reasonCode } : {}),
            },
            ipAddress: input.ipAddress,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      return toPublicFoodOrder(updated);
    });
  }
}
