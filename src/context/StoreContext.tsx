import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AdminAccount,
  AdminRole,
  AuditLogEntry,
  Banner,
  CartItem,
  Category,
  Coupon,
  DeliveryAddress,
  HomepageSection,
  Order,
  OrderStatus,
  Product,
  Profile,
  SiteMenu,
  SitePage,
  SiteSettings,
  UserRole,
} from '../types';
import {
  DEFAULT_AUDIT_LOG,
  DEFAULT_BANNERS,
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_CUSTOMERS,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_MENUS,
  DEFAULT_ORDERS,
  DEFAULT_PAGES,
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TEAM,
} from '../lib/seedData';
import {
  getEditorMinutesRemaining,
  resolveSetupStatusFromQuery,
  type SetupStatus,
} from '../lib/commerce';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  adminSupabase,
  clearAdminToken,
  getAdminToken,
  isAdminSessionExpiredError,
  isAdminSupabaseConfigured,
  setAdminToken,
} from '../lib/adminSupabase';

const CART_KEY = 'commerce_studio_cart_v1';

// In-memory cache for database-backed setup_complete status (never stored in localStorage)
let cachedSetupStatus: 'incomplete' | 'complete' | null = null;

interface PersistedState {
  settings: SiteSettings;
  sections: HomepageSection[];
  categories: Category[];
  products: Product[];
  menus: SiteMenu[];
  pages: SitePage[];
  orders: Order[];
  coupons: Coupon[];
  banners: Banner[];
  team: Profile[];
  auditLog: AuditLogEntry[];
  editorPasswordHash: string | null;
  subscribers: string[];
  contactMessages: { id: string; name: string; mobile: string; email: string; message: string; created_at: string }[];
}

async function hashSecret(plain: string): Promise<string> {
  const enc = new TextEncoder().encode(`commerce-studio::${plain}`);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function loadInitialState(): PersistedState {
  return {
    settings: DEFAULT_SITE_SETTINGS,
    sections: DEFAULT_HOMEPAGE_SECTIONS,
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    menus: DEFAULT_MENUS,
    pages: DEFAULT_PAGES,
    orders: DEFAULT_ORDERS,
    coupons: DEFAULT_COUPONS,
    banners: DEFAULT_BANNERS,
    team: DEFAULT_TEAM,
    auditLog: DEFAULT_AUDIT_LOG,
    editorPasswordHash: null,
    subscribers: [],
    contactMessages: [],
  };
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (raw) {
      return JSON.parse(raw) as CartItem[];
    }
  } catch {
    // ignore
  }
  return [
    {
      product_id: 'prod-1',
      name: 'Product name',
      price: null,
      price_label: '₹[amount]',
      size: 'M',
      color: 'Colour 1',
      quantity: 1,
      image_url: null,
    },
    {
      product_id: 'prod-2',
      name: 'Product name',
      price: null,
      price_label: '₹[amount]',
      size: 'M',
      color: 'Colour 1',
      quantity: 1,
      image_url: null,
    },
    {
      product_id: 'prod-3',
      name: 'Product name',
      price: null,
      price_label: '₹[amount]',
      size: 'M',
      color: 'Colour 1',
      quantity: 1,
      image_url: null,
    },
  ];
}

interface StoreContextValue {
  // Store data
  isSupabaseMode: boolean;
  setupStatus: SetupStatus;
  setupError: string | null;
  retrySetupCheck: () => void;
  settings: SiteSettings;
  sections: HomepageSection[];
  categories: Category[];
  products: Product[];
  menus: SiteMenu[];
  pages: SitePage[];
  orders: Order[];
  coupons: Coupon[];
  banners: Banner[];
  team: Profile[];
  customers: { id: string; name: string; phone: string; order_count: number }[];
  auditLog: AuditLogEntry[];

  // Storefront Cart & Customer Auth
  cart: CartItem[];
  appliedCouponCode: string;
  appliedCoupon: Coupon | null;
  addToCart: (item: CartItem) => void;
  updateCartQty: (productId: string, size: string, color: string, delta: number) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  clearCart: () => void;
  applyCouponCode: (code: string) => { ok: boolean; message: string };
  clearCoupon: () => void;

  // Customer session (in-memory for security)
  customerUser: Profile | null;
  signInCustomer: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpCustomer: (fullName: string, identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOutCustomer: () => void;
  saveCustomerAddress: (address: DeliveryAddress) => void;

  // Admin session (custom admin_sessions token in sessionStorage)
  adminUser: Profile | null;
  adminAuthReady: boolean;
  adminAccounts: AdminAccount[];
  signInAdmin: (
    loginId: string,
    password: string,
    roleOverride?: UserRole
  ) => Promise<{ ok: boolean; role?: UserRole; error?: string }>;
  signOutAdmin: () => void;
  handleExpiredAdminSession: () => void;
  refreshAdminAccounts: () => Promise<void>;
  createAdminAccount: (
    loginId: string,
    fullName: string,
    role: AdminRole,
    tempPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  setAdminRole: (adminId: string, role: AdminRole) => Promise<{ ok: boolean; error?: string }>;
  setAdminActive: (adminId: string, active: boolean) => Promise<{ ok: boolean; error?: string }>;
  resetAdminPassword: (adminId: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  changeMyAdminPassword: (oldPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;

  // Site Editor lock state (15-min inactivity timer)
  hasEditorPasswordConfigured: boolean;
  editorUnlocked: boolean;
  editorMinutesLeft: number;
  unlockEditor: (password: string) => Promise<{ ok: boolean; error?: string }>;
  lockEditor: () => Promise<void>;
  touchEditorActivity: () => void;
  changeEditorPassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;

  // Mutations
  placeOrder: (input: {
    address: DeliveryAddress;
    utr: string;
    paymentProofDataUrl: string | null;
    paymentProofFile?: File | null;
    saveAddress: boolean;
    subtotal: number | null;
    shipping: number | null;
    discount: number | null;
    total: number | null;
  }) => Promise<Order>;
  lookupOrder: (orderNo: string, phone: string) => Promise<Order | null>;
  updateOrderStatus: (orderId: string, status: OrderStatus, courier?: string, trackingId?: string) => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  importProductsCsv: (csvText: string) => Promise<number>;
  updateSettings: (partial: Partial<SiteSettings>, auditMessage?: string) => Promise<void>;
  updateSections: (sections: HomepageSection[], auditMessage?: string) => Promise<void>;
  updateMenus: (menus: SiteMenu[]) => Promise<void>;
  updatePage: (page: SitePage) => Promise<void>;
  toggleCoupon: (id: string) => Promise<void>;
  createCoupon: (coupon: Omit<Coupon, 'id'>) => Promise<void>;
  toggleBanner: (id: string) => Promise<void>;
  revertAuditEntry: (auditId: string) => Promise<void>;
  subscribeNewsletter: (email: string) => Promise<void>;
  submitContactForm: (data: { name: string; mobile: string; email: string; message: string }) => Promise<void>;
  completeSetupWizard: (data: {
    businessName: string;
    primaryColor: string;
    industry: string;
    logoUrl: string | null;
    ownerName: string;
    ownerLoginId: string;
    ownerPassword: string;
    editorPassword: string;
  }) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [appliedCouponCode, setAppliedCouponCode] = useState('');

  // Auth sessions kept strictly in React memory (never localStorage tokens)
  const [customerUser, setCustomerUser] = useState<Profile | null>({
    id: 'cust-1',
    email: '[email]',
    full_name: '[Customer name]',
    phone: '+91 [mobile number]',
    role: 'customer',
    avatar_url: null,
    saved_address: {
      full_name: '[Full name]',
      mobile: '[+91 mobile number]',
      email: '[email]',
      address_line_1: '[House no, street, area, landmark]',
      area_landmark: '',
      city: '[City]',
      state: '[State]',
      pin_code: '[PIN code]',
    },
    created_at: '2026-11-01T00:00:00Z',
  });
  const [adminUser, setAdminUser] = useState<Profile | null>(null);
  const [adminAuthReady, setAdminAuthReady] = useState<boolean>(
    () => !isAdminSupabaseConfigured || !getAdminToken()
  );
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>(() =>
    isAdminSupabaseConfigured
      ? []
      : DEFAULT_TEAM.filter((m) => m.role !== 'customer').map((m) => ({
          id: m.id,
          login_id: m.email.toLowerCase(),
          full_name: m.full_name,
          role: m.role as AdminRole,
          active: true,
          locked_until: null,
          created_at: m.created_at,
          updated_at: m.created_at,
        }))
  );

  // Database-backed setup_complete state (cached in memory only; never read from localStorage or auth session)
  const [setupStatus, setSetupStatus] = useState<SetupStatus>(() =>
    cachedSetupStatus ?? 'loading'
  );
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupCheckAttempt, setSetupCheckAttempt] = useState<number>(0);

  // Site Editor 15-minute inactivity session (in-memory)
  const [editorExpiresAt, setEditorExpiresAt] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const handleExpiredAdminSession = useCallback(() => {
    clearAdminToken();
    setAdminUser(null);
    setEditorExpiresAt(null);
    setAdminAccounts([]);
  }, []);

  const checkAdminError = useCallback(
    (err: unknown): boolean => {
      if (isAdminSessionExpiredError(err)) {
        handleExpiredAdminSession();
        return true;
      }
      return false;
    },
    [handleExpiredAdminSession]
  );

  const hydrateAdminData = useCallback(
    async (role: UserRole) => {
      if (!isAdminSupabaseConfigured || !adminSupabase) return;

      const productsPromise = adminSupabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      const couponsPromise = adminSupabase.from('coupons').select('*');
      const bannersPromise = adminSupabase.from('banners').select('*');
      const ordersPromise =
        role === 'owner' || role === 'staff'
          ? adminSupabase.from('orders').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: null, error: null });
      const auditPromise =
        role === 'owner'
          ? adminSupabase
              .from('audit_log')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(50)
          : Promise.resolve({ data: null, error: null });
      const accountsPromise =
        role === 'owner'
          ? adminSupabase.rpc('admin_list_accounts')
          : Promise.resolve({ data: null, error: null });

      const [productsRes, couponsRes, bannersRes, ordersRes, auditRes, accountsRes] =
        await Promise.all([
          productsPromise,
          couponsPromise,
          bannersPromise,
          ordersPromise,
          auditPromise,
          accountsPromise,
        ]);

      for (const res of [productsRes, couponsRes, bannersRes, ordersRes, auditRes, accountsRes]) {
        if (res.error && checkAdminError(res.error)) {
          return;
        }
      }

      if (role === 'owner' && Array.isArray(accountsRes.data)) {
        setAdminAccounts(accountsRes.data as AdminAccount[]);
      }

      setState((prev) => ({
        ...prev,
        products: productsRes.data ? (productsRes.data as Product[]) : prev.products,
        coupons: couponsRes.data ? (couponsRes.data as Coupon[]) : prev.coupons,
        banners: bannersRes.data ? (bannersRes.data as Banner[]) : prev.banners,
        orders: ordersRes.data
          ? (ordersRes.data as Record<string, unknown>[]).map((row) => {
              const totalVal =
                typeof row.total === 'number'
                  ? row.total
                  : row.total !== null && row.total !== undefined
                    ? Number(row.total)
                    : null;
              const createdAt = typeof row.created_at === 'string' ? row.created_at : new Date().toISOString();
              return {
                ...(row as unknown as Order),
                total: totalVal,
                total_label:
                  typeof row.total_label === 'string' && row.total_label
                    ? row.total_label
                    : totalVal !== null && !Number.isNaN(totalVal)
                      ? `₹${totalVal.toLocaleString('en-IN')}`
                      : '₹[amount]',
                created_label:
                  typeof row.created_label === 'string' && row.created_label
                    ? row.created_label
                    : new Date(createdAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
              };
            })
          : prev.orders,
        auditLog: auditRes.data ? (auditRes.data as AuditLogEntry[]) : prev.auditLog,
      }));
    },
    [checkAdminError]
  );

  // Restore admin session from sessionStorage token via admin_me on app start
  useEffect(() => {
    let cancelled = false;
    const token = getAdminToken();
    if (!isAdminSupabaseConfigured || !adminSupabase || !token) {
      setAdminAuthReady(true);
      return;
    }

    (async () => {
      try {
        const { data, error } = await adminSupabase.rpc('admin_me');
        if (cancelled) return;

        const payload = data as {
          id?: string;
          login_id?: string;
          full_name?: string;
          role?: UserRole;
          editor_expires_at?: string | null;
        } | null;

        if (error || !payload?.id || !payload.role) {
          handleExpiredAdminSession();
          return;
        }

        setAdminUser({
          id: payload.id,
          email: payload.login_id || '',
          full_name: payload.full_name || payload.login_id || '',
          phone: '',
          role: payload.role,
          avatar_url: null,
          created_at: new Date().toISOString(),
        });
        if (payload.editor_expires_at) {
          setEditorExpiresAt(payload.editor_expires_at);
        }
        await hydrateAdminData(payload.role);
      } catch {
        if (!cancelled) {
          handleExpiredAdminSession();
        }
      } finally {
        if (!cancelled) {
          setAdminAuthReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [handleExpiredAdminSession, hydrateAdminData]);

  const retrySetupCheck = useCallback(() => {
    cachedSetupStatus = null;
    setSetupError(null);
    setSetupStatus('loading');
    setSetupCheckAttempt((n) => n + 1);
  }, []);

  // Sync primary color CSS variable and document title dynamically from site_settings
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--primary', state.settings.primary_color || '#1F6F5C');
    if (state.settings.seo_title && state.settings.seo_title !== '[Business Name]') {
      document.title = state.settings.seo_title;
    }
  }, [state.settings.primary_color, state.settings.seo_title]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Tick every 15s to update Site Editor inactivity countdown and auto-lock on expiry
  useEffect(() => {
    if (!editorExpiresAt) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (Date.parse(editorExpiresAt) <= now) {
        setEditorExpiresAt(null);
      }
    }, 15000);
    return () => window.clearInterval(id);
  }, [editorExpiresAt]);

  // Fetch setup_complete once on app start and cache in memory.
  // Never redirect to /setup on a failed request (network, missing env vars, RLS policy error).
  useEffect(() => {
    let cancelled = false;

    const hydrateStoreData = async () => {
      if (!supabase) return;
      const [
        settingsRes,
        sectionsRes,
        categoriesRes,
        productsRes,
        menusRes,
        pagesRes,
        couponsRes,
        bannersRes,
      ] = await Promise.all([
        supabase.from('site_settings').select('*').eq('id', 'default').maybeSingle(),
        supabase.from('homepage_sections').select('*').order('sort_order', { ascending: true }),
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('menus').select('*'),
        supabase.from('pages').select('*'),
        supabase.from('coupons').select('*'),
        supabase.from('banners').select('*'),
      ]);
      if (cancelled) return;

      if (settingsRes.error) {
        console.error('[Store] Failed to load storefront site_settings:', settingsRes.error);
      }

      setState((prev) => ({
        ...prev,
        settings: settingsRes.data
          ? { ...DEFAULT_SITE_SETTINGS, ...(settingsRes.data as SiteSettings) }
          : prev.settings,
        sections: sectionsRes.data?.length
          ? (sectionsRes.data as HomepageSection[])
          : prev.sections,
        categories: categoriesRes.data?.length
          ? (categoriesRes.data as Category[])
          : prev.categories,
        products: productsRes.data?.length ? (productsRes.data as Product[]) : prev.products,
        menus: menusRes.data?.length ? (menusRes.data as SiteMenu[]) : prev.menus,
        pages: pagesRes.data?.length ? (pagesRes.data as SitePage[]) : prev.pages,
        coupons: couponsRes.data?.length ? (couponsRes.data as Coupon[]) : prev.coupons,
        banners: bannersRes.data?.length ? (bannersRes.data as Banner[]) : prev.banners,
      }));
    };

    (async () => {
      if (!isSupabaseConfigured || !supabase) {
        const msg =
          'Missing Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).';
        console.error('[Store] Unable to load store:', msg);
        if (!cancelled) {
          setSetupError(msg);
          setSetupStatus('error');
        }
        return;
      }

      // Use in-memory cached status if already verified this page load
      if (cachedSetupStatus !== null) {
        if (!cancelled) {
          setSetupStatus(cachedSetupStatus);
        }
        if (cachedSetupStatus === 'complete') {
          try {
            await hydrateStoreData();
          } catch (err) {
            console.error('[Store] Failed to hydrate store data:', err);
          }
        }
        return;
      }

      try {
        const setupRes = await supabase
          .from('site_settings')
          .select('key, value')
          .eq('key', 'setup_complete')
          .maybeSingle();

        if (cancelled) return;

        const resolved = resolveSetupStatusFromQuery(setupRes);
        if (resolved.status === 'error') {
          console.error(
            '[Store] Unable to verify setup_complete from site_settings:',
            setupRes.error
          );
          setSetupError(resolved.errorMessage);
          setSetupStatus('error');
          return;
        }

        cachedSetupStatus = resolved.status;
        setSetupError(null);

        if (resolved.status === 'complete') {
          await hydrateStoreData();
        }
        if (!cancelled) {
          setSetupStatus(resolved.status);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unexpected network error while loading store.';
        console.error('[Store] Unable to load store:', err);
        if (!cancelled) {
          setSetupError(msg);
          setSetupStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [setupCheckAttempt]);

  const editorMinutesLeft = useMemo(
    () => getEditorMinutesRemaining(editorExpiresAt, nowTick),
    [editorExpiresAt, nowTick]
  );
  const editorUnlocked = editorMinutesLeft > 0;

  const appliedCoupon = useMemo(() => {
    if (!appliedCouponCode.trim()) return null;
    const target = appliedCouponCode.trim().toLowerCase();
    return (
      state.coupons.find(
        (c) =>
          c.code.toLowerCase() === target ||
          c.code.replace(/^\[|\]$/g, '').toLowerCase() === target
      ) ?? null
    );
  }, [appliedCouponCode, state.coupons]);

  const customers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; phone: string; order_count: number }>();
    for (const c of DEFAULT_CUSTOMERS) {
      map.set(c.id, { ...c });
    }
    for (const order of state.orders) {
      if (order.customer_name && order.customer_name !== '[Customer]') {
        const key = order.customer_phone || order.customer_name;
        const existing = map.get(key);
        if (existing) {
          existing.order_count += 1;
        } else {
          map.set(key, {
            id: key,
            name: order.customer_name,
            phone: order.customer_phone,
            order_count: 1,
          });
        }
      }
    }
    return Array.from(map.values());
  }, [state.orders]);

  // Cart Actions
  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.product_id === item.product_id && c.size === item.size && c.color === item.color
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
        return next;
      }
      return [...prev, item];
    });
  }, []);

  const updateCartQty = useCallback(
    (productId: string, size: string, color: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((c) =>
            c.product_id === productId && c.size === size && c.color === color
              ? { ...c, quantity: c.quantity + delta }
              : c
          )
          .filter((c) => c.quantity > 0)
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter(
        (c) => !(c.product_id === productId && c.size === size && c.color === color)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCouponCode('');
  }, []);

  const applyCouponCode = useCallback(
    (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) {
        setAppliedCouponCode('');
        return { ok: false, message: 'Enter a coupon code.' };
      }
      const match = state.coupons.find(
        (c) =>
          c.code.toLowerCase() === trimmed.toLowerCase() ||
          c.code.replace(/^\[|\]$/g, '').toLowerCase() === trimmed.toLowerCase()
      );
      if (!match) {
        return { ok: false, message: 'Coupon code not found.' };
      }
      if (!match.active) {
        return { ok: false, message: 'This coupon is currently disabled.' };
      }
      setAppliedCouponCode(match.code);
      return { ok: true, message: `Coupon ${match.code} applied (${match.display_label}).` };
    },
    [state.coupons]
  );

  const clearCoupon = useCallback(() => setAppliedCouponCode(''), []);

  // Customer Auth
  const signInCustomer = useCallback(async (identifier: string, password: string) => {
    if (!identifier.trim() || password.trim().length < 4) {
      return { ok: false, error: 'Enter your mobile/email and password.' };
    }
    if (isSupabaseConfigured && supabase && identifier.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: identifier.trim(),
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Sign in failed.' };
      }
      setCustomerUser({
        id: data.user.id,
        email: data.user.email || identifier.trim(),
        full_name: (data.user.user_metadata?.full_name as string) || identifier.trim(),
        phone: (data.user.user_metadata?.phone as string) || '+91 [mobile number]',
        role: 'customer',
        avatar_url: null,
        created_at: new Date().toISOString(),
      });
      return { ok: true };
    }

    const isEmail = identifier.includes('@');
    setCustomerUser((prev) => ({
      id: prev?.id || `cust-${Date.now()}`,
      email: isEmail ? identifier.trim() : prev?.email || '[email]',
      full_name: prev?.full_name || '[Customer name]',
      phone: !isEmail ? identifier.trim() : prev?.phone || '+91 [mobile number]',
      role: 'customer',
      avatar_url: null,
      saved_address: prev?.saved_address ?? null,
      created_at: new Date().toISOString(),
    }));
    return { ok: true };
  }, []);

  const signUpCustomer = useCallback(
    async (fullName: string, identifier: string, password: string) => {
      if (!fullName.trim() || !identifier.trim() || password.trim().length < 6) {
        return { ok: false, error: 'Provide name, contact, and a password of at least 6 characters.' };
      }
      if (isSupabaseConfigured && supabase && identifier.includes('@')) {
        const { data, error } = await supabase.auth.signUp({
          email: identifier.trim(),
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error || !data.user) {
          return { ok: false, error: error?.message || 'Could not create account.' };
        }
      }
      const isEmail = identifier.includes('@');
      setCustomerUser({
        id: `cust-${Date.now()}`,
        email: isEmail ? identifier.trim() : '',
        full_name: fullName.trim(),
        phone: !isEmail ? identifier.trim() : '+91 [mobile number]',
        role: 'customer',
        avatar_url: null,
        created_at: new Date().toISOString(),
      });
      return { ok: true };
    },
    []
  );

  const signOutCustomer = useCallback(() => {
    if (isSupabaseConfigured && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    setCustomerUser(null);
  }, []);

  const saveCustomerAddress = useCallback((address: DeliveryAddress) => {
    setCustomerUser((prev) =>
      prev
        ? { ...prev, full_name: address.full_name || prev.full_name, phone: address.mobile || prev.phone, saved_address: address }
        : {
            id: `cust-${Date.now()}`,
            email: address.email,
            full_name: address.full_name,
            phone: address.mobile,
            role: 'customer',
            avatar_url: null,
            saved_address: address,
            created_at: new Date().toISOString(),
          }
    );
  }, []);

  // Admin Auth (custom admin_accounts + admin_sessions; completely independent of Supabase Auth)
  const signInAdmin = useCallback(
    async (loginId: string, password: string, roleOverride?: UserRole) => {
      const normalized = loginId.trim().toLowerCase();
      if (!normalized || password.length === 0) {
        return { ok: false, error: 'Enter your login ID and password.' };
      }

      if (isAdminSupabaseConfigured && adminSupabase) {
        const { data, error } = await adminSupabase.rpc('admin_login', {
          p_login_id: normalized,
          p_password: password,
        });
        if (error) {
          return { ok: false, error: error.message || 'Invalid login ID or password' };
        }

        const payload = data as {
          ok?: boolean;
          error?: string;
          id?: string;
          login_id?: string;
          token?: string;
          role?: UserRole;
          full_name?: string;
        } | null;

        if (!payload?.ok || !payload.token || !payload.role || !payload.id) {
          return { ok: false, error: payload?.error || 'Invalid login ID or password' };
        }

        setAdminToken(payload.token);
        setAdminUser({
          id: payload.id,
          email: payload.login_id || normalized,
          full_name: payload.full_name || payload.login_id || normalized,
          phone: '',
          role: payload.role,
          avatar_url: null,
          created_at: new Date().toISOString(),
        });
        void hydrateAdminData(payload.role);
        return { ok: true, role: payload.role };
      }

      // Preview fallback when Supabase env vars are not configured
      const match = state.team.find((m) => m.email.toLowerCase() === normalized);
      const role: UserRole =
        roleOverride ||
        match?.role ||
        (normalized.includes('editor')
          ? 'editor'
          : normalized.includes('staff')
            ? 'staff'
            : 'owner');

      setAdminUser(
        match ?? {
          id: `admin-${Date.now()}`,
          email: normalized,
          full_name: role === 'owner' ? '[Owner name]' : role === 'editor' ? '[Editor name]' : '[Staff name]',
          phone: '+91 [number]',
          role,
          avatar_url: null,
          created_at: new Date().toISOString(),
        }
      );
      return { ok: true, role };
    },
    [hydrateAdminData, state.team]
  );

  const signOutAdmin = useCallback(() => {
    if (isAdminSupabaseConfigured && adminSupabase && getAdminToken()) {
      const client = adminSupabase;
      void client.rpc('admin_logout').then(
        () => {},
        () => {}
      );
    }
    handleExpiredAdminSession();
  }, [handleExpiredAdminSession]);

  const refreshAdminAccounts = useCallback(async () => {
    if (!isAdminSupabaseConfigured || !adminSupabase || adminUser?.role !== 'owner') return;
    const { data, error } = await adminSupabase.rpc('admin_list_accounts');
    if (error) {
      checkAdminError(error);
      return;
    }
    if (Array.isArray(data)) {
      setAdminAccounts(data as AdminAccount[]);
    }
  }, [adminUser?.role, checkAdminError]);

  const createAdminAccount = useCallback(
    async (loginId: string, fullName: string, role: AdminRole, tempPassword: string) => {
      const normalized = loginId.trim().toLowerCase();
      if (normalized.length < 3) {
        return { ok: false, error: 'Login ID must be at least 3 characters.' };
      }
      if (tempPassword.trim().length < 8) {
        return { ok: false, error: 'Temporary password must be at least 8 characters.' };
      }

      if (isAdminSupabaseConfigured && adminSupabase) {
        const { data, error } = await adminSupabase.rpc('admin_create_account', {
          p_login_id: normalized,
          p_full_name: fullName.trim() || normalized,
          p_role: role,
          p_temp_password: tempPassword,
        });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message || 'Could not create account.' };
        }
        if (data) {
          setAdminAccounts((prev) => [...prev, data as AdminAccount]);
        } else {
          await refreshAdminAccounts();
        }
        return { ok: true };
      }

      const now = new Date().toISOString();
      const created: AdminAccount = {
        id: `admin-${Date.now()}`,
        login_id: normalized,
        full_name: fullName.trim() || normalized,
        role,
        active: true,
        locked_until: null,
        created_at: now,
        updated_at: now,
      };
      setAdminAccounts((prev) => [...prev, created]);
      return { ok: true };
    },
    [checkAdminError, refreshAdminAccounts]
  );

  const setAdminRole = useCallback(
    async (adminId: string, role: AdminRole) => {
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.rpc('admin_set_role', {
          p_admin_id: adminId,
          p_role: role,
        });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message || 'Could not update role.' };
        }
      }
      setAdminAccounts((prev) =>
        prev.map((acc) =>
          acc.id === adminId ? { ...acc, role, updated_at: new Date().toISOString() } : acc
        )
      );
      if (adminUser?.id === adminId) {
        setAdminUser((prev) => (prev ? { ...prev, role } : prev));
      }
      return { ok: true };
    },
    [adminUser?.id, checkAdminError]
  );

  const setAdminActive = useCallback(
    async (adminId: string, active: boolean) => {
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.rpc('admin_set_active', {
          p_admin_id: adminId,
          p_active: active,
        });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message || 'Could not update account status.' };
        }
      }
      setAdminAccounts((prev) =>
        prev.map((acc) =>
          acc.id === adminId ? { ...acc, active, updated_at: new Date().toISOString() } : acc
        )
      );
      return { ok: true };
    },
    [checkAdminError]
  );

  const resetAdminPassword = useCallback(
    async (adminId: string, newPassword: string) => {
      if (newPassword.trim().length < 8) {
        return { ok: false, error: 'New password must be at least 8 characters.' };
      }
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.rpc('admin_reset_password', {
          p_admin_id: adminId,
          p_new_password: newPassword,
        });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message || 'Could not reset password.' };
        }
      }
      return { ok: true };
    },
    [checkAdminError]
  );

  const changeMyAdminPassword = useCallback(
    async (oldPassword: string, newPassword: string) => {
      if (newPassword.trim().length < 8) {
        return { ok: false, error: 'New password must be at least 8 characters.' };
      }
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.rpc('admin_change_my_password', {
          p_old_password: oldPassword,
          p_new_password: newPassword,
        });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message || 'Could not change password.' };
        }
      }
      return { ok: true };
    },
    [checkAdminError]
  );

  // Site Editor Lock / Unlock (15-min inactivity)
  const unlockEditor = useCallback(
    async (password: string) => {
      if (!adminUser || (adminUser.role !== 'owner' && adminUser.role !== 'editor')) {
        return { ok: false, error: 'Only Owner and Editor roles can unlock the Site Editor.' };
      }
      if (!password.trim()) {
        return { ok: false, error: 'Enter the editor password.' };
      }

      if (isAdminSupabaseConfigured && adminSupabase) {
        const { data, error } = await adminSupabase.rpc('unlock_editor', { p_password: password });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message || 'Incorrect editor password.' };
        }
        const expires = (data as { expires_at?: string })?.expires_at || new Date(Date.now() + 15 * 60000).toISOString();
        setEditorExpiresAt(expires);
        setNowTick(Date.now());
        return { ok: true };
      }

      const hashed = await hashSecret(password);
      // First-run claim in local preview if no editor password has been claimed yet
      if (!state.editorPasswordHash) {
        if (password.trim().length < 6) {
          return { ok: false, error: 'Choose an editor password with at least 6 characters.' };
        }
        setState((prev) => ({ ...prev, editorPasswordHash: hashed }));
      } else if (hashed !== state.editorPasswordHash) {
        return { ok: false, error: 'Incorrect editor password.' };
      }

      const expires = new Date(Date.now() + 15 * 60000).toISOString();
      setEditorExpiresAt(expires);
      setNowTick(Date.now());
      return { ok: true };
    },
    [adminUser, checkAdminError, state.editorPasswordHash]
  );

  const lockEditor = useCallback(async () => {
    if (isAdminSupabaseConfigured && adminSupabase) {
      const { error } = await adminSupabase.rpc('lock_editor');
      if (error) checkAdminError(error);
    }
    setEditorExpiresAt(null);
  }, [checkAdminError]);

  const touchEditorActivity = useCallback(() => {
    if (!editorExpiresAt) return;
    const expires = new Date(Date.now() + 15 * 60000).toISOString();
    setEditorExpiresAt(expires);
    setNowTick(Date.now());
    if (isAdminSupabaseConfigured && adminSupabase) {
      adminSupabase.rpc('touch_editor_session').then(
        ({ error }) => {
          if (error) checkAdminError(error);
        },
        () => {}
      );
    }
  }, [checkAdminError, editorExpiresAt]);

  const changeEditorPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (adminUser?.role !== 'owner') {
        return { ok: false, error: 'Only the Owner can change the editor password.' };
      }
      if (newPassword.trim().length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }

      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.rpc('change_editor_password', {
          p_current_password: currentPassword,
          p_new_password: newPassword,
        });
        if (error) {
          checkAdminError(error);
          return { ok: false, error: error.message };
        }
        setEditorExpiresAt(null);
        return { ok: true };
      }

      if (state.editorPasswordHash) {
        const currentHash = await hashSecret(currentPassword);
        if (currentHash !== state.editorPasswordHash) {
          return { ok: false, error: 'Current editor password does not match.' };
        }
      }
      const nextHash = await hashSecret(newPassword);
      setState((prev) => ({ ...prev, editorPasswordHash: nextHash }));
      setEditorExpiresAt(null);
      return { ok: true };
    },
    [adminUser, checkAdminError, state.editorPasswordHash]
  );

  // Order placement & tracking
  const placeOrder = useCallback<StoreContextValue['placeOrder']>(
    async ({
      address,
      utr,
      paymentProofDataUrl,
      paymentProofFile,
      saveAddress,
      subtotal,
      shipping,
      discount,
      total,
    }) => {
      if (saveAddress) {
        saveCustomerAddress(address);
      }

      const orderItems = cart.map((item) => ({
        product_id: item.product_id,
        product_name: item.name,
        variant: `${item.size ? `Size ${item.size}` : ''}${item.color ? ` · ${item.color}` : ''}`.replace(/^ · /, ''),
        quantity: item.quantity,
        unit_price: item.price,
        unit_price_label: item.price !== null ? `₹${item.price.toLocaleString('en-IN')}` : item.price_label,
      }));

      let proofPath: string | null = null;
      if (isSupabaseConfigured && supabase && paymentProofFile) {
        const ext = paymentProofFile.name.split('.').pop() || 'png';
        const uploadPath = `proofs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage
          .from('payment-proofs')
          .upload(uploadPath, paymentProofFile, { upsert: false });
        if (!error) {
          proofPath = uploadPath;
        }
      }

      let orderNo = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
      let orderId = `ord-${Date.now()}`;

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.rpc('create_order', {
          p_customer_name: address.full_name,
          p_customer_phone: address.mobile,
          p_customer_email: address.email,
          p_address_line_1: address.address_line_1,
          p_area_landmark: address.area_landmark,
          p_city: address.city,
          p_state: address.state,
          p_pin_code: address.pin_code,
          p_items: orderItems,
          p_subtotal: subtotal,
          p_shipping: shipping,
          p_discount: discount,
          p_total: total,
          p_coupon_code: appliedCoupon?.code || null,
          p_utr: utr,
          p_payment_proof_path: proofPath,
        });
        if (!error && data) {
          const created = data as { id: string; order_no: string };
          orderId = created.id;
          orderNo = created.order_no;
        }
      }

      const now = new Date();
      const newOrder: Order = {
        id: orderId,
        order_no: orderNo,
        user_id: customerUser?.id ?? null,
        customer_name: address.full_name,
        customer_phone: address.mobile,
        customer_email: address.email,
        address_line_1: address.address_line_1,
        area_landmark: address.area_landmark,
        city: address.city,
        state: address.state,
        pin_code: address.pin_code,
        items: orderItems,
        subtotal,
        shipping,
        discount,
        total,
        total_label: total !== null ? `₹${total.toLocaleString('en-IN')}` : '₹[amount]',
        coupon_code: appliedCoupon?.code ?? null,
        utr: utr || '[reference]',
        payment_proof_path: proofPath,
        payment_proof_preview_url: paymentProofDataUrl,
        status: 'awaiting_verification',
        courier: '',
        tracking_id: '',
        created_at: now.toISOString(),
        created_label: 'Just now',
        verified_at: null,
        packed_at: null,
        shipped_at: null,
        delivered_at: null,
      };

      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
      }));
      clearCart();
      return newOrder;
    },
    [appliedCoupon, cart, clearCart, customerUser, saveCustomerAddress]
  );

  const lookupOrder = useCallback(
    async (orderNo: string, phone: string) => {
      const cleanId = orderNo.trim().replace(/^#/, '').toLowerCase();
      const phoneDigits = phone.replace(/\D/g, '').slice(-10);

      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.rpc('get_order', {
          p_order_no: orderNo.trim().replace(/^#/, ''),
          p_phone: phone.trim(),
        });
        if (data) return data as Order;
      }

      const match = state.orders.find((o) => {
        const matchesId =
          o.order_no.toLowerCase() === cleanId ||
          o.order_no.replace(/^\[|\]$/g, '').toLowerCase() === cleanId;
        if (!matchesId) return false;
        if (!phoneDigits) return true;
        const orderDigits = o.customer_phone.replace(/\D/g, '').slice(-10);
        if (!orderDigits) return true; // Placeholder order in preview
        return orderDigits === phoneDigits;
      });
      return match ?? null;
    },
    [state.orders]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus, courier?: string, trackingId?: string) => {
      const nowLabel = new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });

      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase
          .from('orders')
          .update({
            status,
            ...(courier !== undefined ? { courier } : {}),
            ...(trackingId !== undefined ? { tracking_id: trackingId } : {}),
          })
          .eq('id', orderId);
        if (error && checkAdminError(error)) return;
      }

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status,
            courier: courier !== undefined ? courier : o.courier,
            tracking_id: trackingId !== undefined ? trackingId : o.tracking_id,
            verified_at: status === 'paid' && !o.verified_at ? nowLabel : o.verified_at,
            packed_at: status === 'packed' && !o.packed_at ? nowLabel : o.packed_at,
            shipped_at: status === 'shipped' && !o.shipped_at ? nowLabel : o.shipped_at,
            delivered_at: status === 'delivered' && !o.delivered_at ? nowLabel : o.delivered_at,
          };
        }),
      }));
    },
    [checkAdminError]
  );

  const saveProduct = useCallback(
    async (product: Product) => {
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.from('products').upsert(product);
        if (error && checkAdminError(error)) return;
      }
      setState((prev) => {
        const exists = prev.products.some((p) => p.id === product.id);
        return {
          ...prev,
          products: exists
            ? prev.products.map((p) => (p.id === product.id ? product : p))
            : [product, ...prev.products],
        };
      });
    },
    [checkAdminError]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.from('products').delete().eq('id', productId);
        if (error && checkAdminError(error)) return;
      }
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));
    },
    [checkAdminError]
  );

  const importProductsCsv = useCallback(
    async (csvText: string) => {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) return 0;

      const newProducts: Product[] = [];
      for (let i = 1; i < lines.length; i += 1) {
        const cols = lines[i].split(',').map((c) => c.trim());
        if (!cols[0]) continue;
        const parsedPrice = cols[1] && !Number.isNaN(Number(cols[1])) ? Number(cols[1]) : null;
        const parsedStock = cols[3] && !Number.isNaN(Number(cols[3])) ? Number(cols[3]) : 10;
        newProducts.push({
          id: `prod-csv-${Date.now()}-${i}`,
          name: cols[0],
          slug: `${cols[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i}`,
          description: cols[4] || '[Short product description from the admin panel.]',
          specifications: '',
          shipping_returns: '',
          images: [],
          price: parsedPrice,
          price_label: parsedPrice !== null ? `₹${parsedPrice.toLocaleString('en-IN')}` : '₹[amount]',
          mrp: null,
          mrp_label: '₹[MRP]',
          sku: cols[2] || `SKU-${i}`,
          stock: parsedStock,
          low_stock_threshold: 5,
          sizes: ['S', 'M', 'L', 'XL'],
          colors: ['Colour 1', 'Colour 2'],
          visible: true,
          featured: false,
          on_sale: false,
          category_id: 'cat-1',
          seo_title: cols[0],
          meta_description: '',
          created_at: new Date().toISOString(),
        });
      }

      if (newProducts.length > 0) {
        if (isAdminSupabaseConfigured && adminSupabase) {
          const { error } = await adminSupabase.from('products').insert(newProducts);
          if (error && checkAdminError(error)) return 0;
        }
        setState((prev) => ({
          ...prev,
          products: [...newProducts, ...prev.products],
        }));
      }
      return newProducts.length;
    },
    [checkAdminError]
  );

  const updateSettings = useCallback(
    async (partial: Partial<SiteSettings>, auditMessage?: string) => {
      const previous = state.settings;
      const next: SiteSettings = {
        ...state.settings,
        ...partial,
        updated_at: new Date().toISOString(),
      };
      const actor = adminUser?.full_name || '[User]';
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase
          .from('site_settings')
          .update(partial)
          .eq('id', 'default');
        if (error && checkAdminError(error)) return;
        if (auditMessage) {
          await adminSupabase.from('audit_log').insert({
            actor_id: adminUser?.id ?? null,
            actor_name: actor,
            action_summary: `${actor} ${auditMessage}`,
            entity_type: 'site_settings',
            previous_snapshot: previous,
          });
        }
      }
      setState((prev) => ({
        ...prev,
        settings: next,
        auditLog: auditMessage
          ? [
              {
                id: `aud-${Date.now()}`,
                actor_name: actor,
                action_summary: `${actor} ${auditMessage}`,
                entity_type: 'site_settings',
                previous_snapshot: previous,
                created_at: new Date().toISOString(),
              },
              ...prev.auditLog,
            ]
          : prev.auditLog,
      }));
    },
    [adminUser, checkAdminError, state.settings]
  );

  const updateSections = useCallback(
    async (nextSections: HomepageSection[], auditMessage?: string) => {
      const previous = state.sections;
      const normalized = nextSections.map((s, idx) => ({ ...s, sort_order: idx + 1 }));
      const actor = adminUser?.full_name || '[User]';
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.from('homepage_sections').upsert(normalized);
        if (error && checkAdminError(error)) return;
        if (auditMessage) {
          await adminSupabase.from('audit_log').insert({
            actor_id: adminUser?.id ?? null,
            actor_name: actor,
            action_summary: `${actor} ${auditMessage}`,
            entity_type: 'homepage_sections',
            previous_snapshot: previous,
          });
        }
      }
      setState((prev) => ({
        ...prev,
        sections: normalized,
        auditLog: auditMessage
          ? [
              {
                id: `aud-${Date.now()}`,
                actor_name: actor,
                action_summary: `${actor} ${auditMessage}`,
                entity_type: 'homepage_sections',
                previous_snapshot: previous,
                created_at: new Date().toISOString(),
              },
              ...prev.auditLog,
            ]
          : prev.auditLog,
      }));
    },
    [adminUser, checkAdminError, state.sections]
  );

  const updateMenus = useCallback(
    async (nextMenus: SiteMenu[]) => {
      const previous = state.menus;
      const actor = adminUser?.full_name || '[User]';
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.from('menus').upsert(nextMenus);
        if (error && checkAdminError(error)) return;
        await adminSupabase.from('audit_log').insert({
          actor_id: adminUser?.id ?? null,
          actor_name: actor,
          action_summary: `${actor} updated navigation menus`,
          entity_type: 'menus',
          previous_snapshot: previous,
        });
      }
      setState((prev) => ({
        ...prev,
        menus: nextMenus,
        auditLog: [
          {
            id: `aud-${Date.now()}`,
            actor_name: actor,
            action_summary: `${actor} updated navigation menus`,
            entity_type: 'menus',
            previous_snapshot: previous,
            created_at: new Date().toISOString(),
          },
          ...prev.auditLog,
        ],
      }));
    },
    [adminUser, checkAdminError, state.menus]
  );

  const updatePage = useCallback(
    async (page: SitePage) => {
      const previous = state.pages;
      const actor = adminUser?.full_name || '[User]';
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.from('pages').upsert(page);
        if (error && checkAdminError(error)) return;
        await adminSupabase.from('audit_log').insert({
          actor_id: adminUser?.id ?? null,
          actor_name: actor,
          action_summary: `${actor} updated ${page.title}`,
          entity_type: 'pages',
          previous_snapshot: previous,
        });
      }
      setState((prev) => ({
        ...prev,
        pages: prev.pages.map((p) => (p.slug === page.slug ? page : p)),
        auditLog: [
          {
            id: `aud-${Date.now()}`,
            actor_name: actor,
            action_summary: `${actor} updated ${page.title}`,
            entity_type: 'pages',
            previous_snapshot: previous,
            created_at: new Date().toISOString(),
          },
          ...prev.auditLog,
        ],
      }));
    },
    [adminUser, checkAdminError, state.pages]
  );

  const toggleCoupon = useCallback(
    async (id: string) => {
      const target = state.coupons.find((c) => c.id === id);
      if (target && isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase
          .from('coupons')
          .update({ active: !target.active })
          .eq('id', id);
        if (error && checkAdminError(error)) return;
      }
      setState((prev) => ({
        ...prev,
        coupons: prev.coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
      }));
    },
    [checkAdminError, state.coupons]
  );

  const createCoupon = useCallback(
    async (coupon: Omit<Coupon, 'id'>) => {
      const created: Coupon = { ...coupon, id: `coup-${Date.now()}` };
      if (isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase.from('coupons').insert(created);
        if (error && checkAdminError(error)) return;
      }
      setState((prev) => ({ ...prev, coupons: [created, ...prev.coupons] }));
    },
    [checkAdminError]
  );

  const toggleBanner = useCallback(
    async (id: string) => {
      const target = state.banners.find((b) => b.id === id);
      if (target && isAdminSupabaseConfigured && adminSupabase) {
        const { error } = await adminSupabase
          .from('banners')
          .update({ active: !target.active })
          .eq('id', id);
        if (error && checkAdminError(error)) return;
      }
      setState((prev) => ({
        ...prev,
        banners: prev.banners.map((b) => (b.id === id ? { ...b, active: !b.active } : b)),
      }));
    },
    [checkAdminError, state.banners]
  );

  const revertAuditEntry = useCallback(
    async (auditId: string) => {
      const entry = state.auditLog.find((a) => a.id === auditId);
      if (!entry || !entry.previous_snapshot) return;

      if (isAdminSupabaseConfigured && adminSupabase) {
        if (entry.entity_type === 'homepage_sections') {
          await adminSupabase
            .from('homepage_sections')
            .upsert(entry.previous_snapshot as HomepageSection[]);
        } else if (entry.entity_type === 'site_settings') {
          await adminSupabase
            .from('site_settings')
            .update(entry.previous_snapshot as Partial<SiteSettings>)
            .eq('id', 'default');
        } else if (entry.entity_type === 'menus') {
          await adminSupabase.from('menus').upsert(entry.previous_snapshot as SiteMenu[]);
        } else if (entry.entity_type === 'pages') {
          await adminSupabase.from('pages').upsert(entry.previous_snapshot as SitePage[]);
        }
        const { error } = await adminSupabase
          .from('audit_log')
          .update({ reverted: true })
          .eq('id', auditId);
        if (error && checkAdminError(error)) return;
      }

      setState((prev) => {
        const next = { ...prev };
        if (entry.entity_type === 'homepage_sections') {
          next.sections = entry.previous_snapshot as HomepageSection[];
        } else if (entry.entity_type === 'site_settings') {
          next.settings = entry.previous_snapshot as SiteSettings;
        } else if (entry.entity_type === 'menus') {
          next.menus = entry.previous_snapshot as SiteMenu[];
        } else if (entry.entity_type === 'pages') {
          next.pages = entry.previous_snapshot as SitePage[];
        }
        next.auditLog = prev.auditLog.map((a) =>
          a.id === auditId ? { ...a, reverted: true } : a
        );
        return next;
      });
    },
    [checkAdminError, state.auditLog]
  );

  const subscribeNewsletter = useCallback(async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      subscribers: prev.subscribers.includes(trimmed)
        ? prev.subscribers
        : [trimmed, ...prev.subscribers],
    }));
  }, []);

  const submitContactForm = useCallback(
    async (data: { name: string; mobile: string; email: string; message: string }) => {
      setState((prev) => ({
        ...prev,
        contactMessages: [
          { ...data, id: `msg-${Date.now()}`, created_at: new Date().toISOString() },
          ...prev.contactMessages,
        ],
      }));
    },
    []
  );

  const completeSetupWizard = useCallback<StoreContextValue['completeSetupWizard']>(
    async ({
      businessName,
      primaryColor,
      industry,
      logoUrl,
      ownerName,
      ownerLoginId,
      ownerPassword,
      editorPassword,
    }) => {
      if (!isAdminSupabaseConfigured || !adminSupabase) {
        throw new Error(
          'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY first.'
        );
      }

      const safeName = businessName.trim();
      const safeColor = primaryColor.trim() || '#1F6F5C';
      const safeLoginId = ownerLoginId.trim().toLowerCase();
      const safeOwnerName = ownerName.trim() || safeLoginId;

      // 1. Save branding, owner account (bcrypt in admin_accounts), hashed editor password,
      //    and setup_complete = true strictly via complete_setup RPC (no Supabase Auth needed)
      const { data, error } = await adminSupabase.rpc('complete_setup', {
        p_business_name: safeName,
        p_primary_color: safeColor,
        p_industry: industry.trim(),
        p_logo_url: logoUrl,
        p_owner_login_id: safeLoginId,
        p_owner_name: safeOwnerName,
        p_owner_password: ownerPassword,
        p_editor_password: editorPassword,
      });

      if (error) {
        console.error('[Setup Wizard] complete_setup RPC failed:', error);
        throw new Error(error.message || 'Unable to complete store setup.');
      }

      // 2. Sign the newly created owner in immediately via admin_login
      const { data: loginData, error: loginError } = await adminSupabase.rpc('admin_login', {
        p_login_id: safeLoginId,
        p_password: ownerPassword,
      });

      const loginPayload = loginData as {
        ok?: boolean;
        error?: string;
        id?: string;
        login_id?: string;
        token?: string;
        role?: UserRole;
        full_name?: string;
      } | null;

      if (loginError || !loginPayload?.ok || !loginPayload.token) {
        throw new Error(
          loginError?.message ||
            loginPayload?.error ||
            'Store setup succeeded, but signing into the owner account failed. Please sign in at /admin/login.'
        );
      }

      setAdminToken(loginPayload.token);

      const result = (data ?? {}) as {
        owner_id?: string;
        login_id?: string;
        owner_name?: string;
        business_name?: string;
      };

      const ownerProfile: Profile = {
        id: loginPayload.id || result.owner_id || `owner-${Date.now()}`,
        email: loginPayload.login_id || result.login_id || safeLoginId,
        full_name: loginPayload.full_name || result.owner_name || safeOwnerName,
        phone: '',
        role: 'owner',
        avatar_url: null,
        created_at: new Date().toISOString(),
      };

      // Cache setup_complete = true in memory immediately after database confirmation
      cachedSetupStatus = 'complete';
      setSetupError(null);
      setSetupStatus('complete');

      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          business_name: result.business_name || safeName,
          primary_color: safeColor,
          industry: industry.trim(),
          logo_url: logoUrl,
          upi_payee_name: result.business_name || safeName,
          seo_title: result.business_name || safeName,
          updated_at: new Date().toISOString(),
        },
        pages: prev.pages.map((p) =>
          p.slug === 'about' ? { ...p, title: `About ${result.business_name || safeName}` } : p
        ),
      }));

      setAdminUser(ownerProfile);
      setAdminAuthReady(true);
      void hydrateAdminData('owner');
    },
    [hydrateAdminData]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      isSupabaseMode: isSupabaseConfigured,
      setupStatus,
      setupError,
      retrySetupCheck,
      settings: state.settings,
      sections: [...state.sections].sort((a, b) => a.sort_order - b.sort_order),
      categories: [...state.categories].sort((a, b) => a.sort_order - b.sort_order),
      products: state.products,
      menus: state.menus,
      pages: state.pages,
      orders: state.orders,
      coupons: state.coupons,
      banners: state.banners,
      team: state.team,
      customers,
      auditLog: state.auditLog,
      cart,
      appliedCouponCode,
      appliedCoupon,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      applyCouponCode,
      clearCoupon,
      customerUser,
      signInCustomer,
      signUpCustomer,
      signOutCustomer,
      saveCustomerAddress,
      adminUser,
      adminAuthReady,
      adminAccounts,
      signInAdmin,
      signOutAdmin,
      handleExpiredAdminSession,
      refreshAdminAccounts,
      createAdminAccount,
      setAdminRole,
      setAdminActive,
      resetAdminPassword,
      changeMyAdminPassword,
      hasEditorPasswordConfigured: isAdminSupabaseConfigured || Boolean(state.editorPasswordHash),
      editorUnlocked,
      editorMinutesLeft,
      unlockEditor,
      lockEditor,
      touchEditorActivity,
      changeEditorPassword,
      placeOrder,
      lookupOrder,
      updateOrderStatus,
      saveProduct,
      deleteProduct,
      importProductsCsv,
      updateSettings,
      updateSections,
      updateMenus,
      updatePage,
      toggleCoupon,
      createCoupon,
      toggleBanner,
      revertAuditEntry,
      subscribeNewsletter,
      submitContactForm,
      completeSetupWizard,
    }),
    [
      setupStatus,
      setupError,
      retrySetupCheck,
      state,
      customers,
      cart,
      appliedCouponCode,
      appliedCoupon,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      applyCouponCode,
      clearCoupon,
      customerUser,
      signInCustomer,
      signUpCustomer,
      signOutCustomer,
      saveCustomerAddress,
      adminUser,
      adminAuthReady,
      adminAccounts,
      signInAdmin,
      signOutAdmin,
      handleExpiredAdminSession,
      refreshAdminAccounts,
      createAdminAccount,
      setAdminRole,
      setAdminActive,
      resetAdminPassword,
      changeMyAdminPassword,
      editorUnlocked,
      editorMinutesLeft,
      unlockEditor,
      lockEditor,
      touchEditorActivity,
      changeEditorPassword,
      placeOrder,
      lookupOrder,
      updateOrderStatus,
      saveProduct,
      deleteProduct,
      importProductsCsv,
      updateSettings,
      updateSections,
      updateMenus,
      updatePage,
      toggleCoupon,
      createCoupon,
      toggleBanner,
      revertAuditEntry,
      subscribeNewsletter,
      submitContactForm,
      completeSetupWizard,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
