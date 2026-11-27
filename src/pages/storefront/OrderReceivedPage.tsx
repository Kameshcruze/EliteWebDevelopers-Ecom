import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { useStore } from '../../context/StoreContext';

export function OrderReceivedPage() {
  const { orderNo } = useParams();
  const { orders } = useStore();

  const decoded = orderNo ? decodeURIComponent(orderNo) : '';
  const order = orders.find((o) => o.order_no === decoded) || orders[0];

  const displayOrderNo = order?.order_no || '[ID]';
  const displayName = order?.customer_name || '[Full name]';
  const displayPhone = order?.customer_phone || '+91 [mobile number]';
  const displayAddrLine = order
    ? [order.address_line_1, order.area_landmark].filter(Boolean).join(', ')
    : '[House no, street, area, landmark]';
  const displayCityState = order
    ? `${order.city}, ${order.state} – ${order.pin_code}`
    : '[City, State] – [PIN code]';

  return (
    <StorefrontLayout>
      <div className="ds-container py-8 md:py-12">
        <div className="max-w-[540px] mx-auto">
          {/* Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <CheckCircle2
              size={52}
              strokeWidth={2}
              className="text-[var(--primary)] mb-3"
              aria-hidden="true"
            />
            <h1 className="text-[28px] md:text-[32px] font-bold text-[var(--ink)]">
              Order received
            </h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[14px] text-[var(--muted)]">
              <span>Order #{displayOrderNo}</span>
              <span aria-hidden="true">·</span>
              <span className="badge-yellow">Awaiting payment verification</span>
            </div>
          </div>

          {/* What happens next */}
          <div className="ds-card mb-4">
            <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">What happens next</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span
                  className="mt-1.5 w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--primary)' }}
                />
                <div>
                  <div className="text-[14px] font-semibold text-[var(--ink)]">Order placed</div>
                  <div className="text-[13px] text-[var(--muted)]">
                    We have your order and payment details.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-1.5 w-3 h-3 rounded-full shrink-0 bg-[#CFCBBF]" />
                <div>
                  <div className="text-[14px] font-semibold text-[var(--ink)]">
                    Seller verifies your payment
                  </div>
                  <div className="text-[13px] text-[var(--muted)]">Usually within a few hours.</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-1.5 w-3 h-3 rounded-full shrink-0 bg-[#CFCBBF]" />
                <div>
                  <div className="text-[14px] font-semibold text-[var(--ink)]">
                    Confirmation on WhatsApp
                  </div>
                  <div className="text-[13px] text-[var(--muted)]">
                    Sent to {displayPhone}.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Delivering to */}
          <div className="ds-card mb-6">
            <h2 className="text-[18px] font-bold text-[var(--ink)] mb-2">Delivering to</h2>
            <div className="text-[15px] font-semibold text-[var(--ink)]">{displayName}</div>
            <div className="mt-1.5 text-[14px] text-[var(--muted)] leading-relaxed">
              <div>{displayAddrLine}</div>
              <div>{displayCityState}</div>
              <div>Phone: {displayPhone}</div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3">
            <Link
              to={`/track?order=${encodeURIComponent(displayOrderNo)}&phone=${encodeURIComponent(
                displayPhone
              )}`}
              className="ds-btn-primary w-full"
            >
              Track my order
            </Link>
            <Link to="/shop" className="ds-btn-outline w-full">
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
