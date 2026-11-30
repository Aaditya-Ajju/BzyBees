import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <StatusBadge status="neutral" label="Development Foundation" />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          BzyBees Local Delivery Platform
        </h1>
        <p className="max-w-2xl text-sm text-slate-600">
          Targeting Coimbatore and Tiruppur, India. Initial MVP scope covers Parcel Delivery and
          Food Delivery.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SurfaceCard title="Parcel Delivery (MVP)">
          <p className="text-sm text-slate-600">
            Point-to-point local parcel pickup and drop-off. Service workflows will be added in
            Phase 3.
          </p>
        </SurfaceCard>
        <SurfaceCard title="Food Delivery (MVP)">
          <p className="text-sm text-slate-600">
            Operations-coordinated restaurant ordering and delivery. Service workflows will be
            added in Phase 4.
          </p>
        </SurfaceCard>
      </div>

      <div>
        <Link
          to="/health"
          className="inline-flex items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Check API &amp; MongoDB Connectivity
        </Link>
      </div>
    </div>
  );
}
