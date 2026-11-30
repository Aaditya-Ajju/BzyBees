import { type FoodOrderPublic, type ParcelOrderPublic, PORTAL_ROLES } from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.js';
import { listPartnerFoodOrders, updateFoodOrderStatus } from '../lib/food-api.js';
import { listPartnerParcelOrders, updateParcelOrderStatus } from '../lib/parcel-api.js';

export function PartnerPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<ParcelOrderPublic[]>([]);
  const [foodOrders, setFoodOrders] = useState<FoodOrderPublic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasPartnerRole = user?.roles.some((r) => PORTAL_ROLES.partner.includes(r)) ?? false;

  const refresh = useCallback(async () => {
    if (!hasPartnerRole) return;
    setLoading(true);
    setError(null);
    try {
      const [parcelList, foodList] = await Promise.all([
        listPartnerParcelOrders(),
        listPartnerFoodOrders(),
      ]);
      setOrders(parcelList);
      setFoodOrders(foodList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assigned deliveries');
    } finally {
      setLoading(false);
    }
  }, [hasPartnerRole]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (authLoading) {
    return <p className="text-sm text-slate-600">Checking session...</p>;
  }

  if (!user) {
    return (
      <SurfaceCard title="Partner Portal">
        <div className="space-y-3 text-sm text-slate-700">
          <StatusBadge status="error" label="401 Unauthenticated" />
          <p>Sign in as a delivery partner to view assigned jobs.</p>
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

  if (!hasPartnerRole) {
    return (
      <SurfaceCard title="Partner Portal">
        <div className="space-y-2 text-sm text-slate-700">
          <StatusBadge status="error" label="403 Forbidden" />
          <p>Your account does not hold the partner role.</p>
        </div>
      </SurfaceCard>
    );
  }

  async function advance(orderId: string, status: 'picked_up' | 'delivered') {
    setError(null);
    try {
      await updateParcelOrderStatus(orderId, { status });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status');
    }
  }

  async function advanceFood(orderId: string, status: 'picked_up' | 'delivered') {
    setError(null);
    try {
      await updateFoodOrderStatus(orderId, { status });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update food delivery status');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Assigned Deliveries</h1>
      {error ? (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <SurfaceCard title="Assigned Parcel Jobs">
        {loading ? (
          <p className="text-sm text-slate-500">Loading assigned jobs...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-slate-500">No parcel deliveries assigned to you.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {orders.map((order) => (
              <li key={order.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{order.orderNumber}</p>
                  <p className="text-xs text-slate-600">
                    {order.pickupAddress.line1} → {order.deliveryAddress.line1}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status="neutral" label={order.status} />
                  {order.status === 'assigned' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void advance(order.id, 'picked_up');
                      }}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Mark Picked Up
                    </button>
                  ) : null}
                  {order.status === 'picked_up' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void advance(order.id, 'delivered');
                      }}
                      className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Mark Delivered
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SurfaceCard>

      <SurfaceCard title="Assigned Food Deliveries">
        {loading ? (
          <p className="text-sm text-slate-500">Loading assigned food deliveries...</p>
        ) : foodOrders.length === 0 ? (
          <p className="text-sm text-slate-500">No food deliveries assigned to you.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {foodOrders.map((order) => (
              <li key={order.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{order.orderNumber}</p>
                  <p className="text-xs text-slate-600">
                    Drop: {order.deliveryAddress.line1}, {order.deliveryAddress.city}
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.items.map((i) => `${String(i.quantity)}x ${i.name}`).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status="neutral" label={order.status} />
                  {order.status === 'ready_for_pickup' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void advanceFood(order.id, 'picked_up');
                      }}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Mark Picked Up
                    </button>
                  ) : null}
                  {order.status === 'picked_up' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void advanceFood(order.id, 'delivered');
                      }}
                      className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Mark Delivered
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
