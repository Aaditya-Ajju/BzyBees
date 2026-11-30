import {
  type AssignFoodPartnerRequest,
  AssignFoodPartnerSchema,
  type CreateFoodOrderRequest,
  CreateFoodOrderSchema,
  FoodOrderStatusSchema,
  type UpdateFoodStatusRequest,
  UpdateFoodStatusSchema,
} from '@bzybees/contracts/food';
import { ROLES } from '@bzybees/contracts/roles';
import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import type { ApiConfig } from '../../common/env.js';
import { sendError, sendSuccess } from '../../common/envelope.js';
import { validateBody, validateQuery } from '../../common/validate.js';
import { createRequireAuth, requireRoles } from '../identity/auth.middleware.js';
import type { IdentityRepository } from '../identity/identity.repository.js';
import {
  FoodForbiddenError,
  FoodNotFoundError,
  FoodTransitionError,
  FoodValidationError,
  type MongooseFoodRepository,
} from './food.repository.js';

const FoodPaginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().trim().min(1).max(512).optional(),
});

const OpsFoodOrdersQuerySchema = FoodPaginationQuerySchema.extend({
  status: FoodOrderStatusSchema.optional(),
});

function toPaginationInput(query: z.infer<typeof FoodPaginationQuerySchema>) {
  return {
    ...(query.limit !== undefined ? { limit: query.limit } : {}),
    ...(query.cursor !== undefined ? { cursor: query.cursor } : {}),
  };
}

function getStringParam(req: Request, key: string): string {
  const raw = req.params[key];
  return typeof raw === 'string' ? raw : '';
}

function shouldIncludeTestSeeds(req: Request, config: ApiConfig): boolean {
  return config.nodeEnv !== 'production' && req.header('x-allow-test-seeds') === '1';
}

function handleFoodError(req: Request, res: Response, err: unknown): boolean {
  if (err instanceof FoodNotFoundError) {
    sendError(req, res, 404, 'NOT_FOUND', err.message);
    return true;
  }
  if (err instanceof FoodForbiddenError) {
    sendError(req, res, 403, 'FORBIDDEN', err.message);
    return true;
  }
  if (err instanceof FoodTransitionError) {
    sendError(req, res, 409, 'INVALID_STATUS_TRANSITION', err.message);
    return true;
  }
  if (err instanceof FoodValidationError) {
    sendError(req, res, 400, 'VALIDATION_ERROR', err.message);
    return true;
  }
  return false;
}

export function createFoodRouter(
  foodRepo: MongooseFoodRepository,
  identityRepo: IdentityRepository,
  config: ApiConfig,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(identityRepo);

  router.get('/vendors', validateQuery(FoodPaginationQuerySchema), (req, res, next) => {
    void (async () => {
      const query = req.query as z.infer<typeof FoodPaginationQuerySchema>;
      const result = await foodRepo.listVendors(
        shouldIncludeTestSeeds(req, config),
        toPaginationInput(query),
      );
      sendSuccess(req, res, 200, result);
    })().catch((err: unknown) => {
      if (!handleFoodError(req, res, err)) {
        next(err);
      }
    });
  });

  router.get(
    '/vendors/:vendorId/menu',
    validateQuery(FoodPaginationQuerySchema),
    (req, res, next) => {
      void (async () => {
        const vendorId = getStringParam(req, 'vendorId');
        const query = req.query as z.infer<typeof FoodPaginationQuerySchema>;
        const result = await foodRepo.getVendorMenu(
          vendorId,
          shouldIncludeTestSeeds(req, config),
          toPaginationInput(query),
        );
        sendSuccess(req, res, 200, result);
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.post(
    '/orders',
    requireAuth,
    requireRoles(ROLES.CUSTOMER),
    validateBody(CreateFoodOrderSchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const body = req.body as CreateFoodOrderRequest;
        const order = await foodRepo.createFoodOrder({
          customerId: req.auth.userId,
          vendorId: body.vendorId,
          deliveryAddress: body.deliveryAddress,
          items: body.items,
          ...(body.specialInstructions !== undefined
            ? { specialInstructions: body.specialInstructions }
            : {}),
          allowTestSeeds: shouldIncludeTestSeeds(req, config),
          ipAddress: req.ip ?? '',
          requestId: req.requestId,
        });
        sendSuccess(req, res, 201, { order });
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get(
    '/orders',
    requireAuth,
    requireRoles(ROLES.CUSTOMER),
    validateQuery(FoodPaginationQuerySchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const query = req.query as z.infer<typeof FoodPaginationQuerySchema>;
        const result = await foodRepo.listOrdersForCustomer(
          req.auth.userId,
          toPaginationInput(query),
        );
        sendSuccess(req, res, 200, result);
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get(
    '/orders/:orderId',
    requireAuth,
    requireRoles(ROLES.CUSTOMER, ROLES.VENDOR, ROLES.PARTNER, ROLES.OPS, ROLES.ADMIN),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const orderId = getStringParam(req, 'orderId');
        const order = await foodRepo.getOrderById(orderId, req.auth.userId, req.auth.user.roles);
        sendSuccess(req, res, 200, { order });
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.patch(
    '/orders/:orderId/status',
    requireAuth,
    requireRoles(ROLES.CUSTOMER, ROLES.VENDOR, ROLES.PARTNER, ROLES.OPS, ROLES.ADMIN),
    validateBody(UpdateFoodStatusSchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const body = req.body as UpdateFoodStatusRequest;
        const orderId = getStringParam(req, 'orderId');
        const order = await foodRepo.transitionStatus({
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
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get(
    '/vendor/orders',
    requireAuth,
    requireRoles(ROLES.VENDOR),
    validateQuery(FoodPaginationQuerySchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const query = req.query as z.infer<typeof FoodPaginationQuerySchema>;
        const result = await foodRepo.listOrdersForVendor(
          req.auth.userId,
          toPaginationInput(query),
        );
        sendSuccess(req, res, 200, result);
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get(
    '/partner/orders',
    requireAuth,
    requireRoles(ROLES.PARTNER),
    validateQuery(FoodPaginationQuerySchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const query = req.query as z.infer<typeof FoodPaginationQuerySchema>;
        const result = await foodRepo.listOrdersForPartner(
          req.auth.userId,
          toPaginationInput(query),
        );
        sendSuccess(req, res, 200, result);
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.get(
    '/ops/orders',
    requireAuth,
    requireRoles(ROLES.OPS, ROLES.ADMIN),
    validateQuery(OpsFoodOrdersQuerySchema),
    (req, res, next) => {
      void (async () => {
        const query = req.query as z.infer<typeof OpsFoodOrdersQuerySchema>;
        const result = await foodRepo.listOrdersForOps(query.status, toPaginationInput(query));
        sendSuccess(req, res, 200, result);
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  router.post(
    '/ops/orders/:orderId/assign',
    requireAuth,
    requireRoles(ROLES.OPS, ROLES.ADMIN),
    validateBody(AssignFoodPartnerSchema),
    (req, res, next) => {
      void (async () => {
        if (!req.auth) {
          sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
          return;
        }
        const body = req.body as AssignFoodPartnerRequest;
        const orderId = getStringParam(req, 'orderId');
        const actorRole = req.auth.user.roles.includes(ROLES.ADMIN) ? ROLES.ADMIN : ROLES.OPS;
        const order = await foodRepo.assignPartner({
          orderId,
          partnerId: body.partnerId,
          actorId: req.auth.userId,
          actorRole,
          ipAddress: req.ip ?? '',
          requestId: req.requestId,
        });
        sendSuccess(req, res, 200, { order });
      })().catch((err: unknown) => {
        if (!handleFoodError(req, res, err)) {
          next(err);
        }
      });
    },
  );

  return router;
}
