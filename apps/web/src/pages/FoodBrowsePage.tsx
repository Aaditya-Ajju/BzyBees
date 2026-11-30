import {
  CreateFoodOrderSchema,
  type FoodOrderPublic,
  type MenuItemPublic,
  PORTAL_ROLES,
  type VendorPublic,
} from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.js';
import {
  createFoodOrder,
  getVendorMenu,
  listCustomerFoodOrders,
  listVendors,
  updateFoodOrderStatus,
} from '../lib/food-api.js';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

export function FoodBrowsePage() {
  const { user } = useAuth();
  const [vendors, setVendors] = useState<VendorPublic[]>([]);
  const [selectedVendor, setSelectedVendor] = useState<VendorPublic | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemPublic[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<FoodOrderPublic[]>([]);

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Coimbatore');
  const [pincode, setPincode] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCustomer = user?.roles.some((r) => PORTAL_ROLES.customer.includes(r)) ?? false;

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const vendorList = await listVendors();
      setVendors(vendorList);
      if (isCustomer) {
        setOrders(await listCustomerFoodOrders());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load restaurants');
    } finally {
      setLoading(false);
    }
  }, [isCustomer]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  async function selectVendor(vendor: VendorPublic) {
    setError(null);
    setCart({});
    try {
      const data = await getVendorMenu(vendor.id);
      setSelectedVendor(data.vendor);
      setMenuItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load menu');
    }
  }

  function updateQty(itemId: string, delta: number) {
    setCart((prev) => {
      const next = (prev[itemId] ?? 0) + delta;
      if (next <= 0) {
        return Object.fromEntries(Object.entries(prev).filter(([key]) => key !== itemId));
      }
      return { ...prev, [itemId]: Math.min(20, next) };
    });
  }

  const cartItems = Object.entries(cart)
    .map(([menuItemId, quantity]) => {
      const item = menuItems.find((m) => m.id === menuItemId);
      return item ? { item, quantity } : null;
    })
    .filter((x): x is { item: MenuItemPublic; quantity: number } => x !== null);

  const estimatedSubtotal = cartItems.reduce(
    (sum, entry) => sum + entry.item.priceMinor * entry.quantity,
    0,
  );

  async function handleCheckout(event: FormEvent) {
    event.preventDefault();
    if (!selectedVendor || cartItems.length === 0) {
      setError('Select a restaurant and add at least one item');
      return;
    }

    const parsed = CreateFoodOrderSchema.safeParse({
      vendorId: selectedVendor.id,
      deliveryAddress: {
        contactName,
        contactPhone,
        line1,
        city,
        pincode,
      },
      items: cartItems.map((c) => ({ menuItemId: c.item.id, quantity: c.quantity })),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your delivery details');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await createFoodOrder(parsed.data);
      setCart({});
      setOrders(await listCustomerFoodOrders());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(orderId: string) {
    setError(null);
    try {
      await updateFoodOrderStatus(orderId, { status: 'cancelled' });
      setOrders(await listCustomerFoodOrders());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel order');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Food Delivery</h1>
        <StatusBadge status="neutral" label="Single-restaurant cart · Dev MVP" />
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <SurfaceCard title="Restaurants">
        {loading ? (
          <p className="text-sm text-slate-500">Loading restaurants...</p>
        ) : vendors.length === 0 ? (
          <p className="text-sm text-slate-500">
            No active public restaurants are listed yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {vendors.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  void selectVendor(v);
                }}
                className="rounded-md border border-slate-200 p-3 text-left hover:bg-slate-50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-900">{v.name}</span>
                  <StatusBadge
                    status={v.acceptingOrders ? 'ok' : 'degraded'}
                    label={v.acceptingOrders ? 'Open' : 'Paused'}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {v.city} ({v.pincode}) · {v.cuisineTypes.join(', ')}
                </p>
              </button>
            ))}
          </div>
        )}
      </SurfaceCard>

      {selectedVendor ? (
        <SurfaceCard title={`Menu — ${selectedVendor.name}`}>
          {menuItems.length === 0 ? (
            <p className="text-sm text-slate-500">No available items on this menu.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {menuItems.map((item) => (
                <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.name} ({formatInr(item.priceMinor)})
                    </p>
                    <p className="text-xs text-slate-500">{item.categoryName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateQty(item.id, -1);
                      }}
                      className="rounded border border-slate-300 px-2 py-0.5 text-xs"
                    >
                      -
                    </button>
                    <span className="w-5 text-center text-xs">{cart[item.id] ?? 0}</span>
                    <button
                      type="button"
                      onClick={() => {
                        updateQty(item.id, 1);
                      }}
                      className="rounded border border-slate-300 px-2 py-0.5 text-xs"
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {cartItems.length > 0 ? (
            <form
              onSubmit={(e) => {
                void handleCheckout(e);
              }}
              className="mt-4 space-y-3 border-t border-slate-200 pt-4"
            >
              <p className="text-sm font-medium text-slate-900">
                Item subtotal: {formatInr(estimatedSubtotal)} (Payment not required in Dev MVP)
              </p>
              {!isCustomer ? (
                <p className="text-sm text-slate-600">
                  <Link to="/auth/sign-in" className="underline">
                    Sign in as a customer
                  </Link>{' '}
                  to place this order.
                </p>
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      aria-label="Delivery contact name"
                      placeholder="Contact name"
                      required
                      value={contactName}
                      onChange={(e) => {
                        setContactName(e.target.value);
                      }}
                      className="rounded border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      aria-label="Delivery contact phone"
                      placeholder="+919876543210"
                      required
                      value={contactPhone}
                      onChange={(e) => {
                        setContactPhone(e.target.value);
                      }}
                      className="rounded border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      aria-label="Delivery address"
                      placeholder="Street address"
                      required
                      value={line1}
                      onChange={(e) => {
                        setLine1(e.target.value);
                      }}
                      className="rounded border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
                    />
                    <input
                      aria-label="Delivery city"
                      placeholder="City"
                      required
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                      }}
                      className="rounded border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      aria-label="Delivery pincode"
                      placeholder="641001"
                      required
                      value={pincode}
                      onChange={(e) => {
                        setPincode(e.target.value);
                      }}
                      className="rounded border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {submitting ? 'Placing order...' : 'Place Food Order'}
                  </button>
                </>
              )}
            </form>
          ) : null}
        </SurfaceCard>
      ) : null}

      {isCustomer ? (
        <SurfaceCard title="Your Food Orders">
          {orders.length === 0 ? (
            <p className="text-sm text-slate-500">No food orders yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {orders.map((order) => (
                <li key={order.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {order.orderNumber} · {formatInr(order.priceSnapshot.totalMinor)}
                    </p>
                    <p className="text-xs text-slate-600">
                      {order.items.map((i) => `${String(i.quantity)}x ${i.name}`).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status="neutral" label={order.status} />
                    {order.status === 'placed' ? (
                      <button
                        type="button"
                        onClick={() => {
                          void handleCancel(order.id);
                        }}
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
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
      ) : null}
    </div>
  );
}
