import crypto from 'node:crypto';
import {
  ALLOWED_PARCEL_TRANSITIONS,
  type AddressSnapshot,
  type ParcelOrderEventPublic,
  type ParcelOrderPublic,
  type ParcelOrderStatus,
  type ParcelServiceDetails,
} from '@bzybees/contracts/parcel';
import { ROLES, type Role } from '@bzybees/contracts/roles';
import {
  AuditLogModel,
  type DbObjectId,
  isValidObjectId,
  OrderEventModel,
  OrderModel,
  PartnerAssignmentModel,
  RoleModel,
  toObjectId,
  UserModel,
  UserRoleModel,
  withDatabaseTransaction,
} from '@bzybees/db';

export class ParcelNotFoundError extends Error {
  constructor(message = 'Parcel order not found') {
    super(message);
    this.name = 'ParcelNotFoundError';
  }
}

export class ParcelForbiddenError extends Error {
  constructor(message = 'You do not have permission to access this parcel order') {
    super(message);
    this.name = 'ParcelForbiddenError';
  }
}

export class ParcelTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParcelTransitionError';
  }
}

export class ParcelValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParcelValidationError';
  }
}

export interface CreateParcelOrderInput {
  customerId: string;
  pickupAddress: AddressSnapshot;
  deliveryAddress: AddressSnapshot;
  serviceDetails: ParcelServiceDetails;
  specialInstructions?: string;
  ipAddress: string;
  requestId: string;
}

export interface AssignPartnerInput {
  orderId: string;
  partnerId: string;
  actorId: string;
  actorRole: Role;
  ipAddress: string;
  requestId: string;
}

export interface TransitionParcelStatusInput {
  orderId: string;
  targetStatus: 'picked_up' | 'delivered' | 'cancelled';
  actorId: string;
  actorRoles: readonly Role[];
  reasonCode?: string;
  note?: string;
  ipAddress: string;
  requestId: string;
}

export interface ParcelRepository {
  createOrder(input: CreateParcelOrderInput): Promise<ParcelOrderPublic>;
  listOrdersForCustomer(customerId: string): Promise<ParcelOrderPublic[]>;
  listOrdersForPartner(partnerId: string): Promise<ParcelOrderPublic[]>;
  listOrdersForOps(status?: ParcelOrderStatus): Promise<ParcelOrderPublic[]>;
  getOrderById(
    orderId: string,
    actorId: string,
    actorRoles: readonly Role[],
  ): Promise<ParcelOrderPublic>;
  assignPartner(input: AssignPartnerInput): Promise<ParcelOrderPublic>;
  transitionStatus(input: TransitionParcelStatusInput): Promise<ParcelOrderPublic>;
}

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BBP-${datePart}-${randPart}`;
}

function assertValidObjectId(id: string, label: string): DbObjectId {
  if (!isValidObjectId(id)) {
    throw new ParcelValidationError(`Invalid ${label}`);
  }
  return toObjectId(id);
}

function isOpsOrAdmin(roles: readonly Role[]): boolean {
  return roles.includes(ROLES.OPS) || roles.includes(ROLES.ADMIN);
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

function toPublicOrder(
  doc: {
    _id: DbObjectId;
    orderNumber: string;
    customerId: DbObjectId;
    assignedPartnerId?: DbObjectId | null | undefined;
    status: string;
    pickupAddress?: Parameters<typeof toPublicAddress>[0] | null | undefined;
    deliveryAddress: Parameters<typeof toPublicAddress>[0];
    serviceDetails?: {
      packageDescription: string;
      estimatedWeightKg?: number | null | undefined;
      isFragile: boolean;
    } | null | undefined;
    specialInstructions?: string | null | undefined;
    createdAt: Date;
    updatedAt: Date;
  },
  events?: ParcelOrderEventPublic[],
): ParcelOrderPublic {
  const details = doc.serviceDetails ?? {
    packageDescription: '',
    isFragile: false,
  };
  const fallbackAddr = {
    contactName: '',
    contactPhone: '',
    line1: '',
    city: '',
    pincode: '000000',
  };
  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    serviceType: 'parcel',
    customerId: doc.customerId.toString(),
    assignedPartnerId: doc.assignedPartnerId ? doc.assignedPartnerId.toString() : null,
    status: doc.status as ParcelOrderStatus,
    pickupAddress: toPublicAddress(doc.pickupAddress ?? fallbackAddr),
    deliveryAddress: toPublicAddress(doc.deliveryAddress),
    serviceDetails: {
      packageDescription: details.packageDescription,
      ...(typeof details.estimatedWeightKg === 'number'
        ? { estimatedWeightKg: details.estimatedWeightKg }
        : {}),
      isFragile: details.isFragile,
    },
    specialInstructions: doc.specialInstructions ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    ...(events !== undefined ? { events } : {}),
  };
}

export class MongooseParcelRepository implements ParcelRepository {
  async createOrder(input: CreateParcelOrderInput): Promise<ParcelOrderPublic> {
    const customerOid = assertValidObjectId(input.customerId, 'customerId');

    return withDatabaseTransaction(async (session) => {
      const orderNumber = generateOrderNumber();
      const [created] = await OrderModel.create(
        [
          {
            orderNumber,
            serviceType: 'parcel',
            customerId: customerOid,
            assignedPartnerId: null,
            status: 'requested',
            pickupAddress: input.pickupAddress,
            deliveryAddress: input.deliveryAddress,
            serviceDetails: input.serviceDetails,
            specialInstructions: input.specialInstructions ?? null,
            priceSnapshot: null,
            paymentStatus: 'not_required',
            paymentMode: null,
          },
        ],
        { session },
      );

      if (!created) {
        throw new Error('Failed to create parcel order');
      }

      const [event] = await OrderEventModel.create(
        [
          {
            orderId: created._id,
            fromStatus: null,
            toStatus: 'requested',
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
            action: 'parcel.order_created',
            resourceType: 'order',
            resourceId: created._id.toString(),
            metadata: { orderNumber, serviceType: 'parcel' },
            ipAddress: input.ipAddress,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      const publicEvents: ParcelOrderEventPublic[] = event
        ? [
            {
              id: event._id.toString(),
              fromStatus: null,
              toStatus: 'requested',
              actorRole: ROLES.CUSTOMER,
              reasonCode: null,
              createdAt: event.createdAt.toISOString(),
            },
          ]
        : [];

      return toPublicOrder(created.toObject(), publicEvents);
    });
  }

  async listOrdersForCustomer(customerId: string): Promise<ParcelOrderPublic[]> {
    const customerOid = assertValidObjectId(customerId, 'customerId');
    const docs = await OrderModel.find({ serviceType: 'parcel', customerId: customerOid })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return docs.map((d) => toPublicOrder(d));
  }

  async listOrdersForPartner(partnerId: string): Promise<ParcelOrderPublic[]> {
    const partnerOid = assertValidObjectId(partnerId, 'partnerId');
    const docs = await OrderModel.find({
      serviceType: 'parcel',
      assignedPartnerId: partnerOid,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return docs.map((d) => toPublicOrder(d));
  }

  async listOrdersForOps(status?: ParcelOrderStatus): Promise<ParcelOrderPublic[]> {
    const filter: Record<string, unknown> = { serviceType: 'parcel' };
    if (status) {
      filter['status'] = status;
    }
    const docs = await OrderModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return docs.map((d) => toPublicOrder(d));
  }

  async getOrderById(
    orderId: string,
    actorId: string,
    actorRoles: readonly Role[],
  ): Promise<ParcelOrderPublic> {
    const orderOid = assertValidObjectId(orderId, 'orderId');
    const doc = await OrderModel.findOne({ _id: orderOid, serviceType: 'parcel' }).lean();
    if (!doc) {
      throw new ParcelNotFoundError();
    }

    const isOps = isOpsOrAdmin(actorRoles);
    const isOwner = doc.customerId.toString() === actorId;
    const isAssignedPartner =
      actorRoles.includes(ROLES.PARTNER) &&
      doc.assignedPartnerId?.toString() === actorId;

    if (!isOps && !isOwner && !isAssignedPartner) {
      throw new ParcelForbiddenError();
    }

    const events = await OrderEventModel.find({ orderId: orderOid })
      .sort({ createdAt: 1 })
      .lean();

    const publicEvents: ParcelOrderEventPublic[] = events.map((ev) => ({
      id: ev._id.toString(),
      fromStatus: (ev.fromStatus as ParcelOrderStatus | null) ?? null,
      toStatus: ev.toStatus as ParcelOrderStatus,
      actorRole: ev.actorRole,
      reasonCode: ev.reasonCode ?? null,
      createdAt: ev.createdAt.toISOString(),
    }));

    return toPublicOrder(doc, publicEvents);
  }

  async assignPartner(input: AssignPartnerInput): Promise<ParcelOrderPublic> {
    const orderOid = assertValidObjectId(input.orderId, 'orderId');
    const partnerOid = assertValidObjectId(input.partnerId, 'partnerId');
    const actorOid = assertValidObjectId(input.actorId, 'actorId');

    return withDatabaseTransaction(async (session) => {
      const partnerUser = await UserModel.findById(partnerOid).session(session).lean();
      if (!partnerUser?.isActive) {
        throw new ParcelValidationError('Target partner account is not active');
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
        throw new ParcelValidationError('Target user does not hold the partner role');
      }

      const existingOrder = await OrderModel.findOne({
        _id: orderOid,
        serviceType: 'parcel',
      })
        .session(session)
        .lean();

      if (!existingOrder) {
        throw new ParcelNotFoundError();
      }

      const updatedOrder = await OrderModel.findOneAndUpdate(
        { _id: orderOid, serviceType: 'parcel', status: 'requested' },
        { $set: { status: 'assigned', assignedPartnerId: partnerOid } },
        { new: true, session },
      ).lean();

      if (!updatedOrder) {
        throw new ParcelTransitionError(
          `Cannot assign partner when order status is ${existingOrder.status}`,
        );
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

      await OrderEventModel.create(
        [
          {
            orderId: orderOid,
            fromStatus: 'requested',
            toStatus: 'assigned',
            actorId: actorOid,
            actorRole: input.actorRole,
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
            actorId: actorOid,
            actorRole: input.actorRole,
            action: 'parcel.order_assigned',
            resourceType: 'order',
            resourceId: orderOid.toString(),
            metadata: { partnerId: partnerOid.toString() },
            ipAddress: input.ipAddress,
            requestId: input.requestId,
          },
        ],
        { session },
      );

      return toPublicOrder(updatedOrder);
    });
  }

  async transitionStatus(input: TransitionParcelStatusInput): Promise<ParcelOrderPublic> {
    const orderOid = assertValidObjectId(input.orderId, 'orderId');
    const actorOid = assertValidObjectId(input.actorId, 'actorId');

    return withDatabaseTransaction(async (session) => {
      const existing = await OrderModel.findOne({
        _id: orderOid,
        serviceType: 'parcel',
      })
        .session(session)
        .lean();

      if (!existing) {
        throw new ParcelNotFoundError();
      }

      const currentStatus = existing.status as ParcelOrderStatus;
      const isOps = isOpsOrAdmin(input.actorRoles);
      const isOwner = existing.customerId.toString() === input.actorId;
      const isAssignedPartner =
        input.actorRoles.includes(ROLES.PARTNER) &&
        existing.assignedPartnerId?.toString() === input.actorId;

      if (!isOps && !isOwner && !isAssignedPartner) {
        throw new ParcelForbiddenError();
      }

      const allowedNext = ALLOWED_PARCEL_TRANSITIONS[currentStatus];
      if (!allowedNext.includes(input.targetStatus)) {
        throw new ParcelTransitionError(
          `Invalid transition from ${currentStatus} to ${input.targetStatus}`,
        );
      }

      let actingRole: Role;
      if (isOps && (input.targetStatus === 'cancelled')) {
        if (!input.reasonCode) {
          throw new ParcelValidationError('Operations cancellation requires a reasonCode');
        }
        actingRole = input.actorRoles.includes(ROLES.ADMIN) ? ROLES.ADMIN : ROLES.OPS;
      } else if (
        isAssignedPartner &&
        (input.targetStatus === 'picked_up' || input.targetStatus === 'delivered')
      ) {
        actingRole = ROLES.PARTNER;
      } else if (isOwner && input.targetStatus === 'cancelled' && currentStatus === 'requested') {
        actingRole = ROLES.CUSTOMER;
      } else {
        throw new ParcelForbiddenError(
          'Your role is not permitted to perform this status transition',
        );
      }

      const updated = await OrderModel.findOneAndUpdate(
        { _id: orderOid, serviceType: 'parcel', status: currentStatus },
        { $set: { status: input.targetStatus } },
        { new: true, session },
      ).lean();

      if (!updated) {
        throw new ParcelTransitionError('Order status changed concurrently');
      }

      if (
        input.targetStatus === 'picked_up' ||
        input.targetStatus === 'delivered' ||
        currentStatus === 'assigned'
      ) {
        await PartnerAssignmentModel.updateOne(
          { orderId: orderOid, status: { $in: ['assigned', 'picked_up'] } },
          { $set: { status: input.targetStatus } },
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
            action: 'parcel.status_changed',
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

      return toPublicOrder(updated);
    });
  }
}
