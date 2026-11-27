import React, { useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useStore } from '../../context/StoreContext';

export function AdminMarketingPage() {
  const { coupons, banners, toggleCoupon, createCoupon, toggleBanner } = useStore();

  const [code, setCode] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setError('Enter a coupon code.');
      return;
    }

    const rawDisc = discountInput.trim();
    let discount_type: 'percent' | 'fixed' | 'free_shipping' = 'percent';
    let discount_value = 10;
    let display_label = rawDisc || '10% off';

    if (rawDisc.toLowerCase().includes('free')) {
      discount_type = 'free_shipping';
      discount_value = 0;
      display_label = 'Free shipping';
    } else if (rawDisc.includes('%')) {
      discount_type = 'percent';
      discount_value = Math.max(1, Number(rawDisc.replace(/[^\d.]/g, '')) || 10);
      display_label = `${discount_value}% off`;
    } else {
      discount_type = 'fixed';
      discount_value = Math.max(1, Number(rawDisc.replace(/[^\d.]/g, '')) || 100);
      display_label = `₹${discount_value} off`;
    }

    setError(null);
    await createCoupon({
      code: cleanCode,
      discount_type,
      discount_value,
      display_label,
      min_order: Number(minOrder) || 0,
      expires_at: expiry.trim() || '[date]',
      active: true,
    });
    setCode('');
    setDiscountInput('');
    setMinOrder('');
    setExpiry('');
    setMessage(`Coupon ${cleanCode} saved.`);
  };

  return (
    <AdminLayout title="Marketing">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start mb-5">
        {/* Coupons list */}
        <section className="lg:col-span-6 ds-card">
          <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">Coupons</h2>
          <div className="flex flex-col gap-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="border border-[var(--card-border)] rounded-[14px] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="font-bold text-[15px] text-[var(--ink)] truncate">{c.code}</div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[13px] text-[var(--muted)]">{c.display_label}</span>
                  <ToggleSwitch
                    checked={c.active}
                    onChange={() => toggleCoupon(c.id)}
                    ariaLabel={`Toggle coupon ${c.code}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* New coupon form */}
        <form onSubmit={handleCreateCoupon} className="lg:col-span-6 ds-card space-y-4">
          <h2 className="text-[18px] font-bold text-[var(--ink)]">New coupon</h2>

          <div>
            <label htmlFor="coupon-code" className="ds-label">
              Code
            </label>
            <input
              id="coupon-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="[CODE]"
              className="ds-input"
            />
          </div>

          <div>
            <label htmlFor="coupon-discount" className="ds-label">
              Discount
            </label>
            <input
              id="coupon-discount"
              type="text"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder="[10% or ₹amount]"
              className="ds-input"
            />
          </div>

          <div>
            <label htmlFor="coupon-min" className="ds-label">
              Minimum order (₹)
            </label>
            <input
              id="coupon-min"
              type="number"
              min={0}
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              placeholder="[amount]"
              className="ds-input"
            />
          </div>

          <div>
            <label htmlFor="coupon-expiry" className="ds-label">
              Expiry
            </label>
            <input
              id="coupon-expiry"
              type="text"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              placeholder="[date]"
              className="ds-input"
            />
          </div>

          {error && <p className="text-[13px] text-[#9E2424] font-medium">{error}</p>}
          {message && <p className="text-[13px] text-[var(--primary)] font-medium">{message}</p>}

          <button type="submit" className="ds-btn-primary w-full">
            Save coupon
          </button>
        </form>
      </div>

      {/* Banners */}
      <section className="ds-card">
        <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">Banners</h2>
        <div className="flex flex-col gap-3">
          {banners.map((ban) => (
            <div
              key={ban.id}
              className="border border-[var(--card-border)] rounded-[14px] px-4 py-3 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <PlaceholderBox
                  src={ban.image_url}
                  alt={ban.name}
                  label=""
                  roundedClass="rounded-[10px]"
                  className="w-[64px] h-[42px] shrink-0"
                />
                <span className="font-bold text-[15px] text-[var(--ink)] truncate">{ban.name}</span>
              </div>
              <ToggleSwitch
                checked={ban.active}
                onChange={() => toggleBanner(ban.id)}
                ariaLabel={`Toggle banner ${ban.name}`}
              />
            </div>
          ))}
        </div>
      </section>
    </AdminLayout>
  );
}
