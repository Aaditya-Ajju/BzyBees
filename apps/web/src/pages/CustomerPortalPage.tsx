import {
  CreateParcelOrderSchema,
  type ParcelOrderPublic,
  PORTAL_ROLES,
} from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.js';
import {
  createParcelOrder,
  listCustomerParcelOrders,
  updateParcelOrderStatus,
} from '../lib/parcel-api.js';

export function CustomerPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<ParcelOrderPublic[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [pickupName, setPickupName] = useState('');
  const [pickupPhone, setPickupPhone] = useState('');
  const [pickupLine1, setPickupLine1] = useState('');
  const [pickupCity, setPickupCity] = useState('Coimbatore');
  const [pickupPincode, setPickupPincode] = useState('');

  const [dropName, setDropName] = useState('');
  const [dropPhone, setDropPhone] = useState('');
  const [dropLine1, setDropLine1] = useState('');
  const [dropCity, setDropCity] = useState('Coimbatore');
  const [dropPincode, setDropPincode] = useState('');

  const [packageDescription, setPackageDescription] = useState('');
  const [isFragile, setIsFragile] = useState(false);

  const hasCustomerRole = user?.roles.some((r) => PORTAL_ROLES.customer.includes(r)) ?? false;

  const refreshOrders = useCallback(async () => {
    if (!hasCustomerRole) return;
    setLoadingOrders(true);
    setError(null);
    try {
      const list = await listCustomerParcelOrders();
      setOrders(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders');
    } finally {
      setLoadingOrders(false);
    }
  }, [hasCustomerRole]);

  useEffect(() => {
    void refreshOrders();
  }, [refreshOrders]);

  if (authLoading) {
    return <p className="text-sm text-slate-600">Checking session...</p>;
  }

  if (!user) {
    return (
      <SurfaceCard title="Customer Portal">
        <div className="space-y-3 text-sm text-slate-700">
          <StatusBadge status="error" label="401 Unauthenticated" />
          <p>Sign in to request and track parcel deliveries.</p>
          <Link
            to="/auth/sign-in"
            className="inline-block rounded-md bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-800"
          >
            Sign in
          </Link>
        </div>
      </SurfaceCard>
    );
  }

  if (!hasCustomerRole) {
    return (
      <SurfaceCard title="Customer Portal">
        <div className="space-y-2 text-sm text-slate-700">
          <StatusBadge status="error" label="403 Forbidden" />
          <p>Your account does not hold the customer role.</p>
        </div>
      </SurfaceCard>
    );
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = CreateParcelOrderSchema.safeParse({
      pickupAddress: {
        contactName: pickupName,
        contactPhone: pickupPhone,
        line1: pickupLine1,
        city: pickupCity,
        pincode: pickupPincode,
      },
      deliveryAddress: {
        contactName: dropName,
        contactPhone: dropPhone,
        line1: dropLine1,
        city: dropCity,
        pincode: dropPincode,
      },
      serviceDetails: {
        packageDescription,
        isFragile,
      },
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check all parcel fields');
      return;
    }

    setSubmitting(true);
    try {
      await createParcelOrder(parsed.data);
      setPackageDescription('');
      await refreshOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit parcel request');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(orderId: string) {
    setError(null);
    try {
      await updateParcelOrderStatus(orderId, { status: 'cancelled' });
      await refreshOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel parcel request');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Parcel Delivery Requests</h1>
        <StatusBadge status="ok" label={user.displayName} />
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <SurfaceCard title="New Parcel Request">
        <form
          onSubmit={(e) => {
            void handleCreate(e);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-800">Pickup Details</h3>
              <input
                aria-label="Pickup contact name"
                placeholder="Contact name"
                required
                value={pickupName}
                onChange={(e) => {
                  setPickupName(e.target.value);
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                aria-label="Pickup contact phone"
                placeholder="+919876543210"
                required
                value={pickupPhone}
                onChange={(e) => {
                  setPickupPhone(e.target.value);
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                aria-label="Pickup address line 1"
                placeholder="Street address"
                required
                value={pickupLine1}
                onChange={(e) => {
                  setPickupLine1(e.target.value);
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Pickup city"
                  placeholder="City"
                  required
                  value={pickupCity}
                  onChange={(e) => {
                    setPickupCity(e.target.value);
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  aria-label="Pickup pincode"
                  placeholder="641001"
                  required
                  value={pickupPincode}
                  onChange={(e) => {
                    setPickupPincode(e.target.value);
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-800">Delivery Details</h3>
              <input
                aria-label="Delivery contact name"
                placeholder="Contact name"
                required
                value={dropName}
                onChange={(e) => {
                  setDropName(e.target.value);
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                aria-label="Delivery contact phone"
                placeholder="+919876543211"
                required
                value={dropPhone}
                onChange={(e) => {
                  setDropPhone(e.target.value);
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                aria-label="Delivery address line 1"
                placeholder="Street address"
                required
                value={dropLine1}
                onChange={(e) => {
                  setDropLine1(e.target.value);
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Delivery city"
                  placeholder="City"
                  required
                  value={dropCity}
                  onChange={(e) => {
                    setDropCity(e.target.value);
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  aria-label="Delivery pincode"
                  placeholder="641002"
                  required
                  value={dropPincode}
                  onChange={(e) => {
                    setDropPincode(e.target.value);
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <input
              aria-label="Package description"
              placeholder="Package description (e.g., Documents envelope)"
              required
              value={packageDescription}
              onChange={(e) => {
                setPackageDescription(e.target.value);
              }}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isFragile}
                onChange={(e) => {
                  setIsFragile(e.target.checked);
                }}
              />
              Fragile item
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Parcel Request'}
          </button>
        </form>
      </SurfaceCard>

      <SurfaceCard title="Your Parcel Requests">
        {loadingOrders ? (
          <p className="text-sm text-slate-500">Loading requests...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-slate-500">No parcel requests yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {orders.map((order) => (
              <li key={order.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">
                    {order.orderNumber} — {order.serviceDetails.packageDescription}
                  </p>
                  <p className="text-xs text-slate-600">
                    {order.pickupAddress.city} ({order.pickupAddress.pincode}) →{' '}
                    {order.deliveryAddress.city} ({order.deliveryAddress.pincode})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge
                    status={order.status === 'delivered' ? 'ok' : 'neutral'}
                    label={order.status}
                  />
                  {order.status === 'requested' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void handleCancel(order.id);
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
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
