import { type FoodOrderPublic, type ParcelOrderPublic, ROLES } from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.js';
import {
  assignFoodPartner,
  listOpsFoodOrders,
  updateFoodOrderStatus,
} from '../lib/food-api.js';
import {
  assignParcelPartner,
  listOpsParcelOrders,
  updateParcelOrderStatus,
} from '../lib/parcel-api.js';

export function OpsPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<ParcelOrderPublic[]>([]);
  const [foodOrders, setFoodOrders] = useState<FoodOrderPublic[]>([]);
  const [partnerIds, setPartnerIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasOpsRole =
    user?.roles.some((r) => r === ROLES.OPS || r === ROLES.ADMIN) ?? false;

  const refresh = useCallback(async () => {
    if (!hasOpsRole) return;
    setLoading(true);
    setError(null);
    try {
      const [parcelList, foodList] = await Promise.all([
        listOpsParcelOrders(),
        listOpsFoodOrders(),
      ]);
      setOrders(parcelList);
      setFoodOrders(foodList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ops queue');
    } finally {
      setLoading(false);
    }
  }, [hasOpsRole]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (authLoading) {
    return <p className="text-sm text-slate-600">Checking session...</p>;
  }

  if (!user) {
    return (
      <SurfaceCard title="Operations Portal">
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

  if (!hasOpsRole) {
    return (
      <SurfaceCard title="Operations Portal">
        <div className="space-y-2 text-sm text-slate-700">
          <StatusBadge status="error" label="403 Forbidden" />
          <p>Your account does not hold ops or admin permissions.</p>
        </div>
      </SurfaceCard>
    );
  }

  async function handleAssign(orderId: string) {
    const partnerId = partnerIds[orderId]?.trim() ?? '';
    if (!partnerId) {
      setError('Enter a partner user ID to assign');
      return;
    }
    setError(null);
    try {
      await assignParcelPartner(orderId, { partnerId });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed');
    }
  }

  async function handleOpsCancel(orderId: string) {
    setError(null);
    try {
      await updateParcelOrderStatus(orderId, {
        status: 'cancelled',
        reasonCode: 'ops_manual_cancel',
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancel failed');
    }
  }

  async function handleFoodAssign(orderId: string) {
    const partnerId = partnerIds[orderId]?.trim() ?? '';
    if (!partnerId) {
      setError('Enter a partner user ID to assign');
      return;
    }
    setError(null);
    try {
      await assignFoodPartner(orderId, { partnerId });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Food partner assignment failed');
    }
  }

  async function handleFoodException(
    orderId: string,
    status: 'vendor_timeout' | 'cancelled',
  ) {
    setError(null);
    try {
      await updateFoodOrderStatus(orderId, {
        status,
        reasonCode: status === 'vendor_timeout' ? 'ops_vendor_timeout' : 'ops_manual_cancel',
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Food status override failed');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Operations Queue</h1>
      {error ? (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <SurfaceCard title="Parcel Requests">
        {loading ? (
          <p className="text-sm text-slate-500">Loading queue...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-slate-500">No parcel orders found.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {orders.map((order) => (
              <li key={order.id} className="space-y-2 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-900">
                    {order.orderNumber} — {order.serviceDetails.packageDescription}
                  </span>
                  <StatusBadge status="neutral" label={order.status} />
                </div>
                {order.status === 'requested' ? (
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={`Partner ID for ${order.orderNumber}`}
                      placeholder="Partner user ID"
                      value={partnerIds[order.id] ?? ''}
                      onChange={(e) => {
                        setPartnerIds((prev) => ({ ...prev, [order.id]: e.target.value }));
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void handleAssign(order.id);
                      }}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Assign Partner
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleOpsCancel(order.id);
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SurfaceCard>

      <SurfaceCard title="Food Orders">
        {loading ? (
          <p className="text-sm text-slate-500">Loading food queue...</p>
        ) : foodOrders.length === 0 ? (
          <p className="text-sm text-slate-500">No food orders found.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {foodOrders.map((order) => (
              <li key={order.id} className="space-y-2 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-900">{order.orderNumber}</span>
                  <StatusBadge status="neutral" label={order.status} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!order.assignedPartnerId &&
                  ['placed', 'vendor_accepted', 'preparing', 'ready_for_pickup'].includes(
                    order.status,
                  ) ? (
                    <>
                      <input
                        aria-label={`Partner ID for ${order.orderNumber}`}
                        placeholder="Partner user ID"
                        value={partnerIds[order.id] ?? ''}
                        onChange={(e) => {
                          setPartnerIds((prev) => ({ ...prev, [order.id]: e.target.value }));
                        }}
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void handleFoodAssign(order.id);
                        }}
                        className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Assign Partner
                      </button>
                    </>
                  ) : null}
                  {order.status === 'placed' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void handleFoodException(order.id, 'vendor_timeout');
                      }}
                      className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-800"
                    >
                      Mark Timeout
                    </button>
                  ) : null}
                  {['placed', 'vendor_accepted', 'preparing', 'ready_for_pickup'].includes(
                    order.status,
                  ) ? (
                    <button
                      type="button"
                      onClick={() => {
                        void handleFoodException(order.id, 'cancelled');
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
                    >
                      Cancel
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
