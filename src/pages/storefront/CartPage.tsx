import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import { calculateCartTotals, formatInr } from '../../lib/commerce';

export function CartPage() {
  const {
    cart,
    settings,
    appliedCoupon,
    appliedCouponCode,
    updateCartQty,
    removeFromCart,
    applyCouponCode,
    clearCoupon,
  } = useStore();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState(appliedCouponCode);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  const totals = calculateCartTotals(cart, settings, appliedCoupon);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyCouponCode(couponInput);
    setCouponFeedback(res.message);
  };

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        <div className="flex items-baseline gap-2 mb-5">
          <h1 className="text-[26px] md:text-[30px] font-bold text-[var(--ink)]">Your cart</h1>
          <span className="text-[14px] font-medium text-[var(--muted)] tabular-nums">
            ({totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'})
          </span>
        </div>

        {cart.length === 0 ? (
          <div className="ds-card text-center py-12 max-w-[560px]">
            <p className="text-[17px] font-semibold text-[var(--ink)]">Your cart is empty</p>
            <p className="text-[14px] text-[var(--muted)] mt-1">
              Add items from the shop to proceed to UPI checkout.
            </p>
            <Link to="/shop" className="ds-btn-primary mt-5">
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Cart items (7 cols on desktop ~60%) */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {cart.map((item) => {
                const key = `${item.product_id}-${item.size}-${item.color}`;
                const priceText =
                  item.price !== null ? formatInr(item.price) : item.price_label || '₹[amount]';
                return (
                  <div
                    key={key}
                    className="ds-card flex items-center gap-4"
                  >
                    <PlaceholderBox
                      src={item.image_url}
                      alt={item.name}
                      label="Img"
                      roundedClass="rounded-[12px]"
                      className="w-[72px] h-[72px] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[15px] text-[var(--ink)] truncate">
                        {item.name}
                      </div>
                      <div className="text-[13px] text-[var(--muted)] mt-0.5 tabular-nums">
                        Size {item.size} · {priceText}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="inline-flex items-center h-[44px] rounded-full border-[1.5px] border-[var(--card-border)] bg-white px-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.product_id, item.size, item.color, -1)}
                            aria-label={`Decrease quantity for ${item.name}`}
                            className="w-[38px] h-[40px] flex items-center justify-center text-[var(--ink)] cursor-pointer"
                          >
                            <Minus size={15} strokeWidth={2} />
                          </button>
                          <span className="w-[28px] text-center text-[14px] font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.product_id, item.size, item.color, 1)}
                            aria-label={`Increase quantity for ${item.name}`}
                            className="w-[38px] h-[40px] flex items-center justify-center text-[var(--ink)] cursor-pointer"
                          >
                            <Plus size={15} strokeWidth={2} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product_id, item.size, item.color)}
                          className="min-h-[44px] px-2 text-[14px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Order Summary (5 cols on desktop ~40%) */}
            <div className="lg:col-span-5 ds-card">
              <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">Order summary</h2>

              <form onSubmit={handleApplyCoupon} className="flex items-center gap-2.5 mb-3">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon code"
                  aria-label="Coupon code"
                  className="ds-input flex-1"
                />
                <button type="submit" className="ds-chip h-[48px] px-5">
                  Apply
                </button>
              </form>

              {(couponFeedback || totals.couponError) && (
                <div className="mb-3 flex items-center justify-between gap-2 text-[13px]">
                  <span className={totals.couponError ? 'text-[#9E2424]' : 'text-[var(--primary)]'}>
                    {totals.couponError || couponFeedback}
                  </span>
                  {appliedCoupon && (
                    <button
                      type="button"
                      onClick={() => {
                        clearCoupon();
                        setCouponInput('');
                        setCouponFeedback(null);
                      }}
                      className="text-[var(--muted)] underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-2.5 text-[14px] pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">Subtotal</span>
                  <span className="font-medium text-[var(--ink)] tabular-nums">
                    {totals.hasNumericPricing ? formatInr(totals.subtotal) : '₹[amount]'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">Shipping</span>
                  <span className="font-medium text-[var(--ink)] tabular-nums">
                    {totals.hasNumericPricing ? formatInr(totals.shipping) : '₹[amount]'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">Discount</span>
                  <span className="font-medium text-[var(--ink)] tabular-nums">
                    {totals.hasNumericPricing
                      ? totals.discount
                        ? `−${formatInr(totals.discount)}`
                        : '−₹0'
                      : '−₹[amount]'}
                  </span>
                </div>
              </div>

              <div className="border-t border-[var(--card-border)] my-4 pt-4 flex items-center justify-between">
                <span className="text-[16px] font-bold text-[var(--ink)]">Total</span>
                <span className="text-[17px] font-bold text-[var(--ink)] tabular-nums">
                  {totals.hasNumericPricing ? formatInr(totals.total) : '₹[amount]'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="ds-btn-primary w-full"
              >
                Proceed to checkout
              </button>

              <p className="mt-3 text-center text-[12px] text-[var(--muted)]">
                Pay by scanning the shop UPI QR at checkout
              </p>
            </div>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
