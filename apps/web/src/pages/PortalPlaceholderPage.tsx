import type { Role } from '@bzybees/contracts';
import { StatusBadge, SurfaceCard } from '@bzybees/ui';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.js';

interface PortalPlaceholderPageProps {
  title: string;
  requiredRoles: readonly Role[];
}

export function PortalPlaceholderPage({ title, requiredRoles }: PortalPlaceholderPageProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="text-sm text-slate-600">Checking session...</p>;
  }

  if (!user) {
    return (
      <SurfaceCard title={title}>
        <div className="space-y-3 text-sm text-slate-700">
          <StatusBadge status="error" label="401 Unauthenticated" />
          <p>You must sign in to access this area.</p>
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

  const permitted = user.roles.some((role) => requiredRoles.includes(role));
  if (!permitted) {
    return (
      <SurfaceCard title={title}>
        <div className="space-y-2 text-sm text-slate-700">
          <StatusBadge status="error" label="403 Forbidden" />
          <p>Your account does not have permission to access this portal.</p>
        </div>
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard title={title}>
      <div className="space-y-2 text-sm text-slate-700">
        <StatusBadge status="ok" label="Authorized" />
        <p>
          Signed in as <span className="font-medium">{user.displayName}</span> (
          {user.roles.join(', ')}).
        </p>
      </div>
    </SurfaceCard>
  );
}
