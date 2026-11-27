import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import {
  buildWhatsAppTemplate,
  buildWhatsAppUrl,
  getOrderStatusMeta,
  type WhatsAppTemplateKey,
} from '../../lib/commerce';
import {
  adminSupabase,
  isAdminSessionExpiredError,
  isAdminSupabaseConfigured,
} from '../../lib/adminSupabase';
import type { OrderStatus } from '../../types';

const WA_TEMPLATES: { key: WhatsAppTemplateKey; label: string }[] = [
  { key: 'payment_received', label: 'Payment received' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

export function AdminOrderDetailPage() {
  const { id } = useParams();
  const { orders, settings, updateOrderStatus, handleExpiredAdminSession } = useStore();

  const order = orders.find((o) => o.id === id) || orders[0];

  const [status, setStatus] = useState<OrderStatus>(order?.status || 'awaiting_verification');
  const [courier, setCourier] = useState(order?.courier || '');
  const [trackingId, setTrackingId] = useState(order?.tracking_id || '');
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const [activeTemplate, setActiveTemplate] = useState<WhatsAppTemplateKey>('payment_received');
  const [waMessage, setWaMessage] = useState(() =>
    order ? buildWhatsAppTemplate('payment_received', order, settings.business_name) : ''
  );
  const [signedProofUrl, setSignedProofUrl] = useState<string | null>(
    order?.payment_proof_preview_url ?? null
  );

  useEffect(() => {
    if (!order) return;
    setStatus(order.status);
    setCourier(order.courier);
    setTrackingId(order.tracking_id);
    setWaMessage(buildWhatsAppTemplate(activeTemplate, order, settings.business_name));
  }, [order?.id, order?.status]);

  // Fetch short-lived signed URL via get_payment_proof_url Edge Function (validates x-admin-token server-side)
  useEffect(() => {
    if (!order?.payment_proof_path || !isAdminSupabaseConfigured || !adminSupabase) {
      setSignedProofUrl(order?.payment_proof_preview_url ?? null);
      return;
    }
    let cancelled = false;
    adminSupabase.functions
      .invoke('get_payment_proof_url', {
        body: { path: order.payment_proof_path },
      })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          const status = (error as { context?: { status?: number } })?.context?.status;
          if (status === 401 || isAdminSessionExpiredError(error)) {
            handleExpiredAdminSession();
          }
          return;
        }
        const signedUrl = (data as { signedUrl?: string } | null)?.signedUrl;
        if (signedUrl) {
          setSignedProofUrl(signedUrl);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [order?.payment_proof_path, order?.payment_proof_preview_url, handleExpiredAdminSession]);

  if (!order) {
    return (
      <AdminLayout title="Order detail (verify and WhatsApp)">
        <div className="ds-card">Order not found.</div>
      </AdminLayout>
    );
  }

  const meta = getOrderStatusMeta(order.status);

  const handleSelectTemplate = (key: WhatsAppTemplateKey) => {
    setActiveTemplate(key);
    setWaMessage(
      buildWhatsAppTemplate(
        key,
        {
          customer_name: order.customer_name,
          order_no: order.order_no,
          courier: courier || order.courier,
          tracking_id: trackingId || order.tracking_id,
        },
        settings.business_name
      )
    );
  };

  const handleVerifyPayment = async () => {
    await updateOrderStatus(order.id, 'paid', courier, trackingId);
    setStatus('paid');
    setSavedNote('Payment marked as verified.');
    handleSelectTemplate('payment_received');
  };

  const handleRejectPayment = async () => {
    await updateOrderStatus(order.id, 'rejected', courier, trackingId);
    setStatus('rejected');
    setSavedNote('Payment marked as rejected.');
  };

  const handleSaveFulfilment = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateOrderStatus(order.id, status, courier, trackingId);
    setSavedNote('Fulfilment details saved.');
  };

  const waHref = buildWhatsAppUrl(order.customer_phone, waMessage);
  const directWaHref = buildWhatsAppUrl(
    order.customer_phone,
    `Hi ${order.customer_name}, regarding your order #${order.order_no} from ${settings.business_name}.`
  );

  return (
    <AdminLayout title="Order detail (verify and WhatsApp)">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <h2 className="text-[24px] font-bold text-[var(--ink)]">Order #{order.order_no}</h2>
        <span className={meta.badgeClass}>{meta.label}</span>
      </div>

      {savedNote && (
        <div className="mb-4 px-4 py-3 rounded-[12px] bg-[#DFEFE9] text-[#165B4A] text-[14px] font-medium">
          {savedNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column (~60%): Customer & delivery, Items, Fulfilment */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Customer and delivery */}
          <section className="ds-card">
            <h3 className="text-[17px] font-bold text-[var(--ink)] mb-2">Customer and delivery</h3>
            <div className="text-[15px] font-semibold text-[var(--ink)]">{order.customer_name}</div>
            <div className="mt-1.5 text-[14px] text-[var(--muted)] leading-relaxed">
              <div>
                {[order.address_line_1, order.area_landmark].filter(Boolean).join(', ')}
              </div>
              <div>
                {order.city}, {order.state} – {order.pin_code}
              </div>
              <div>Phone: {order.customer_phone}</div>
            </div>
            <div className="mt-4">
              <a
                href={directWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-chip text-[13px]"
              >
                WhatsApp {order.customer_phone.replace(/^\+91\s*/, '')}
              </a>
            </div>
          </section>

          {/* Items */}
          <section className="ds-card">
            <h3 className="text-[17px] font-bold text-[var(--ink)] mb-3">Items</h3>
            <div className="space-y-2.5 text-[14px]">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink)]">
                    {item.product_name} × {item.quantity}
                  </span>
                  <span className="font-medium text-[var(--ink)] tabular-nums">
                    {item.unit_price_label}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-[var(--card-border)] mt-4 pt-3 flex items-center justify-between">
              <span className="font-bold text-[15px] text-[var(--ink)]">Total</span>
              <span className="font-bold text-[15px] text-[var(--ink)] tabular-nums">
                {order.total_label}
              </span>
            </div>
          </section>

          {/* Fulfilment */}
          <form onSubmit={handleSaveFulfilment} className="ds-card space-y-4">
            <h3 className="text-[17px] font-bold text-[var(--ink)]">Fulfilment</h3>

            <div>
              <label htmlFor="order-status-select" className="ds-label">
                Status
              </label>
              <select
                id="order-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="ds-input"
              >
                <option value="awaiting_verification">Awaiting verification</option>
                <option value="paid">Paid</option>
                <option value="packed">Packed</option>
                <option value="shipped">Shipped</option>
                <option value="out_for_delivery">Out for delivery</option>
                <option value="delivered">Delivered</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label htmlFor="order-courier" className="ds-label">
                Courier
              </label>
              <input
                id="order-courier"
                type="text"
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
                placeholder="[courier name]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="order-tracking" className="ds-label">
                Tracking ID
              </label>
              <input
                id="order-tracking"
                type="text"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
                placeholder="[number]"
                className="ds-input"
              />
            </div>

            <button type="submit" className="ds-btn-outline w-full">
              Save changes
            </button>
          </form>
        </div>

        {/* Right column (~40%): Payment check + Message buyer on WhatsApp */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Payment check */}
          <section className="ds-card">
            <h3 className="text-[17px] font-bold text-[var(--ink)] mb-3">Payment check</h3>

            <PlaceholderBox
              src={signedProofUrl}
              alt="Customer payment screenshot"
              label="Customer payment screenshot"
              roundedClass="rounded-[12px]"
              className="w-full h-[180px] mb-4"
            />

            <div className="space-y-2 text-[14px] mb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">UTR given</span>
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  {order.utr || '[reference]'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">Amount due</span>
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  {order.total_label}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleVerifyPayment}
                className="ds-btn-primary w-full"
              >
                Mark payment verified
              </button>
              <button
                type="button"
                onClick={handleRejectPayment}
                className="ds-btn-outline w-full"
              >
                Reject payment
              </button>
            </div>
          </section>

          {/* Message buyer on WhatsApp */}
          {settings.show_whatsapp_on_orders && (
            <section className="ds-card">
              <h3 className="text-[17px] font-bold text-[var(--ink)] mb-3">
                Message buyer on WhatsApp
              </h3>

              <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar">
                {WA_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.key)}
                    className={`ds-chip text-[13px] ${
                      activeTemplate === tpl.key ? 'ds-chip-active' : ''
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <div className="mb-4">
                <label htmlFor="wa-message" className="ds-label">
                  Message
                </label>
                <textarea
                  id="wa-message"
                  rows={4}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  className="ds-textarea text-[14px]"
                />
              </div>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-primary w-full"
              >
                Open in WhatsApp
              </a>

              <p className="mt-2.5 text-[12px] text-[var(--muted)] leading-relaxed">
                Opens WhatsApp with this message ready to send to {order.customer_phone}.
              </p>
            </section>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
