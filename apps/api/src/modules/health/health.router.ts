import type { HealthLiveData, HealthReadyData } from '@bzybees/contracts/health';
import { checkDatabaseReadiness, type DatabaseReadiness } from '@bzybees/db';
import { Router } from 'express';
import { sendSuccess } from '../../common/envelope.js';

export type ReadinessChecker = () => Promise<DatabaseReadiness>;

export function createHealthRouter(
  checkReadiness: ReadinessChecker = checkDatabaseReadiness,
): Router {
  const router = Router();

  router.get('/live', (req, res) => {
    const payload: HealthLiveData = {
      status: 'ok',
      service: 'bzybees-api',
    };
    sendSuccess(req, res, 200, payload);
  });

  router.get('/ready', (req, res, next) => {
    void (async () => {
      const checks = await checkReadiness();
      const isReady = checks.mongodb === 'up' && checks.replicaSet === 'ready';
      const payload: HealthReadyData = {
        status: isReady ? 'ready' : 'degraded',
        checks,
      };
      sendSuccess(req, res, isReady ? 200 : 503, payload);
    })().catch(next);
  });

  return router;
}
