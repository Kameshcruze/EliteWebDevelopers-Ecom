import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { UpiQrDisplay } from '../../components/ui/UpiQrDisplay';
import { useStore } from '../../context/StoreContext';
import type { SiteSettings } from '../../types';

const SETTING_TABS = [
  { key: 'payments', label: 'Payments' },
  { key: 'shipping', label: 'Shipping' },
  { key: 'tax', label: 'Tax' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'store', label: 'Store' },
] as const;

export function AdminSettingsPage() {
  const { settings, updateSettings } = useStore();
  const navigate = useNavigate();
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<(typeof SETTING_TABS)[number]['key']>('payments');
  const [form, setForm] = useState<SiteSettings>(settings);
  const [flatShipStr, setFlatShipStr] = useState(
    settings.flat_shipping_amount !== null ? String(settings.flat_shipping_amount) : ''
  );
  const [freeShipStr, setFreeShipStr] = useState(
    settings.free_shipping_above !== null ? String(settings.free_shipping_above) : ''
  );
  const [saved, setSaved] = useState(false);

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, upi_qr_url: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const qrChanged = form.upi_qr_url !== settings.upi_qr_url;
    await updateSettings(
      {
        ...form,
        flat_shipping_amount:
          flatShipStr.trim() && !Number.isNaN(Number(flatShipStr)) ? Number(flatShipStr) : null,
        free_shipping_above:
          freeShipStr.trim() && !Number.isNaN(Number(freeShipStr)) ? Number(freeShipStr) : null,
      },
      qrChanged ? 'replaced payment QR' : 'updated site settings'
    );
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <AdminLayout title="Site settings (UPI QR)">
      {/* Category Chips */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 mb-5 no-scrollbar">
        {SETTING_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`ds-chip ${activeTab === tab.key ? 'ds-chip-active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'store' ? (
        <div className="ds-card max-w-[600px] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[18px] font-bold text-[var(--ink)]">Store setup</h2>
            <span className="badge-green">Setup complete</span>
          </div>
          <p className="text-[14px] text-[var(--muted)] leading-relaxed">
            Initial store setup is locked once completed. Update your business name, primary brand
            colour, logo, and homepage sections anytime in Site Editor.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin/site-editor')}
            className="ds-btn-outline"
          >
            Open Site Editor
          </button>
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left column: UPI QR payment */}
            <section className="lg:col-span-6 ds-card space-y-4">
              <h2 className="text-[18px] font-bold text-[var(--ink)]">UPI QR payment</h2>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[14px] font-medium text-[var(--ink)]">
                  Accept UPI QR payments
                </span>
                <ToggleSwitch
                  checked={form.upi_enabled}
                  onChange={(v) => setForm({ ...form, upi_enabled: v })}
                  ariaLabel="Accept UPI QR payments"
                />
              </div>

              <div className="flex flex-col items-center py-2">
                <UpiQrDisplay qrUrl={form.upi_qr_url} size={184} />
                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQrUpload}
                  className="hidden"
                />
                <div className="mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => qrInputRef.current?.click()}
                    className="ds-btn-outline h-[44px] px-5 text-[14px]"
                  >
                    Replace QR image
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, upi_qr_url: null })}
                    className="ds-chip"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="set-upi-id" className="ds-label">
                  UPI ID
                </label>
                <input
                  id="set-upi-id"
                  type="text"
                  value={form.upi_id}
                  onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                  placeholder="[shop@upi]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="set-payee" className="ds-label">
                  Payee name
                </label>
                <input
                  id="set-payee"
                  type="text"
                  value={form.upi_payee_name}
                  onChange={(e) => setForm({ ...form, upi_payee_name: e.target.value })}
                  placeholder="[Business Name]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="set-instruction" className="ds-label">
                  Instruction shown to buyer
                </label>
                <textarea
                  id="set-instruction"
                  rows={3}
                  value={form.upi_instruction}
                  onChange={(e) => setForm({ ...form, upi_instruction: e.target.value })}
                  className="ds-textarea"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[14px] font-medium text-[var(--ink)]">
                  Require payment screenshot
                </span>
                <ToggleSwitch
                  checked={form.require_payment_screenshot}
                  onChange={(v) => setForm({ ...form, require_payment_screenshot: v })}
                  ariaLabel="Require payment screenshot"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[14px] font-medium text-[var(--ink)]">
                  Require UTR number
                </span>
                <ToggleSwitch
                  checked={form.require_utr}
                  onChange={(v) => setForm({ ...form, require_utr: v })}
                  ariaLabel="Require UTR number"
                />
              </div>
            </section>

            {/* Right column: Checkout fields, Order notifications, Shipping and tax */}
            <div className="lg:col-span-6 flex flex-col gap-5">
              {/* Checkout fields */}
              <section className="ds-card space-y-3">
                <h2 className="text-[18px] font-bold text-[var(--ink)] mb-1">Checkout fields</h2>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-[var(--ink)]">
                    Mobile number (required)
                  </span>
                  <ToggleSwitch
                    checked={form.require_mobile}
                    onChange={(v) => setForm({ ...form, require_mobile: v })}
                    ariaLabel="Require mobile number"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-[var(--ink)]">
                    Full address (required)
                  </span>
                  <ToggleSwitch
                    checked={form.require_full_address}
                    onChange={(v) => setForm({ ...form, require_full_address: v })}
                    ariaLabel="Require full address"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-[var(--ink)]">
                    PIN code (required)
                  </span>
                  <ToggleSwitch
                    checked={form.require_pin}
                    onChange={(v) => setForm({ ...form, require_pin: v })}
                    ariaLabel="Require PIN code"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-[var(--ink)]">
                    Email (optional)
                  </span>
                  <ToggleSwitch
                    checked={form.show_email_optional}
                    onChange={(v) => setForm({ ...form, show_email_optional: v })}
                    ariaLabel="Show optional email field"
                  />
                </div>
              </section>

              {/* Order notifications */}
              <section className="ds-card space-y-4">
                <h2 className="text-[18px] font-bold text-[var(--ink)]">Order notifications</h2>
                <div>
                  <label htmlFor="set-whatsapp" className="ds-label">
                    Owner WhatsApp number
                  </label>
                  <input
                    id="set-whatsapp"
                    type="tel"
                    value={form.owner_whatsapp}
                    onChange={(e) => setForm({ ...form, owner_whatsapp: e.target.value })}
                    placeholder="+91 [number]"
                    className="ds-input"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-[var(--ink)]">
                    Show Message on WhatsApp button on orders
                  </span>
                  <ToggleSwitch
                    checked={form.show_whatsapp_on_orders}
                    onChange={(v) => setForm({ ...form, show_whatsapp_on_orders: v })}
                    ariaLabel="Show Message on WhatsApp button on orders"
                  />
                </div>
              </section>

              {/* Shipping and tax */}
              <section className="ds-card space-y-4">
                <h2 className="text-[18px] font-bold text-[var(--ink)]">Shipping and tax</h2>
                <div>
                  <label htmlFor="set-flat-ship" className="ds-label">
                    Flat shipping (₹)
                  </label>
                  <input
                    id="set-flat-ship"
                    type="number"
                    min={0}
                    value={flatShipStr}
                    onChange={(e) => setFlatShipStr(e.target.value)}
                    placeholder="[amount]"
                    className="ds-input"
                  />
                </div>
                <div>
                  <label htmlFor="set-free-ship" className="ds-label">
                    Free shipping above (₹)
                  </label>
                  <input
                    id="set-free-ship"
                    type="number"
                    min={0}
                    value={freeShipStr}
                    onChange={(e) => setFreeShipStr(e.target.value)}
                    placeholder="[amount]"
                    className="ds-input"
                  />
                </div>
                <div>
                  <label htmlFor="set-gst" className="ds-label">
                    GST number
                  </label>
                  <input
                    id="set-gst"
                    type="text"
                    value={form.gst_number}
                    onChange={(e) => setForm({ ...form, gst_number: e.target.value })}
                    placeholder="[GSTIN]"
                    className="ds-input"
                  />
                </div>
              </section>
            </div>
          </div>

          {saved && (
            <div className="mt-4 px-4 py-3 rounded-[12px] bg-[#DFEFE9] text-[#165B4A] text-[14px] font-medium">
              Settings saved and applied to your storefront.
            </div>
          )}

          <div className="mt-5">
            <button type="submit" className="ds-btn-primary w-full">
              Save settings
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}
