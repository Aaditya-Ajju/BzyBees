import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { type ApiConfig, loadApiConfig, parseCorsOrigins } from './common/env.js';
import { errorHandler, notFoundHandler } from './common/error-handler.js';
import { logger } from './common/logger.js';
import { requestIdMiddleware } from './common/request-id.js';
import { MongooseFoodRepository } from './modules/food/food.repository.js';
import { createFoodRouter } from './modules/food/food.router.js';
import { createHealthRouter, type ReadinessChecker } from './modules/health/health.router.js';
import { createAuthRouter } from './modules/identity/auth.router.js';
import { createCsrfProtection } from './modules/identity/csrf.middleware.js';
import {
  type IdentityRepository,
  MongooseIdentityRepository,
} from './modules/identity/identity.repository.js';
import {
  MongooseParcelRepository,
  type ParcelRepository,
} from './modules/parcel/parcel.repository.js';
import { createParcelRouter } from './modules/parcel/parcel.router.js';

export { parseCorsOrigins };

export interface CreateAppOptions {
  config?: ApiConfig;
  corsOrigins?: string[];
  enableHttpLogging?: boolean;
  checkReadiness?: ReadinessChecker;
  identityRepo?: IdentityRepository;
  parcelRepo?: ParcelRepository;
  authRateLimitMax?: number;
  authRateLimitWindowMs?: number;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const config = options.config ?? loadApiConfig();
  const allowedOrigins = options.corsOrigins ?? config.corsOrigins;
  const identityRepo = options.identityRepo ?? new MongooseIdentityRepository();
  const parcelRepo = options.parcelRepo ?? new MongooseParcelRepository();
  const foodRepo = new MongooseFoodRepository();

  app.disable('x-powered-by');
  if (config.trustProxy > 0) {
    app.set('trust proxy', config.trustProxy);
  }
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestIdMiddleware);

  if (options.enableHttpLogging ?? config.nodeEnv !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => req.requestId,
      }),
    );
  }

  app.use('/api/v1/health', createHealthRouter(options.checkReadiness));
  app.use('/api/v1', createCsrfProtection(allowedOrigins, config.csrfSecret));
  app.use(
    '/api/v1/auth',
    createAuthRouter({
      repo: identityRepo,
      config,
      ...(options.authRateLimitMax !== undefined
        ? { authRateLimitMax: options.authRateLimitMax }
        : {}),
      ...(options.authRateLimitWindowMs !== undefined
        ? { authRateLimitWindowMs: options.authRateLimitWindowMs }
        : {}),
    }),
  );
  app.use('/api/v1/parcel', createParcelRouter(parcelRepo, identityRepo));
  app.use('/api/v1/food', createFoodRouter(foodRepo, identityRepo, config));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
