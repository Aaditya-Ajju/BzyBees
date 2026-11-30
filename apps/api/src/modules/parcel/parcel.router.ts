import {
  type AssignParcelPartnerRequest,
  AssignParcelPartnerSchema,
  type CreateParcelOrderRequest,
  CreateParcelOrderSchema,
  ParcelOrderStatusSchema,
  type UpdateParcelStatusRequest,
  UpdateParcelStatusSchema,
} from '@bzybees/contracts/parcel';
import { ROLES } from '@bzybees/contracts/roles';
import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import { sendError, sendSuccess } from '../../common/envelope.js';
import { validateBody, validateQuery } from '../../common/validate.js';
import { createRequireAuth, requireRoles } from '../identity/auth.middleware.js';
import type { IdentityRepository } from '../identity/identity.repository.js';
import {
  ParcelForbiddenError,
  ParcelNotFoundError,
  type ParcelRepository,
  ParcelTransitionError,
  ParcelValidationError,
} from './parcel.repository.js';

const OpsOrdersQuerySchema = z.object({
  status: ParcelOrderStatusSchema.optional(),
});

function getParamOrderId(req: Request): string {
  const raw = req.params['orderId'];
  return typeof raw === 'string' ? raw : '';
}

function handleParcelError(req: Request, res: Response, err: unknown): boolean {
  if (err instanceof ParcelNotFoundError) {
    sendError(req, res, 404, 'ORDER_NOT_FOUND', err.message);
    return true;
  }
  if (err instanceof ParcelForbiddenError) {
    sendError(req, res, 403, 'FORBIDDEN', err.message);
    return true;
  }
  if (err instanceof ParcelTransitionError) {
    sendError(req, res, 409, 'INVALID_STATUS_TRANSITION', err.message);
    return true;
  }
  if (err instanceof ParcelValidationError) {
    sendError(req, res, 400, 'VALIDATION_ERROR', err.message);
    return true;
  }
  return false;
}

export function createParcelRouter(
  parcelRepo: ParcelRepository,
  identityRepo: IdentityRepository,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(identityRepo);

  router.post(
    '/orders',
    requireAuth,
    requireRoles(ROLES.CUSTOMER),
    validateBody(CreateParcelOrderSchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const body = req.body as CreateParcelOrderRequest;
        const order = await parcelRepo.createOrder({
          customerId: req.auth.userId,
          pickupAddress: body.pickupAddress,
          deliveryAddress: body.deliveryAddress,
          serviceDetails: body.serviceDetails,
          ...(body.specialInstructions !== undefined
            ? { specialInstructions: body.specialInstructions }
            : {}),
          ipAddress: req.ip ?? '',
          requestId: req.requestId,
        });
        sendSuccess(req, res, 201, { order });
      })().catch((err: unknown) => {
        if (!handleParcelError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get('/orders', requireAuth, requireRoles(ROLES.CUSTOMER), (req, res, next) => {
    void (async () => {
      if (!req.auth) {
        sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
        return;
      }
      const orders = await parcelRepo.listOrdersForCustomer(req.auth.userId);
      sendSuccess(req, res, 200, { orders });
    })().catch((err: unknown) => {
      if (!handleParcelError(req, res, err)) {
        next(err);
      }
    });
  });

  router.get(
    '/orders/:orderId',
    requireAuth,
    requireRoles(ROLES.CUSTOMER, ROLES.PARTNER, ROLES.OPS, ROLES.ADMIN),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const orderId = getParamOrderId(req);
        const order = await parcelRepo.getOrderById(
          orderId,
          req.auth.userId,
          req.auth.user.roles,
        );
        sendSuccess(req, res, 200, { order });
      })().catch((err: unknown) => {
        if (!handleParcelError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.patch(
    '/orders/:orderId/status',
    requireAuth,
    requireRoles(ROLES.CUSTOMER, ROLES.PARTNER, ROLES.OPS, ROLES.ADMIN),
    validateBody(UpdateParcelStatusSchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const body = req.body as UpdateParcelStatusRequest;
        const orderId = getParamOrderId(req);
        const order = await parcelRepo.transitionStatus({
          orderId,
          targetStatus: body.status,
          actorId: req.auth.userId,
          actorRoles: req.auth.user.roles,
          ...(body.reasonCode !== undefined ? { reasonCode: body.reasonCode } : {}),
          ...(body.note !== undefined ? { note: body.note } : {}),
          ipAddress: req.ip ?? '',
          requestId: req.requestId,
        });
        sendSuccess(req, res, 200, { order });
      })().catch((err: unknown) => {
        if (!handleParcelError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get(
    '/ops/orders',
    requireAuth,
    requireRoles(ROLES.OPS, ROLES.ADMIN),
    validateQuery(OpsOrdersQuerySchema),
    (req, res, next) => {
      void (async () => {
        const query = req.query as z.infer<typeof OpsOrdersQuerySchema>;
        const orders = await parcelRepo.listOrdersForOps(query.status);
        sendSuccess(req, res, 200, { orders });
      })().catch((err: unknown) => {
        if (!handleParcelError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.post(
    '/ops/orders/:orderId/assign',
    requireAuth,
    requireRoles(ROLES.OPS, ROLES.ADMIN),
    validateBody(AssignParcelPartnerSchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const body = req.body as AssignParcelPartnerRequest;
        const orderId = getParamOrderId(req);
        const actorRole = req.auth.user.roles.includes(ROLES.ADMIN) ? ROLES.ADMIN : ROLES.OPS;
        const order = await parcelRepo.assignPartner({
          orderId,
          partnerId: body.partnerId,
          actorId: req.auth.userId,
          actorRole,
          ipAddress: req.ip ?? '',
          requestId: req.requestId,
        });
        sendSuccess(req, res, 200, { order });
      })().catch((err: unknown) => {
        if (!handleParcelError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get('/partner/orders', requireAuth, requireRoles(ROLES.PARTNER), (req, res, next) => {
    void (async () => {
      if (!req.auth) {
        sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
        return;
      }
      const orders = await parcelRepo.listOrdersForPartner(req.auth.userId);
      sendSuccess(req, res, 200, { orders });
    })().catch((err: unknown) => {
      if (!handleParcelError(req, res, err)) {
        next(err);
      }
    });
  });

  return router;
}
