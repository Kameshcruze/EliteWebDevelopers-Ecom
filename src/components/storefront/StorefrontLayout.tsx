import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, X, Plus, Minus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { isSafeUrl } from '../../lib/commerce';

interface StorefrontLayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

export function StorefrontLayout({ children, hideFooter = false }: StorefrontLayoutProps) {
  const { settings, menus, cart, sections } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openFooterAccordion, setOpenFooterAccordion] = useState<string | null>(null);

  const headerMenu = menus.find((m) => m.location === 'header');
  const footerShop = menus.find((m) => m.location === 'footer_shop');
  const footerHelp = menus.find((m) => m.location === 'footer_help');
  const footerCompany = menus.find((m) => m.location === 'footer_company');
  const footerSection = sections.find((s) => s.type === 'footer');
  const showFooter = !hideFooter && (footerSection ? footerSection.enabled : true);

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const isTabActive = (tab: 'home' | 'shop' | 'search' | 'cart' | 'account') => {
    const p = location.pathname;
    if (tab === 'home') return p === '/';
    if (tab === 'shop') return p.startsWith('/shop') || p.startsWith('/product');
    if (tab === 'search') return p === '/search';
    if (tab === 'cart')
      return p.startsWith('/cart') || p.startsWith('/checkout') || p.startsWith('/order-received');
    if (tab === 'account') return p.startsWith('/account') || p.startsWith('/track');
    return false;
  };

  const footerGroups = [
    { key: 'shop', title: footerShop?.title || 'Shop', items: footerShop?.items || [] },
    { key: 'help', title: footerHelp?.title || 'Help', items: footerHelp?.items || [] },
    { key: 'company', title: footerCompany?.title || 'Company', items: footerCompany?.items || [] },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Announcement Bar */}
      {settings.announcement_enabled && settings.announcement_text && (
        <div className="bg-[var(--primary)] text-white text-[12px] font-medium text-center py-2 px-4 leading-tight">
          {settings.announcement_text}
        </div>
      )}

      {/* Header — Phone (56px) / Tablet & Desktop (80px) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[var(--card-border)]">
        {/* Phone Header (< 768px) */}
        <div className="md:hidden h-[56px] px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="w-[44px] h-[44px] -ml-2 flex items-center justify-center text-[var(--ink)] cursor-pointer"
          >
            <Menu size={22} strokeWidth={2} />
          </button>

          <Link
            to="/"
            className="flex items-center gap-2 font-bold text-[17px] tracking-tight text-[var(--ink)] whitespace-nowrap truncate max-w-[200px]"
          >
            {isSafeUrl(settings.logo_url, true) && settings.logo_url && (
              <img
                src={settings.logo_url}
                alt={settings.business_name}
                className="h-7 w-7 rounded-md object-cover shrink-0"
              />
            )}
            <span className="truncate">{settings.business_name}</span>
          </Link>

          <div className="flex items-center -mr-2">
            <Link
              to="/search"
              aria-label="Search products"
              className="w-[44px] h-[44px] flex items-center justify-center text-[var(--ink)]"
            >
              <Search size={20} strokeWidth={2} />
            </Link>
            <Link
              to="/cart"
              aria-label={`Cart (${totalCartItems} items)`}
              className="relative w-[44px] h-[44px] flex items-center justify-center text-[var(--ink)]"
            >
              <ShoppingBag size={20} strokeWidth={2} />
              {totalCartItems > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--primary)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {totalCartItems}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Tablet & Desktop Header (>= 768px, 80px height) */}
        <div className="hidden md:flex ds-container h-[80px] items-center justify-between gap-6">
          <div className="flex items-center gap-7 min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-bold text-[19px] tracking-tight text-[var(--ink)] whitespace-nowrap shrink-0"
            >
              {isSafeUrl(settings.logo_url, true) && settings.logo_url && (
                <img
                  src={settings.logo_url}
                  alt={settings.business_name}
                  className="h-8 w-8 rounded-lg object-cover shrink-0"
                />
              )}
              <span>{settings.business_name}</span>
            </Link>

            <nav aria-label="Main navigation" className="flex items-center gap-6">
              {(headerMenu?.items || []).map((item) => {
                const active = location.pathname === item.url;
                return (
                  <Link
                    key={item.id}
                    to={item.url}
                    className={`text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active ? 'text-[var(--primary)] font-semibold' : 'text-[var(--ink)] hover:text-[var(--primary)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <form onSubmit={handleSearchSubmit} className="relative w-[220px] lg:w-[280px]">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="w-full h-[44px] rounded-full border border-[var(--card-border)] bg-[var(--bg)] px-4 text-[14px] text-[var(--ink)] placeholder:text-[#6B6A63] focus:outline-none focus:border-[var(--primary)]"
              />
            </form>

            <Link
              to="/account"
              className={`text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                location.pathname.startsWith('/account')
                  ? 'text-[var(--primary)]'
                  : 'text-[var(--primary)] hover:opacity-80'
              }`}
            >
              Account
            </Link>

            <Link
              to="/cart"
              aria-label={`Shopping cart (${totalCartItems} items)`}
              className="relative w-[44px] h-[44px] flex items-center justify-center text-[var(--ink)] hover:text-[var(--primary)] transition-colors"
            >
              <ShoppingBag size={20} strokeWidth={2} />
              {totalCartItems > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--primary)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {totalCartItems}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] bg-white h-full flex flex-col p-5 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--card-border)]">
              <span className="font-bold text-[17px] text-[var(--ink)]">
                {settings.business_name}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="w-[44px] h-[44px] -mr-2 flex items-center justify-center text-[var(--ink)] cursor-pointer"
              >
                <X size={20} strokeWidth={2} />
              </button>
            </div>
            <nav className="flex flex-col gap-1 py-4 flex-1">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] px-3 rounded-[10px] flex items-center text-[15px] font-medium hover:bg-[var(--soft)]"
              >
                Home
              </Link>
              {(headerMenu?.items || []).map((item) => (
                <Link
                  key={item.id}
                  to={item.url}
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[44px] px-3 rounded-[10px] flex items-center text-[15px] font-medium hover:bg-[var(--soft)]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/account"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] px-3 rounded-[10px] flex items-center text-[15px] font-medium hover:bg-[var(--soft)]"
              >
                My account
              </Link>
              <Link
                to="/pages/privacy"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] px-3 rounded-[10px] flex items-center text-[15px] font-medium hover:bg-[var(--soft)]"
              >
                Privacy policy
              </Link>
            </nav>
            <div className="pt-4 border-t border-[var(--card-border)]">
              <Link
                to="/admin"
                onClick={() => setDrawerOpen(false)}
                className="ds-btn-outline w-full text-[14px]"
              >
                Admin panel
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-[80px] md:pb-0">{children}</main>

      {/* Dark Footer */}
      {showFooter && (
        <footer className="bg-[var(--dark)] text-white pb-[84px] md:pb-12">
          {/* Phone Accordion Footer (< 768px) */}
          <div className="md:hidden px-4 pt-4 pb-8">
            {footerGroups.map((group) => {
              const isOpen = openFooterAccordion === group.key;
              return (
                <div key={group.key} className="border-b border-white/15">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFooterAccordion(isOpen ? null : group.key)}
                    className="w-full min-h-[52px] flex items-center justify-between text-left text-[15px] font-semibold text-white cursor-pointer"
                  >
                    <span>{group.title}</span>
                    {isOpen ? (
                      <Minus size={18} strokeWidth={2} />
                    ) : (
                      <Plus size={18} strokeWidth={2} />
                    )}
                  </button>
                  {isOpen && (
                    <ul className="pb-4 flex flex-col gap-2">
                      {group.items.map((item) => (
                        <li key={item.id}>
                          <Link
                            to={item.url}
                            className="inline-flex items-center min-h-[36px] text-[14px] text-white/75 hover:text-white"
                          >
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            <div className="pt-5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/65">
              <span>
                © {settings.business_name} · {settings.social_links}
              </span>
              <Link to="/admin" className="text-white/75 underline hover:text-white">
                Admin panel
              </Link>
            </div>
          </div>

          {/* Tablet / Desktop 4-Column Dark Footer */}
          <div className="hidden md:block ds-container py-12">
            <div className="grid grid-cols-4 gap-8">
              <div>
                <div className="font-bold text-[15px] text-white mb-2">
                  {settings.business_name}
                </div>
                <p className="text-[13px] text-white/70 leading-relaxed">
                  {settings.short_description} · {settings.social_links}
                </p>
                <div className="mt-5">
                  <Link
                    to="/admin"
                    className="text-[12px] text-white/60 hover:text-white underline"
                  >
                    Admin panel
                  </Link>
                </div>
              </div>

              {footerGroups.map((group) => (
                <div key={group.key}>
                  <div className="font-semibold text-[14px] text-white mb-3">{group.title}</div>
                  <ul className="flex flex-col gap-2">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <Link
                          to={item.url}
                          className="text-[13px] text-white/70 hover:text-white transition-colors"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </footer>
      )}

      {/* Phone Fixed 64px Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[64px] bg-white border-t border-[var(--card-border)] grid grid-cols-5 items-center"
      >
        {(
          [
            { key: 'home', label: 'Home', to: '/' },
            { key: 'shop', label: 'Shop', to: '/shop' },
            { key: 'search', label: 'Search', to: '/search' },
            { key: 'cart', label: 'Cart', to: '/cart' },
            { key: 'account', label: 'Account', to: '/account' },
          ] as const
        ).map((tab) => {
          const active = isTabActive(tab.key);
          return (
            <Link
              key={tab.key}
              to={tab.to}
              className={`h-full flex items-center justify-center text-[13px] font-semibold transition-colors ${
                active ? 'text-[var(--primary)]' : 'text-[var(--ink)]'
              }`}
            >
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
