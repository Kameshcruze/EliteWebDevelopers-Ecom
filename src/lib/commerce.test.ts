import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppTemplate,
  buildWhatsAppUrl,
  calculateCartTotals,
  canAccessAdminSection,
  formatInr,
  getEditorMinutesRemaining,
  isSafeUrl,
  normalizeWhatsAppNumber,
  validateCheckoutInput,
} from './commerce';
import type { CartItem, Coupon, DeliveryAddress } from '../types';

test('normalizeWhatsAppNumber prepends 91 for 10-digit Indian numbers', () => {
  assert.equal(normalizeWhatsAppNumber('98765 43210'), '919876543210');
  assert.equal(normalizeWhatsAppNumber('+91 98765-43210'), '919876543210');
  assert.equal(normalizeWhatsAppNumber(''), '');
});

test('formatInr formats Indian rupee amounts and keeps neutral fallback', () => {
  assert.equal(formatInr(125000), '₹1,25,000');
  assert.equal(formatInr(null), '₹[amount]');
  assert.equal(formatInr(undefined, '₹[0]'), '₹[0]');
});

test('calculateCartTotals handles percentage, fixed, free shipping, and min order', () => {
  const items: CartItem[] = [
    {
      product_id: 'p1',
      name: 'Product name',
      price: 500,
      price_label: '₹500',
      size: 'M',
      color: 'Colour 1',
      quantity: 2,
      image_url: null,
    },
  ];
  const settings = { flat_shipping_amount: 80, free_shipping_above: 1500 };

  const base = calculateCartTotals(items, settings, null);
  assert.equal(base.subtotal, 1000);
  assert.equal(base.shipping, 80);
  assert.equal(base.discount, 0);
  assert.equal(base.total, 1080);

  const percentCoupon: Coupon = {
    id: 'c1',
    code: 'CODE10',
    discount_type: 'percent',
    discount_value: 10,
    display_label: '10% off',
    min_order: 500,
    expires_at: '2030-01-01',
    active: true,
  };
  const withPercent = calculateCartTotals(items, settings, percentCoupon, '2026-01-01T00:00:00Z');
  assert.equal(withPercent.discount, 100);
  assert.equal(withPercent.total, 980);
  assert.equal(withPercent.couponError, null);

  const freeShipCoupon: Coupon = {
    id: 'c2',
    code: 'FREESHIP',
    discount_type: 'free_shipping',
    discount_value: 0,
    display_label: 'Free shipping',
    min_order: 0,
    expires_at: '2030-01-01',
    active: true,
  };
  const withFreeShip = calculateCartTotals(items, settings, freeShipCoupon, '2026-01-01T00:00:00Z');
  assert.equal(withFreeShip.shipping, 0);
  assert.equal(withFreeShip.total, 1000);

  const expiredCoupon: Coupon = {
    ...percentCoupon,
    expires_at: '2020-01-01',
  };
  const withExpired = calculateCartTotals(items, settings, expiredCoupon, '2026-01-01T00:00:00Z');
  assert.equal(withExpired.discount, 0);
  assert.ok(withExpired.couponError?.includes('expired'));
});

test('calculateCartTotals preserves placeholder pricing when prices are unset', () => {
  const placeholderItems: CartItem[] = [
    {
      product_id: 'p1',
      name: 'Product name',
      price: null,
      price_label: '₹[amount]',
      size: 'M',
      color: 'Colour 1',
      quantity: 3,
      image_url: null,
    },
  ];
  const res = calculateCartTotals(
    placeholderItems,
    { flat_shipping_amount: null, free_shipping_above: null },
    null
  );
  assert.equal(res.itemCount, 3);
  assert.equal(res.hasNumericPricing, false);
  assert.equal(res.total, null);
});

test('validateCheckoutInput enforces required delivery, 6-digit PIN, UTR, and screenshot', () => {
  const emptyAddress: DeliveryAddress = {
    full_name: '',
    mobile: '123',
    email: 'bad-email',
    address_line_1: '',
    area_landmark: '',
    city: '',
    state: '',
    pin_code: '5600',
  };
  const settings = {
    require_mobile: true,
    require_full_address: true,
    require_pin: true,
    upi_enabled: true,
    require_utr: true,
    require_payment_screenshot: true,
  };

  const errors = validateCheckoutInput(emptyAddress, '', false, settings);
  assert.ok(errors.full_name);
  assert.ok(errors.mobile);
  assert.ok(errors.email);
  assert.ok(errors.address_line_1);
  assert.ok(errors.pin_code);
  assert.ok(errors.utr);
  assert.ok(errors.payment_proof);

  const validAddress: DeliveryAddress = {
    full_name: 'Buyer One',
    mobile: '+91 9876543210',
    email: 'buyer@example.com',
    address_line_1: '12 Main Road',
    area_landmark: 'Near Central Park',
    city: 'Bengaluru',
    state: 'Karnataka',
    pin_code: '560001',
  };
  const validErrors = validateCheckoutInput(validAddress, '123456789012', true, settings);
  assert.deepEqual(validErrors, {});
});

test('WhatsApp templates and URL builder produce encoded wa.me links', () => {
  const msg = buildWhatsAppTemplate(
    'shipped',
    {
      customer_name: 'Asha',
      order_no: '1042',
      courier: 'Delhivery',
      tracking_id: 'TRK9981',
    },
    'Sample Shop'
  );
  assert.ok(msg.includes('Asha'));
  assert.ok(msg.includes('#1042'));
  assert.ok(msg.includes('Delhivery'));
  assert.ok(msg.includes('TRK9981'));

  const url = buildWhatsAppUrl('9876543210', msg);
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(url.includes(encodeURIComponent('TRK9981')));
});

test('isSafeUrl blocks javascript: and allows relative, https, and safe data images', () => {
  assert.equal(isSafeUrl('/shop'), true);
  assert.equal(isSafeUrl('https://wa.me/919876543210'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>', true), false);
  assert.equal(isSafeUrl('data:image/png;base64,iVBORw0KGgo=', true), true);
});

test('getEditorMinutesRemaining computes inactivity expiry accurately', () => {
  const now = Date.parse('2026-11-26T10:00:00Z');
  assert.equal(getEditorMinutesRemaining('2026-11-26T10:14:00Z', now), 14);
  assert.equal(getEditorMinutesRemaining('2026-11-26T09:59:00Z', now), 0);
  assert.equal(getEditorMinutesRemaining(null, now), 0);
});

test('canAccessAdminSection enforces owner, editor, and staff RBAC matrix', () => {
  assert.equal(canAccessAdminSection('owner', 'users'), true);
  assert.equal(canAccessAdminSection('owner', 'site_editor'), true);

  assert.equal(canAccessAdminSection('editor', 'site_editor'), true);
  assert.equal(canAccessAdminSection('editor', 'orders'), false);
  assert.equal(canAccessAdminSection('editor', 'settings'), false);

  assert.equal(canAccessAdminSection('staff', 'orders'), true);
  assert.equal(canAccessAdminSection('staff', 'products'), true);
  assert.equal(canAccessAdminSection('staff', 'site_editor'), false);
  assert.equal(canAccessAdminSection('staff', 'users'), false);

  assert.equal(canAccessAdminSection('customer', 'dashboard'), false);
});

test('resolveSetupStatusFromQuery only marks incomplete on succeeded empty/false query, never on error', async () => {
  const { resolveSetupStatusFromQuery } = await import('./commerce');

  assert.deepEqual(
    resolveSetupStatusFromQuery({ data: { key: 'setup_complete', value: true }, error: null }),
    { status: 'complete', errorMessage: null }
  );

  assert.deepEqual(
    resolveSetupStatusFromQuery({ data: { key: 'setup_complete', value: false }, error: null }),
    { status: 'incomplete', errorMessage: null }
  );

  assert.deepEqual(
    resolveSetupStatusFromQuery({ data: null, error: null }),
    { status: 'incomplete', errorMessage: null }
  );

  const errRes = resolveSetupStatusFromQuery({
    data: null,
    error: { message: 'permission denied for table site_settings' },
  });
  assert.equal(errRes.status, 'error');
  assert.equal(errRes.errorMessage, 'permission denied for table site_settings');
});

test('getSetupRouteDecision blocks /setup after completion and never redirects to /setup on error', async () => {
  const { getSetupRouteDecision } = await import('./commerce');

  assert.equal(getSetupRouteDecision('loading', '/'), 'render_loading');
  assert.equal(getSetupRouteDecision('error', '/'), 'render_error');
  assert.equal(getSetupRouteDecision('error', '/setup'), 'render_error');

  assert.equal(getSetupRouteDecision('incomplete', '/'), 'redirect_setup');
  assert.equal(getSetupRouteDecision('incomplete', '/admin'), 'redirect_setup');
  assert.equal(getSetupRouteDecision('incomplete', '/setup'), 'render_app');

  assert.equal(getSetupRouteDecision('complete', '/setup'), 'redirect_home');
  assert.equal(getSetupRouteDecision('complete', '/'), 'render_app');
  assert.equal(getSetupRouteDecision('complete', '/admin'), 'render_app');
});

test('isAdminSessionExpiredError detects invalid/expired admin session errors without false positives', async () => {
  const { isAdminSessionExpiredError } = await import('./adminSupabase');

  assert.equal(isAdminSessionExpiredError({ message: 'Invalid or expired admin session' }), true);
  assert.equal(isAdminSessionExpiredError('Admin authentication required'), true);
  assert.equal(isAdminSessionExpiredError({ message: 'Session expired' }), true);

  assert.equal(isAdminSessionExpiredError({ message: 'Invalid editor password' }), false);
  assert.equal(isAdminSessionExpiredError({ message: 'new row violates row-level security policy' }), false);
  assert.equal(isAdminSessionExpiredError(null), false);
});


