import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { UpiQrDisplay } from '../../components/ui/UpiQrDisplay';
import { useStore } from '../../context/StoreContext';
import { calculateCartTotals, formatInr, validateCheckoutInput } from '../../lib/commerce';
import type { DeliveryAddress } from '../../types';

export function CheckoutPage() {
  const { cart, settings, appliedCoupon, customerUser, placeOrder } = useStore();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const saved = customerUser?.saved_address;
  const [address, setAddress] = useState<DeliveryAddress>({
    full_name: saved && saved.full_name !== '[Full name]' ? saved.full_name : '',
    mobile: saved && saved.mobile !== '[+91 mobile number]' ? saved.mobile : '',
    email: saved && saved.email !== '[email]' ? saved.email : '',
    address_line_1:
      saved && saved.address_line_1 !== '[House no, street, area, landmark]'
        ? saved.address_line_1
        : '',
    area_landmark: saved?.area_landmark || '',
    city: saved && saved.city !== '[City]' ? saved.city : '',
    state: saved && saved.state !== '[State]' ? saved.state : '',
    pin_code: saved && saved.pin_code !== '[PIN code]' ? saved.pin_code : '',
  });
  const [saveAddress, setSaveAddress] = useState(true);
  const [utr, setUtr] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const totals = calculateCartTotals(cart, settings, appliedCoupon);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, payment_proof: 'Please select an image file.' }));
      return;
    }
    setProofFile(file);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.payment_proof;
      return next;
    });
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const updateField = (field: keyof DeliveryAddress, value: string) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const validationErrors = validateCheckoutInput(
      address,
      utr,
      Boolean(proofPreview || proofFile),
      settings
    );
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        address,
        utr: utr.trim(),
        paymentProofDataUrl: proofPreview,
        paymentProofFile: proofFile,
        saveAddress,
        subtotal: totals.subtotal,
        shipping: totals.shipping,
        discount: totals.discount,
        total: totals.total,
      });
      navigate(`/order-received/${encodeURIComponent(order.order_no)}`);
    } finally {
      setSubmitting(false);
    }
  };

  const totalDisplay = totals.hasNumericPricing
    ? formatInr(totals.total)
    : '₹[total amount]';

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        <h1 className="text-[26px] md:text-[30px] font-bold text-[var(--ink)]">Checkout</h1>

        {/* Step badges */}
        <div className="mt-3 mb-6 flex flex-wrap items-center gap-2">
          <span className="badge-green">1 Delivery</span>
          <span className="badge-green">2 Pay by UPI</span>
          <span className="badge-grey">3 Confirmation</span>
        </div>

        {cart.length === 0 ? (
          <div className="ds-card max-w-[540px] py-10 text-center">
            <p className="text-[16px] font-semibold">Your cart is empty</p>
            <p className="text-[14px] text-[var(--muted)] mt-1">
              Add at least one item before checking out.
            </p>
            <Link to="/shop" className="ds-btn-primary mt-5">
              Go to shop
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
          >
            {/* Left column (~60%): Delivery details + Pay by UPI */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Box 1: Delivery details */}
              <section className="ds-card">
                <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">
                  1. Delivery details
                </h2>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="checkout-name" className="ds-label">
                      Full name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      value={address.full_name}
                      onChange={(e) => updateField('full_name', e.target.value)}
                      placeholder="[Customer name]"
                      className="ds-input"
                    />
                    {errors.full_name && (
                      <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                        {errors.full_name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="checkout-mobile" className="ds-label">
                      Mobile number (WhatsApp)
                    </label>
                    <input
                      id="checkout-mobile"
                      type="tel"
                      value={address.mobile}
                      onChange={(e) => updateField('mobile', e.target.value)}
                      placeholder="+91 [mobile number]"
                      className="ds-input"
                    />
                    <p className="mt-1 text-[12px] text-[var(--muted)]">
                      Order updates are sent to this WhatsApp number.
                    </p>
                    {errors.mobile && (
                      <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                        {errors.mobile}
                      </p>
                    )}
                  </div>

                  {settings.show_email_optional && (
                    <div>
                      <label htmlFor="checkout-email" className="ds-label">
                        Email (optional)
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        value={address.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder="[email]"
                        className="ds-input"
                      />
                      {errors.email && (
                        <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                          {errors.email}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label htmlFor="checkout-addr1" className="ds-label">
                      Address line 1 (house no, street)
                    </label>
                    <input
                      id="checkout-addr1"
                      type="text"
                      value={address.address_line_1}
                      onChange={(e) => updateField('address_line_1', e.target.value)}
                      placeholder="[address]"
                      className="ds-input"
                    />
                    {errors.address_line_1 && (
                      <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                        {errors.address_line_1}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="checkout-area" className="ds-label">
                      Area and landmark
                    </label>
                    <input
                      id="checkout-area"
                      type="text"
                      value={address.area_landmark}
                      onChange={(e) => updateField('area_landmark', e.target.value)}
                      placeholder="[area, landmark]"
                      className="ds-input"
                    />
                    {errors.area_landmark && (
                      <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                        {errors.area_landmark}
                      </p>
                    )}
                  </div>

                  {/* City / State / PIN: 2+1 on phone, 3-col on desktop */}
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="checkout-city" className="ds-label">
                        City
                      </label>
                      <input
                        id="checkout-city"
                        type="text"
                        value={address.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        placeholder="[city]"
                        className="ds-input"
                      />
                      {errors.city && (
                        <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                          {errors.city}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="checkout-state" className="ds-label">
                        State
                      </label>
                      <input
                        id="checkout-state"
                        type="text"
                        value={address.state}
                        onChange={(e) => updateField('state', e.target.value)}
                        placeholder="[state]"
                        className="ds-input"
                      />
                      {errors.state && (
                        <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                          {errors.state}
                        </p>
                      )}
                    </div>

                    <div className="col-span-1">
                      <label htmlFor="checkout-pin" className="ds-label">
                        PIN code
                      </label>
                      <input
                        id="checkout-pin"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={address.pin_code}
                        onChange={(e) =>
                          updateField('pin_code', e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="[6 digits]"
                        className="ds-input"
                      />
                      {errors.pin_code && (
                        <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                          {errors.pin_code}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-4">
                    <span className="text-[14px] font-medium text-[var(--ink)]">
                      Save this address for next time
                    </span>
                    <ToggleSwitch
                      checked={saveAddress}
                      onChange={setSaveAddress}
                      ariaLabel="Save this address for next time"
                    />
                  </div>
                </div>
              </section>

              {/* Box 2: Pay by UPI */}
              {settings.upi_enabled && (
                <section className="ds-card">
                  <h2 className="text-[18px] font-bold text-[var(--ink)] mb-2">2. Pay by UPI</h2>
                  <p className="text-[14px] text-[var(--muted)] leading-relaxed mb-5">
                    {settings.upi_instruction ||
                      'Scan the QR with any UPI app and pay the exact amount. Then add your payment details below.'}
                  </p>

                  <div className="flex flex-col items-center text-center mb-5">
                    <UpiQrDisplay qrUrl={settings.upi_qr_url} size={188} />
                    <div className="mt-3 text-[22px] font-bold text-[var(--ink)] tabular-nums">
                      {totalDisplay}
                    </div>
                    <div className="mt-1 text-[12px] text-[var(--muted)]">
                      UPI ID: {settings.upi_id} · Payee: {settings.upi_payee_name}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label htmlFor="checkout-utr" className="ds-label">
                        UTR / transaction ID
                      </label>
                      <input
                        id="checkout-utr"
                        type="text"
                        value={utr}
                        onChange={(e) => {
                          setUtr(e.target.value);
                          if (errors.utr) {
                            setErrors((prev) => {
                              const next = { ...prev };
                              delete next.utr;
                              return next;
                            });
                          }
                        }}
                        placeholder="[12-digit reference]"
                        className="ds-input"
                      />
                      {errors.utr && (
                        <p className="mt-1 text-[12px] text-[#9E2424] font-medium">{errors.utr}</p>
                      )}
                    </div>

                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        aria-label="Upload payment screenshot"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full min-h-[112px] rounded-[12px] border-[1.5px] border-dashed border-[var(--input-border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors flex flex-col items-center justify-center p-4 text-center cursor-pointer"
                      >
                        {proofPreview ? (
                          <div className="flex items-center gap-3">
                            <img
                              src={proofPreview}
                              alt="Uploaded payment screenshot preview"
                              className="w-16 h-16 rounded-[8px] object-cover border border-[var(--card-border)]"
                            />
                            <div className="text-left">
                              <div className="text-[14px] font-semibold text-[var(--ink)]">
                                {proofFile?.name || 'Payment screenshot attached'}
                              </div>
                              <div className="text-[12px] text-[var(--primary)] font-medium mt-0.5">
                                Tap to replace screenshot
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[14px] text-[var(--muted)] font-medium">
                            Upload payment screenshot
                          </span>
                        )}
                      </button>
                      {errors.payment_proof && (
                        <p className="mt-1 text-[12px] text-[#9E2424] font-medium">
                          {errors.payment_proof}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* Right column (~40%): Order summary */}
            <aside className="lg:col-span-5 ds-card lg:sticky lg:top-[100px]">
              <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">Order summary</h2>

              <div className="space-y-3 text-[14px]">
                {cart.map((item) => (
                  <div
                    key={`${item.product_id}-${item.size}-${item.color}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-[var(--ink)] truncate">
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-medium text-[var(--ink)] tabular-nums shrink-0">
                      {item.price !== null
                        ? formatInr(item.price * item.quantity)
                        : item.price_label || '₹[amount]'}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted)]">Shipping</span>
                  <span className="font-medium text-[var(--ink)] tabular-nums">
                    {totals.hasNumericPricing ? formatInr(totals.shipping) : '₹[amount]'}
                  </span>
                </div>
                {totals.discount ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--muted)]">Discount</span>
                    <span className="font-medium text-[var(--primary)] tabular-nums">
                      −{formatInr(totals.discount)}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="border-t border-[var(--card-border)] my-4 pt-4 flex items-center justify-between">
                <span className="text-[16px] font-bold text-[var(--ink)]">Total</span>
                <span className="text-[17px] font-bold text-[var(--ink)] tabular-nums">
                  {totals.hasNumericPricing ? formatInr(totals.total) : '₹[amount]'}
                </span>
              </div>

              {Object.keys(errors).length > 0 && (
                <p className="mb-3 text-[13px] text-[#9E2424] font-medium">
                  Please fix the highlighted fields above to place your order.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="ds-btn-primary w-full"
              >
                {submitting ? 'Placing order...' : "I've paid – place order"}
              </button>

              <p className="mt-3 text-center text-[12px] text-[var(--muted)] leading-relaxed">
                Your order is confirmed after the seller verifies your payment.
              </p>
            </aside>
          </form>
        )}
      </div>
    </StorefrontLayout>
  );
}
