import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { canAccessAdminSection } from '../../lib/commerce';

interface AdminLayoutProps {
  title: string;
  children: React.ReactNode;
  headerRight?: React.ReactNode;
  hideChromeOnMobile?: boolean;
}

const SIDEBAR_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', to: '/admin' },
  { key: 'orders', label: 'Orders', to: '/admin/orders' },
  { key: 'products', label: 'Products', to: '/admin/products' },
  { key: 'customers', label: 'Customers', to: '/admin/customers' },
  { key: 'marketing', label: 'Marketing', to: '/admin/marketing' },
  { key: 'site_editor', label: 'Site Editor', to: '/admin/site-editor' },
  { key: 'settings', label: 'Settings', to: '/admin/settings' },
  { key: 'users', label: 'Users and security', to: '/admin/users' },
] as const;

const MOBILE_TABS = [
  { key: 'dashboard', label: 'Dashboard', to: '/admin' },
  { key: 'orders', label: 'Orders', to: '/admin/orders' },
  { key: 'products', label: 'Products', to: '/admin/products' },
  { key: 'customers', label: 'Customers', to: '/admin/customers' },
  { key: 'settings', label: 'Settings', to: '/admin/settings' },
] as const;

export function AdminLayout({
  title,
  children,
  headerRight,
  hideChromeOnMobile = false,
}: AdminLayoutProps) {
  const { settings, adminUser, editorUnlocked, signOutAdmin } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const role = adminUser?.role ?? null;
  const roleLabel =
    role === 'owner' ? 'Owner' : role === 'editor' ? 'Editor' : role === 'staff' ? 'Staff' : 'Admin';
  const roleBadgeClass =
    role === 'owner' ? 'badge-green' : role === 'editor' ? 'badge-blue' : 'badge-grey';

  const isNavActive = (to: string) => {
    if (to === '/admin') return location.pathname === '/admin';
    return location.pathname.startsWith(to);
  };

  const visibleSidebarItems = SIDEBAR_ITEMS.filter((item) => canAccessAdminSection(role, item.key));

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop 224px Dark Sidebar */}
      <aside className="hidden lg:flex w-[224px] shrink-0 bg-[var(--dark)] text-white flex-col fixed inset-y-0 left-0 z-30">
        <div className="h-[72px] px-5 flex items-center">
          <Link
            to="/admin"
            className="font-bold text-[16px] text-white tracking-tight truncate"
          >
            {settings.business_name}
          </Link>
        </div>

        <nav aria-label="Admin sidebar" className="flex-1 px-3 py-2 flex flex-col gap-1 overflow-y-auto">
          {visibleSidebarItems.map((item) => {
            const active = isNavActive(item.to);
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`min-h-[44px] px-3.5 rounded-[10px] flex items-center text-[14px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-white font-semibold'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 flex flex-col gap-2">
          <Link
            to="/"
            className="min-h-[40px] px-3 rounded-[10px] flex items-center text-[13px] text-white/75 hover:bg-white/10 hover:text-white"
          >
            View storefront
          </Link>
          <button
            type="button"
            onClick={() => {
              signOutAdmin();
              navigate('/admin/login');
            }}
            className="min-h-[40px] px-3 rounded-[10px] flex items-center text-left text-[13px] text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[224px]">
        {/* Phone Top Bar (56px) */}
        {!hideChromeOnMobile && (
          <header className="lg:hidden sticky top-0 z-20 h-[56px] bg-white border-b border-[var(--card-border)] px-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open admin menu"
                className="w-[44px] h-[44px] -ml-2 flex items-center justify-center text-[var(--ink)] cursor-pointer shrink-0"
              >
                <Menu size={22} strokeWidth={2} />
              </button>
              <h1 className="text-[18px] font-bold text-[var(--ink)] truncate">{title}</h1>
            </div>
            <div className="shrink-0">
              {headerRight || <span className={roleBadgeClass}>{roleLabel}</span>}
            </div>
          </header>
        )}

        {/* Desktop Header (72px) */}
        <header className="hidden lg:flex sticky top-0 z-20 h-[72px] bg-white border-b border-[var(--card-border)] px-8 items-center justify-between gap-4">
          <h1 className="text-[20px] font-bold text-[var(--ink)] truncate">{title}</h1>
          <div className="flex items-center gap-3 shrink-0">
            {headerRight || (
              <span className={roleBadgeClass}>
                {roleLabel}
                {editorUnlocked ? ' · Unlocked' : ''}
              </span>
            )}
          </div>
        </header>

        {/* Mobile Slide-out Admin Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/45"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-[260px] bg-[var(--dark)] text-white h-full flex flex-col p-4">
              <div className="flex items-center justify-between pb-4 border-b border-white/15">
                <span className="font-bold text-[16px] truncate">{settings.business_name}</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close admin menu"
                  className="w-[44px] h-[44px] -mr-2 flex items-center justify-center text-white cursor-pointer"
                >
                  <X size={20} strokeWidth={2} />
                </button>
              </div>
              <nav className="flex-1 py-3 flex flex-col gap-1 overflow-y-auto">
                {visibleSidebarItems.map((item) => {
                  const active = isNavActive(item.to);
                  return (
                    <Link
                      key={item.key}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`min-h-[44px] px-3.5 rounded-[10px] flex items-center text-[14px] font-medium ${
                        active ? 'bg-[var(--primary)] text-white font-semibold' : 'text-white/80'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="pt-3 border-t border-white/15 flex flex-col gap-2">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 flex items-center text-[14px] text-white/80"
                >
                  View storefront
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    signOutAdmin();
                    navigate('/admin/login');
                  }}
                  className="min-h-[44px] px-3 flex items-center text-left text-[14px] text-white/80 cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Admin Page Content */}
        <main
          className={`flex-1 p-4 md:p-6 lg:p-8 max-w-[1200px] w-full ${
            hideChromeOnMobile ? 'pb-8' : 'pb-[88px] lg:pb-10'
          }`}
        >
          {children}
        </main>

        {/* Mobile Bottom Tab Bar */}
        {!hideChromeOnMobile && (
          <nav
            aria-label="Admin mobile navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[64px] bg-white border-t border-[var(--card-border)] grid grid-cols-5 items-center"
          >
            {MOBILE_TABS.map((tab) => {
              const allowed = canAccessAdminSection(role, tab.key);
              const active = isNavActive(tab.to);
              if (!allowed) {
                return (
                  <span
                    key={tab.key}
                    className="h-full flex items-center justify-center text-[12px] font-medium text-[var(--muted)]/40"
                  >
                    {tab.label}
                  </span>
                );
              }
              return (
                <Link
                  key={tab.key}
                  to={tab.to}
                  className={`h-full flex items-center justify-center text-[12px] font-semibold ${
                    active ? 'text-[var(--primary)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
