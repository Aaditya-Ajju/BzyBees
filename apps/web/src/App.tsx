import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth-context.js';
import { CustomerPortalPage } from './pages/CustomerPortalPage.js';
import { FoodBrowsePage } from './pages/FoodBrowsePage.js';
import { HealthPage } from './pages/HealthPage.js';
import { HomePage } from './pages/HomePage.js';
import { OpsPortalPage } from './pages/OpsPortalPage.js';
import { PartnerPortalPage } from './pages/PartnerPortalPage.js';
import { SignInPage } from './pages/SignInPage.js';
import { SignUpPage } from './pages/SignUpPage.js';
import { VendorPortalPage } from './pages/VendorPortalPage.js';

function Header() {
  const { user, signOut } = useAuth();

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-base font-bold text-slate-900">
          BzyBees
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-4 text-sm">
          <Link to="/" className="text-slate-600 hover:text-slate-900">
            Home
          </Link>
          <Link to="/food" className="text-slate-600 hover:text-slate-900">
            Food
          </Link>
          <Link to="/health" className="text-slate-600 hover:text-slate-900">
            Health
          </Link>
          {user ? (
            <>
              <Link to="/app" className="text-slate-600 hover:text-slate-900">
                Account
              </Link>
              <button
                type="button"
                onClick={() => {
                  void signOut();
                }}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-slate-700 hover:bg-slate-50"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/auth/sign-in"
              className="rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-slate-50">
          <Header />
          <main className="mx-auto max-w-5xl px-4 py-8">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/food" element={<FoodBrowsePage />} />
              <Route path="/health" element={<HealthPage />} />
              <Route path="/auth/sign-in" element={<SignInPage />} />
              <Route path="/auth/sign-up" element={<SignUpPage />} />
              <Route path="/app" element={<CustomerPortalPage />} />
              <Route path="/vendor" element={<VendorPortalPage />} />
              <Route path="/partner" element={<PartnerPortalPage />} />
              <Route path="/ops" element={<OpsPortalPage />} />
            </Routes>
          </main>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
