import { type FoodOrderPublic, PORTAL_ROLES } from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.js';
import { listVendorFoodOrders, updateFoodOrderStatus } from '../lib/food-api.js';

export function VendorPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<FoodOrderPublic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasVendorRole = user?.roles.some((r) => PORTAL_ROLES.vendor.includes(r)) ?? false;

  const refresh = useCallback(async () => {
    if (!hasVendorRole) return;
    setLoading(true);
    setError(null);
    try {
      setOrders(await listVendorFoodOrders());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load restaurant orders');
    } finally {
      setLoading(false);
    }
  }, [hasVendorRole]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (authLoading) {
    return <p className="text-sm text-slate-600">Checking session...</p>;
  }

  if (!user) {
    return (
      <SurfaceCard title="Restaurant Portal">
        <div className="space-y-3 text-sm text-slate-700">
          <StatusBadge status="error" label="401 Unauthenticated" />
          <Link
            to="/auth/sign-in"
            className="inline-block rounded-md bg-slate-900 px-4 py-2 font-medium text-white"
          >
            Sign in
          </Link>
        </div>
      </SurfaceCard>
    );
  }

  if (!hasVendorRole) {
    return (
      <SurfaceCard title="Restaurant Portal">
        <div className="space-y-2 text-sm text-slate-700">
          <StatusBadge status="error" label="403 Forbidden" />
          <p>Your account does not hold the vendor role.</p>
        </div>
      </SurfaceCard>
    );
  }

  async function handleAction(
    orderId: string,
    status: 'vendor_accepted' | 'vendor_rejected' | 'preparing' | 'ready_for_pickup',
  ) {
    setError(null);
    try {
      await updateFoodOrderStatus(orderId, { status });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Restaurant Kitchen Queue</h1>
      {error ? (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <SurfaceCard title="Incoming Restaurant Orders">
        {loading ? (
          <p className="text-sm text-slate-500">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-slate-500">No incoming orders for your restaurant.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {orders.map((order) => (
              <li key={order.id} className="space-y-2 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-900">{order.orderNumber}</span>
                  <StatusBadge status="neutral" label={order.status} />
                </div>
                <p className="text-xs text-slate-600">
                  {order.items.map((i) => `${String(i.quantity)}x ${i.name}`).join(', ')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {order.status === 'placed' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void handleAction(order.id, 'vendor_accepted');
                        }}
                        className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleAction(order.id, 'vendor_rejected');
                        }}
                        className="rounded border border-rose-300 px-2.5 py-1 text-xs text-rose-700"
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                  {order.status === 'vendor_accepted' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void handleAction(order.id, 'preparing');
                      }}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Start Preparing
                    </button>
                  ) : null}
                  {order.status === 'preparing' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void handleAction(order.id, 'ready_for_pickup');
                      }}
                      className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Ready for Pickup
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SurfaceCard>
    </div>
  );
}
