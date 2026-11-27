import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import { getOrderStatusMeta } from '../../lib/commerce';
import type { DeliveryAddress } from '../../types';

export function AccountPage() {
  const { customerUser, orders, signOutCustomer, saveCustomerAddress } = useStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'orders' | 'addresses' | 'profile'>('orders');
  const [editingAddress, setEditingAddress] = useState(false);

  const savedAddr = customerUser?.saved_address || {
    full_name: '[Full name]',
    mobile: '[+91 mobile number]',
    email: '[email]',
    address_line_1: '[House no, street, area, landmark]',
    area_landmark: '',
    city: '[City]',
    state: '[State]',
    pin_code: '[PIN code]',
  };

  const [addrForm, setAddrForm] = useState<DeliveryAddress>(savedAddr);
  const [savedToast, setSavedToast] = useState(false);

  if (!customerUser) {
    return (
      <StorefrontLayout>
        <div className="ds-container py-12 text-center max-w-[440px] mx-auto">
          <h1 className="text-[26px] font-bold text-[var(--ink)]">My account</h1>
          <p className="mt-2 text-[14px] text-[var(--muted)]">
            Sign in to view your orders and saved delivery addresses.
          </p>
          <div className="mt-5 flex flex-col gap-3">
            <Link to="/account/sign-in" className="ds-btn-primary w-full">
              Sign in or create account
            </Link>
            <Link to="/track" className="ds-btn-outline w-full">
              Track an order as guest
            </Link>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  const accountOrders = orders.slice(0, 5);

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomerAddress(addrForm);
    setEditingAddress(false);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        {/* Profile Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <PlaceholderBox
              src={customerUser.avatar_url}
              alt={customerUser.full_name}
              label="Photo"
              roundedClass="rounded-full"
              className="w-[64px] h-[64px] shrink-0"
            />
            <div>
              <h1 className="text-[24px] md:text-[28px] font-bold text-[var(--ink)] leading-tight">
                {customerUser.full_name}
              </h1>
              <div className="text-[14px] text-[var(--muted)] mt-0.5">{customerUser.phone}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/account/sign-in" className="ds-chip">
              Switch account
            </Link>
            <button
              type="button"
              onClick={() => {
                signOutCustomer();
                navigate('/account/sign-in');
              }}
              className="ds-chip"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* Navigation chips */}
        <div className="mt-5 mb-6 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              { key: 'orders', label: 'Orders' },
              { key: 'addresses', label: 'Addresses' },
              { key: 'profile', label: 'Profile' },
            ] as const
          ).map((tab) => (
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

        {activeTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Orders list (~60%) */}
            <div className="lg:col-span-7">
              <h2 className="text-[20px] font-bold text-[var(--ink)] mb-4">My orders</h2>
              <div className="flex flex-col gap-4">
                {accountOrders.map((ord) => {
                  const meta = getOrderStatusMeta(ord.status);
                  const badgeText =
                    ord.status === 'awaiting_verification' ? 'Verifying payment' : meta.label;
                  const itemCount = ord.items.reduce((s, i) => s + i.quantity, 0);
                  return (
                    <div key={ord.id} className="ds-card">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-[16px] font-bold text-[var(--ink)]">
                          Order #{ord.order_no}
                        </div>
                        <span className={meta.badgeClass}>{badgeText}</span>
                      </div>
                      <div className="mt-1.5 text-[13px] text-[var(--muted)] tabular-nums">
                        {ord.created_label || '[date]'} · [{itemCount}]{' '}
                        {itemCount === 1 ? 'item' : 'items'} · {ord.total_label}
                      </div>
                      <div className="mt-3">
                        <Link
                          to={`/track?order=${encodeURIComponent(ord.order_no)}&phone=${encodeURIComponent(
                            ord.customer_phone
                          )}`}
                          className="inline-flex items-center min-h-[36px] text-[14px] font-semibold text-[var(--primary)] hover:underline"
                        >
                          {ord.status === 'delivered' ? 'View details' : 'Track order'}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved address (~40%) */}
            <div className="lg:col-span-5">
              <div className="ds-card">
                <h2 className="text-[18px] font-bold text-[var(--ink)] mb-2">Saved address</h2>
                {!editingAddress ? (
                  <>
                    <div className="text-[15px] font-semibold text-[var(--ink)]">
                      {savedAddr.full_name}
                    </div>
                    <div className="mt-1.5 text-[14px] text-[var(--muted)] leading-relaxed">
                      <div>
                        {[savedAddr.address_line_1, savedAddr.area_landmark]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                      <div>
                        {savedAddr.city}, {savedAddr.state} – {savedAddr.pin_code}
                      </div>
                      <div>Phone: {savedAddr.mobile}</div>
                    </div>
                    {savedToast && (
                      <p className="mt-2 text-[13px] text-[var(--primary)] font-medium">
                        Address saved.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAddrForm(savedAddr);
                        setEditingAddress(true);
                      }}
                      className="mt-3 inline-flex items-center min-h-[44px] text-[14px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      Edit address
                    </button>
                  </>
                ) : (
                  <form onSubmit={handleSaveAddress} className="space-y-3 mt-3">
                    <div>
                      <label className="ds-label">Full name</label>
                      <input
                        type="text"
                        value={addrForm.full_name}
                        onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                        className="ds-input"
                      />
                    </div>
                    <div>
                      <label className="ds-label">Address</label>
                      <input
                        type="text"
                        value={addrForm.address_line_1}
                        onChange={(e) =>
                          setAddrForm({ ...addrForm, address_line_1: e.target.value })
                        }
                        className="ds-input"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="ds-label">City</label>
                        <input
                          type="text"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                          className="ds-input"
                        />
                      </div>
                      <div>
                        <label className="ds-label">PIN code</label>
                        <input
                          type="text"
                          value={addrForm.pin_code}
                          onChange={(e) => setAddrForm({ ...addrForm, pin_code: e.target.value })}
                          className="ds-input"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2.5 pt-2">
                      <button type="submit" className="ds-btn-primary flex-1">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingAddress(false)}
                        className="ds-btn-outline flex-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'addresses' && (
          <div className="ds-card max-w-[540px]">
            <h2 className="text-[18px] font-bold text-[var(--ink)] mb-3">Saved delivery address</h2>
            <form onSubmit={handleSaveAddress} className="space-y-4">
              <div>
                <label className="ds-label">Full name</label>
                <input
                  type="text"
                  value={addrForm.full_name}
                  onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Mobile number (WhatsApp)</label>
                <input
                  type="tel"
                  value={addrForm.mobile}
                  onChange={(e) => setAddrForm({ ...addrForm, mobile: e.target.value })}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Address line 1</label>
                <input
                  type="text"
                  value={addrForm.address_line_1}
                  onChange={(e) => setAddrForm({ ...addrForm, address_line_1: e.target.value })}
                  className="ds-input"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="ds-label">City</label>
                  <input
                    type="text"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="ds-input"
                  />
                </div>
                <div>
                  <label className="ds-label">State</label>
                  <input
                    type="text"
                    value={addrForm.state}
                    onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                    className="ds-input"
                  />
                </div>
                <div>
                  <label className="ds-label">PIN code</label>
                  <input
                    type="text"
                    value={addrForm.pin_code}
                    onChange={(e) => setAddrForm({ ...addrForm, pin_code: e.target.value })}
                    className="ds-input"
                  />
                </div>
              </div>
              <button type="submit" className="ds-btn-primary">
                Save address
              </button>
              {savedToast && (
                <p className="text-[13px] text-[var(--primary)] font-medium">Address updated.</p>
              )}
            </form>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="ds-card max-w-[540px] space-y-4">
            <h2 className="text-[18px] font-bold text-[var(--ink)]">Profile details</h2>
            <div>
              <label className="ds-label">Full name</label>
              <input
                type="text"
                value={addrForm.full_name}
                onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Mobile number</label>
              <input
                type="tel"
                value={addrForm.mobile}
                onChange={(e) => setAddrForm({ ...addrForm, mobile: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Email</label>
              <input
                type="email"
                value={addrForm.email}
                onChange={(e) => setAddrForm({ ...addrForm, email: e.target.value })}
                className="ds-input"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                saveCustomerAddress(addrForm);
                setSavedToast(true);
                window.setTimeout(() => setSavedToast(false), 2000);
              }}
              className="ds-btn-primary"
            >
              Update profile
            </button>
            {savedToast && (
              <p className="text-[13px] text-[var(--primary)] font-medium">Profile saved.</p>
            )}
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
