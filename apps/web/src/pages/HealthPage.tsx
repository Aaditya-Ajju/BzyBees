import type { HealthLiveData, HealthReadyData } from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { useCallback, useEffect, useState } from 'react';
import { fetchHealthLive, fetchHealthReady } from '../lib/health.js';

interface HealthState {
  loading: boolean;
  error: string | null;
  live: HealthLiveData | null;
  ready: HealthReadyData | null;
}

export function HealthPage() {
  const [state, setState] = useState<HealthState>({
    loading: true,
    error: null,
    live: null,
    ready: null,
  });

  const loadHealth = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const [live, readyRes] = await Promise.all([fetchHealthLive(), fetchHealthReady()]);
      setState({
        loading: false,
        error: null,
        live,
        ready: readyRes.data,
      });
    } catch (err) {
      setState({
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to reach API',
        live: null,
        ready: null,
      });
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          API &amp; Database Connectivity
        </h1>
        <button
          type="button"
          onClick={() => {
            void loadHealth();
          }}
          disabled={state.loading}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {state.loading ? 'Checking...' : 'Retry'}
        </button>
      </div>

      {state.error ? (
        <SurfaceCard title="Connection Error">
          <div className="flex items-center gap-3">
            <StatusBadge status="error" label="Unreachable" />
            <p className="text-sm text-rose-700">{state.error}</p>
          </div>
        </SurfaceCard>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <SurfaceCard title="API Liveness">
          {state.loading ? (
            <p className="text-sm text-slate-500">Checking API liveness...</p>
          ) : state.live ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{state.live.service}</span>
              <StatusBadge status="ok" label={state.live.status} />
            </div>
          ) : (
            <StatusBadge status="neutral" label="No data" />
          )}
        </SurfaceCard>

        <SurfaceCard title="MongoDB Replica-Set Readiness">
          {state.loading ? (
            <p className="text-sm text-slate-500">Checking MongoDB readiness...</p>
          ) : state.ready ? (
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Overall</span>
                <StatusBadge
                  status={state.ready.status === 'ready' ? 'ok' : 'degraded'}
                  label={state.ready.status}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">MongoDB</span>
                <StatusBadge
                  status={state.ready.checks.mongodb === 'up' ? 'ok' : 'error'}
                  label={state.ready.checks.mongodb}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Replica Set</span>
                <StatusBadge
                  status={state.ready.checks.replicaSet === 'ready' ? 'ok' : 'degraded'}
                  label={state.ready.checks.replicaSet}
                />
              </div>
            </div>
          ) : (
            <StatusBadge status="neutral" label="No data" />
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
