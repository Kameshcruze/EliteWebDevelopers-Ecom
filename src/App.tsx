import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { AlertCircle } from 'lucide-react';
import { canAccessAdminSection, getSetupRouteDecision } from './lib/commerce';

// Storefront Pages
import { HomePage } from './pages/storefront/HomePage';
import { ShopPage } from './pages/storefront/ShopPage';
import { SearchPage } from './pages/storefront/SearchPage';
import { ProductPage } from './pages/storefront/ProductPage';
import { CartPage } from './pages/storefront/CartPage';
import { CheckoutPage } from './pages/storefront/CheckoutPage';
import { OrderReceivedPage } from './pages/storefront/OrderReceivedPage';
import { TrackOrderPage } from './pages/storefront/TrackOrderPage';
import { AuthPage } from './pages/storefront/AuthPage';
import { AccountPage } from './pages/storefront/AccountPage';
import { AboutPage } from './pages/storefront/AboutPage';
import { ContactPage } from './pages/storefront/ContactPage';
import { PolicyPage } from './pages/storefront/PolicyPage';

// Setup Wizard
import { FirstRunWizardPage } from './pages/FirstRunWizardPage';

// Admin Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage } from './pages/admin/AdminOrderDetailPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminProductEditPage } from './pages/admin/AdminProductEditPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminMarketingPage } from './pages/admin/AdminMarketingPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminUsersSecurityPage } from './pages/admin/AdminUsersSecurityPage';
import { AdminSiteEditorPage } from './pages/admin/AdminSiteEditorPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RequireAdmin({
  section,
  children,
}: {
  section:
    | 'dashboard'
    | 'orders'
    | 'products'
    | 'customers'
    | 'marketing'
    | 'site_editor'
    | 'settings'
    | 'users';
  children: React.ReactElement;
}) {
  const { adminUser, adminAuthReady } = useStore();
  if (!adminAuthReady) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center px-4">
        <div className="ds-card w-full max-w-[400px] text-center py-8">
          <p className="text-[15px] font-semibold text-[var(--ink)]">Restoring admin session...</p>
        </div>
      </div>
    );
  }
  if (!adminUser) {
    return <Navigate to="/admin/login" replace />;
  }
  if (!canAccessAdminSection(adminUser.role, section)) {
    // Editor role is strictly scoped to Site Editor
    if (adminUser.role === 'editor') {
      return <Navigate to="/admin/site-editor" replace />;
    }
    return <Navigate to="/admin" replace />;
  }
  return children;
}

function AppRoutes() {
  const { setupStatus, retrySetupCheck } = useStore();
  const location = useLocation();
  const decision = getSetupRouteDecision(setupStatus, location.pathname);

  if (decision === 'render_loading') {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center px-4">
        <div className="ds-card w-full max-w-[400px] text-center py-8">
          <p className="text-[15px] font-semibold text-[var(--ink)]">Loading store...</p>
          <p className="mt-1 text-[13px] text-[var(--muted)]">
            Checking store configuration.
          </p>
        </div>
      </div>
    );
  }

  if (decision === 'render_error') {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center px-4">
        <div
          role="alert"
          className="ds-card w-full max-w-[440px] text-center space-y-4 py-8"
        >
          <div className="w-[52px] h-[52px] rounded-full bg-[#FDECEC] text-[#9E2424] mx-auto flex items-center justify-center">
            <AlertCircle size={24} strokeWidth={2} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[22px] font-bold text-[var(--ink)]">
              Unable to load store
            </h1>
            <p className="mt-2 text-[14px] text-[var(--muted)] leading-relaxed">
              We could not reach the store database. Check your connection or configuration and try
              again. Technical details have been logged to the browser console.
            </p>
          </div>
          <button
            type="button"
            onClick={retrySetupCheck}
            className="ds-btn-primary w-full"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (decision === 'redirect_setup') {
    return <Navigate to="/setup" replace />;
  }

  if (decision === 'redirect_home') {
    return <Navigate to="/" replace />;
  }

  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* First-Run Setup Wizard */}
        <Route
          path="/setup"
          element={
            setupStatus === 'complete' ? (
              <Navigate to="/" replace />
            ) : (
              <FirstRunWizardPage />
            )
          }
        />

        {/* Storefront */}
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/product/:slug" element={<ProductPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-received/:orderNo" element={<OrderReceivedPage />} />
        <Route path="/order-received" element={<OrderReceivedPage />} />
        <Route path="/track" element={<TrackOrderPage />} />
        <Route path="/account/sign-in" element={<AuthPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/pages/:slug" element={<PolicyPage />} />

        {/* Admin Panel */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin section="dashboard">
              <AdminDashboardPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <RequireAdmin section="orders">
              <AdminOrdersPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/orders/:id"
          element={
            <RequireAdmin section="orders">
              <AdminOrderDetailPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/products"
          element={
            <RequireAdmin section="products">
              <AdminProductsPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/products/:id"
          element={
            <RequireAdmin section="products">
              <AdminProductEditPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/customers"
          element={
            <RequireAdmin section="customers">
              <AdminCustomersPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/marketing"
          element={
            <RequireAdmin section="marketing">
              <AdminMarketingPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/site-editor"
          element={
            <RequireAdmin section="site_editor">
              <AdminSiteEditorPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <RequireAdmin section="settings">
              <AdminSettingsPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RequireAdmin section="users">
              <AdminUsersSecurityPage />
            </RequireAdmin>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </StoreProvider>
  );
}
