import type {
  CartItem,
  Coupon,
  DeliveryAddress,
  Order,
  OrderStatus,
  SiteSettings,
  UserRole,
} from '../types';

export type WhatsAppTemplateKey = 'payment_received' | 'packed' | 'shipped' | 'delivered';

/**
 * Normalizes an Indian mobile number for wa.me links (strips non-digits, prepends 91 if 10 digits).
 */
export function normalizeWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/**
 * Formats an INR amount or returns the neutral placeholder when numeric amount is unset.
 */
export function formatInr(amount: number | null | undefined, fallback = '₹[amount]'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return fallback;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Calculates cart subtotal, shipping, discount, and grand total.
 * Returns null numeric values if all items use placeholder pricing so UI preserves ₹[amount].
 */
export function calculateCartTotals(
  items: CartItem[],
  settings: Pick<SiteSettings, 'flat_shipping_amount' | 'free_shipping_above'>,
  coupon: Coupon | null,
  nowIso: string = new Date().toISOString()
): {
  itemCount: number;
  hasNumericPricing: boolean;
  subtotal: number | null;
  shipping: number | null;
  discount: number | null;
  total: number | null;
  couponError: string | null;
} {
  const itemCount = items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  if (items.length === 0) {
    return {
      itemCount: 0,
      hasNumericPricing: true,
      subtotal: 0,
      shipping: 0,
      discount: 0,
      total: 0,
      couponError: null,
    };
  }

  const hasNumericPricing = items.every(
    (item) => typeof item.price === 'number' && !Number.isNaN(item.price)
  );

  if (!hasNumericPricing) {
    return {
      itemCount,
      hasNumericPricing: false,
      subtotal: null,
      shipping: null,
      discount: null,
      total: null,
      couponError: null,
    };
  }

  const subtotal = items.reduce((sum, item) => sum + (item.price ?? 0) * item.quantity, 0);

  let shipping = settings.flat_shipping_amount ?? 0;
  if (
    settings.free_shipping_above !== null &&
    settings.free_shipping_above > 0 &&
    subtotal >= settings.free_shipping_above
  ) {
    shipping = 0;
  }

  let discount = 0;
  let couponError: string | null = null;

  if (coupon) {
    if (!coupon.active) {
      couponError = 'This coupon is currently inactive.';
    } else if (coupon.expires_at && coupon.expires_at !== '[date]') {
      const expTime = Date.parse(coupon.expires_at);
      if (!Number.isNaN(expTime) && expTime < Date.parse(nowIso)) {
        couponError = 'This coupon has expired.';
      }
    }

    if (!couponError && coupon.min_order > 0 && subtotal < coupon.min_order) {
      couponError = `Minimum order of ${formatInr(coupon.min_order)} required.`;
    }

    if (!couponError) {
      if (coupon.discount_type === 'percent') {
        discount = Math.round((subtotal * coupon.discount_value) / 100);
      } else if (coupon.discount_type === 'fixed') {
        discount = Math.min(subtotal, coupon.discount_value);
      } else if (coupon.discount_type === 'free_shipping') {
        discount = shipping;
        shipping = 0;
      }
    }
  }

  const total = Math.max(0, subtotal + shipping - (coupon?.discount_type === 'free_shipping' ? 0 : discount));

  return {
    itemCount,
    hasNumericPricing: true,
    subtotal,
    shipping,
    discount,
    total,
    couponError,
  };
}

/**
 * Validates checkout delivery and UPI payment fields according to SiteSettings.
 */
export function validateCheckoutInput(
  address: DeliveryAddress,
  utr: string,
  hasProofFile: boolean,
  settings: Pick<
    SiteSettings,
    | 'require_mobile'
    | 'require_full_address'
    | 'require_pin'
    | 'upi_enabled'
    | 'require_utr'
    | 'require_payment_screenshot'
  >
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!address.full_name.trim()) {
    errors.full_name = 'Full name is required.';
  }

  const phoneDigits = address.mobile.replace(/\D/g, '');
  if (settings.require_mobile) {
    if (phoneDigits.length < 10 || phoneDigits.length > 13) {
      errors.mobile = 'Enter a valid 10-digit WhatsApp mobile number.';
    }
  }

  if (address.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (settings.require_full_address) {
    if (!address.address_line_1.trim()) {
      errors.address_line_1 = 'Address line 1 is required.';
    }
    if (!address.area_landmark.trim()) {
      errors.area_landmark = 'Area and landmark is required.';
    }
    if (!address.city.trim()) {
      errors.city = 'City is required.';
    }
    if (!address.state.trim()) {
      errors.state = 'State is required.';
    }
  }

  if (settings.require_pin) {
    if (!/^\d{6}$/.test(address.pin_code.trim())) {
      errors.pin_code = 'Enter a valid 6-digit PIN code.';
    }
  }

  if (settings.upi_enabled) {
    if (settings.require_utr && utr.trim().length < 6) {
      errors.utr = 'Enter your UPI UTR / transaction reference ID.';
    }
    if (settings.require_payment_screenshot && !hasProofFile) {
      errors.payment_proof = 'Please upload your payment screenshot.';
    }
  }

  return errors;
}

/**
 * Builds pre-filled WhatsApp message templates for order updates.
 */
export function buildWhatsAppTemplate(
  template: WhatsAppTemplateKey,
  order: Pick<Order, 'customer_name' | 'order_no' | 'courier' | 'tracking_id'>,
  businessName: string
): string {
  const name = order.customer_name || '[Name]';
  const id = order.order_no || '[ID]';
  const shop = businessName || '[Business Name]';

  switch (template) {
    case 'payment_received':
      return `Hi ${name}, we have received your payment for order #${id}. We will pack it shortly. – ${shop}`;
    case 'packed':
      return `Hi ${name}, your order #${id} has been packed and is getting ready for dispatch. – ${shop}`;
    case 'shipped': {
      const courier = order.courier || '[courier name]';
      const tracking = order.tracking_id || '[tracking ID]';
      return `Hi ${name}, your order #${id} has been shipped via ${courier}. Tracking ID: ${tracking}. – ${shop}`;
    }
    case 'delivered':
      return `Hi ${name}, your order #${id} has been delivered. Thank you for shopping with ${shop}!`;
  }
}

/**
 * Builds a safe https://wa.me/<number>?text=<encoded> link.
 */
export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

/**
 * Validates URLs before rendering in href or src to block javascript: or unsafe schemes.
 */
export function isSafeUrl(url: string | null | undefined, allowDataImage = false): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Computes remaining whole minutes for a 15-minute inactivity Site Editor session.
 */
export function getEditorMinutesRemaining(
  expiresAtIso: string | null,
  nowMs: number = Date.now()
): number {
  if (!expiresAtIso) return 0;
  const diffMs = Date.parse(expiresAtIso) - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return 0;
  return Math.max(1, Math.ceil(diffMs / 60000));
}

/**
 * Role-based access check matching Supabase RLS rules.
 */
export function canAccessAdminSection(
  role: UserRole | null,
  section:
    | 'dashboard'
    | 'orders'
    | 'products'
    | 'customers'
    | 'marketing'
    | 'site_editor'
    | 'settings'
    | 'users'
): boolean {
  if (!role || role === 'customer') return false;
  if (role === 'owner') return true;
  if (role === 'editor') {
    return section === 'site_editor';
  }
  if (role === 'staff') {
    return section === 'dashboard' || section === 'orders' || section === 'products';
  }
  return false;
}

/**
 * Maps order status enum to badge tone and human label matching the design system.
 */
export function getOrderStatusMeta(status: OrderStatus): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch (status) {
    case 'awaiting_verification':
      return {
        label: 'Awaiting verification',
        shortLabel: 'Verify payment',
        badgeClass: 'badge-yellow',
      };
    case 'paid':
      return { label: 'Paid', shortLabel: 'Paid', badgeClass: 'badge-green' };
    case 'packed':
      return { label: 'Packed', shortLabel: 'Packed', badgeClass: 'badge-grey' };
    case 'shipped':
      return { label: 'Shipped', shortLabel: 'Shipped', badgeClass: 'badge-blue' };
    case 'out_for_delivery':
      return {
        label: 'Out for delivery',
        shortLabel: 'Out for delivery',
        badgeClass: 'badge-blue',
      };
    case 'delivered':
      return { label: 'Delivered', shortLabel: 'Delivered', badgeClass: 'badge-green' };
    case 'rejected':
      return { label: 'Rejected', shortLabel: 'Rejected', badgeClass: 'badge-red' };
    case 'cancelled':
      return { label: 'Cancelled', shortLabel: 'Cancelled', badgeClass: 'badge-grey' };
  }
}

export type SetupStatus = 'loading' | 'incomplete' | 'complete' | 'error';

/**
 * Resolves store setup state strictly from the database query result for
 * site_settings (key = 'setup_complete').
 *
 * - Any query error -> 'error' (NEVER 'incomplete' / never redirect to /setup)
 * - Query succeeds with value === true -> 'complete'
 * - Query succeeds with no row or value !== true -> 'incomplete'
 */
export function resolveSetupStatusFromQuery(result: {
  data?: { key?: string | null; value?: unknown } | null;
  error?: { message?: string } | null;
}): { status: 'incomplete' | 'complete' | 'error'; errorMessage: string | null } {
  if (result.error) {
    return {
      status: 'error',
      errorMessage: result.error.message || 'Unable to verify store setup status.',
    };
  }

  if (result.data && (result.data.value === true || result.data.value === 'true')) {
    return { status: 'complete', errorMessage: null };
  }

  return { status: 'incomplete', errorMessage: null };
}

/**
 * Determines top-level app routing behavior based on database-backed setupStatus.
 */
export function getSetupRouteDecision(
  setupStatus: SetupStatus,
  pathname: string
): 'render_loading' | 'render_error' | 'redirect_setup' | 'redirect_home' | 'render_app' {
  if (setupStatus === 'loading') return 'render_loading';
  if (setupStatus === 'error') return 'render_error';
  if (setupStatus === 'incomplete') {
    return pathname === '/setup' ? 'render_app' : 'redirect_setup';
  }
  // setupStatus === 'complete': /setup must redirect home for everyone
  return pathname === '/setup' ? 'redirect_home' : 'render_app';
}

