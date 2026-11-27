import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { useStore } from '../../context/StoreContext';
import { buildWhatsAppUrl, getOrderStatusMeta } from '../../lib/commerce';
import type { Order, OrderStatus } from '../../types';

const STATUS_RANK: Record<OrderStatus, number> = {
  awaiting_verification: 0,
  rejected: 0,
  cancelled: 0,
  paid: 1,
  packed: 2,
  shipped: 3,
  out_for_delivery: 4,
  delivered: 5,
};

export function TrackOrderPage() {
  const { orders, settings, lookupOrder } = useStore();
  const [searchParams] = useSearchParams();

  const initialOrderParam = searchParams.get('order') || '';
  const initialPhoneParam = searchParams.get('phone') || '';

  const [orderIdInput, setOrderIdInput] = useState(initialOrderParam);
  const [phoneInput, setPhoneInput] = useState(initialPhoneParam);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(
    () =>
      (initialOrderParam &&
        orders.find((o) => o.order_no.toLowerCase() === initialOrderParam.toLowerCase())) ||
      orders.find((o) => o.status === 'shipped') ||
      orders[0] ||
      null
  );
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (initialOrderParam) {
      lookupOrder(initialOrderParam, initialPhoneParam).then((found) => {
        if (found) {
          setTrackedOrder(found);
          setNotFound(false);
        }
      });
    }
  }, [initialOrderParam, initialPhoneParam, lookupOrder]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderIdInput.trim()) return;
    const found = await lookupOrder(orderIdInput, phoneInput);
    if (found) {
      setTrackedOrder(found);
      setNotFound(false);
    } else {
      setNotFound(true);
    }
  };

  const rank = trackedOrder ? STATUS_RANK[trackedOrder.status] : 0;
  const statusMeta = trackedOrder ? getOrderStatusMeta(trackedOrder.status) : null;

  const steps = trackedOrder
    ? [
        {
          label: 'Order placed',
          done: true,
          sub: trackedOrder.created_label || '[date, time]',
        },
        {
          label: 'Payment verified',
          done: rank >= 1,
          sub:
            trackedOrder.status === 'rejected'
              ? 'Payment rejected — please contact support'
              : rank >= 1
                ? trackedOrder.verified_at || '[date, time]'
                : 'Pending',
        },
        {
          label: 'Packed',
          done: rank >= 2,
          sub: rank >= 2 ? trackedOrder.packed_at || '[date, time]' : 'Pending',
        },
        {
          label: 'Shipped',
          done: rank >= 3,
          sub:
            rank >= 3
              ? `Courier: ${trackedOrder.courier || '[name]'} · Tracking ID: ${
                  trackedOrder.tracking_id || '[number]'
                }`
              : 'Pending',
        },
        {
          label: 'Out for delivery',
          done: rank >= 4,
          sub: rank >= 4 ? 'In transit with delivery partner' : 'Pending',
        },
        {
          label: 'Delivered',
          done: rank >= 5,
          sub: rank >= 5 ? trackedOrder.delivered_at || '[date, time]' : 'Pending',
        },
      ]
    : [];

  const whatsappHref = buildWhatsAppUrl(
    settings.owner_whatsapp || settings.contact_phone,
    `Hi ${settings.business_name}, I need help with order #${trackedOrder?.order_no || '[ID]'}.`
  );

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        <div className="max-w-[680px] mx-auto">
          <h1 className="text-[26px] md:text-[30px] font-bold text-[var(--ink)] mb-5">
            Track your order
          </h1>

          {/* Lookup form */}
          <form onSubmit={handleTrack} className="ds-card mb-5 space-y-4">
            <div>
              <label htmlFor="track-order-id" className="ds-label">
                Order ID
              </label>
              <input
                id="track-order-id"
                type="text"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="[#ID]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="track-mobile" className="ds-label">
                Mobile number
              </label>
              <input
                id="track-mobile"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 [mobile number]"
                className="ds-input"
              />
            </div>

            <button type="submit" className="ds-btn-primary w-full">
              Track
            </button>

            {notFound && (
              <p className="text-[13px] text-[#9E2424] font-medium">
                No order found matching that Order ID and mobile number.
              </p>
            )}
          </form>

          {/* Timeline result */}
          {trackedOrder && statusMeta && (
            <>
              <div className="ds-card mb-5">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">
                    Order #{trackedOrder.order_no}
                  </h2>
                  <span className={statusMeta.badgeClass}>{statusMeta.label}</span>
                </div>

                <div className="space-y-4">
                  {steps.map((step) => (
                    <div key={step.label} className="flex items-start gap-3">
                      <span
                        className="mt-1.5 w-3 h-3 rounded-full shrink-0"
                        style={{
                          backgroundColor: step.done ? 'var(--primary)' : '#CFCBBF',
                        }}
                      />
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--ink)]">
                          {step.label}
                        </div>
                        <div className="text-[13px] text-[var(--muted)]">{step.sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ds-card mb-5">
                <h2 className="text-[18px] font-bold text-[var(--ink)] mb-2">Delivery address</h2>
                <div className="text-[15px] font-semibold text-[var(--ink)]">
                  {trackedOrder.customer_name}
                </div>
                <div className="mt-1.5 text-[14px] text-[var(--muted)] leading-relaxed">
                  <div>
                    {[trackedOrder.address_line_1, trackedOrder.area_landmark]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                  <div>
                    {trackedOrder.city}, {trackedOrder.state} – {trackedOrder.pin_code}
                  </div>
                  <div>Phone: {trackedOrder.customer_phone}</div>
                </div>
              </div>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-outline w-full"
              >
                Chat with us on WhatsApp
              </a>
            </>
          )}
        </div>
      </div>
    </StorefrontLayout>
  );
}
