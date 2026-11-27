import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { canAccessAdminSection } from './lib/commerce';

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
  const { adminUser } = useStore();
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
  const { needsSetupWizard } = useStore();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const bypassWizard = params.get('autostart') === '1';

  if (needsSetupWizard && !bypassWizard && location.pathname !== '/setup') {
    return <Navigate to="/setup" replace />;
  }

  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* First-Run Setup Wizard */}
        <Route path="/setup" element={<FirstRunWizardPage />} />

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
