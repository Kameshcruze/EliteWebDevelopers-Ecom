import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import { getOrderStatusMeta } from '../../lib/commerce';
import type { OrderStatus } from '../../types';

const STATUS_TABS: { key: 'all' | OrderStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'awaiting_verification', label: 'Awaiting verification' },
  { key: 'paid', label: 'Paid' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function AdminOrdersPage() {
  const { orders } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = (searchParams.get('status') as 'all' | OrderStatus) || 'all';

  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>(initialStatus);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          o.order_no.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.customer_phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  const handleFilter = (next: 'all' | OrderStatus) => {
    setStatusFilter(next);
    if (next === 'all') setSearchParams({});
    else setSearchParams({ status: next });
  };

  return (
    <AdminLayout title="Orders">
      <div className="mb-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order ID, name or phone"
          aria-label="Search order ID, name or phone"
          className="ds-input"
        />
      </div>

      {/* Status filter chips */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 mb-5 no-scrollbar">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => handleFilter(tab.key)}
            className={`ds-chip ${statusFilter === tab.key ? 'ds-chip-active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Order list */}
      {filtered.length === 0 ? (
        <div className="ds-card text-center py-10">
          <p className="text-[15px] font-semibold text-[var(--ink)]">No orders match this filter</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((ord) => {
            const meta = getOrderStatusMeta(ord.status);
            return (
              <Link
                key={ord.id}
                to={`/admin/orders/${encodeURIComponent(ord.id)}`}
                className="ds-card p-4 flex items-center justify-between gap-4 hover:border-[var(--primary)] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <PlaceholderBox
                    src={null}
                    alt={`Order ${ord.order_no}`}
                    label=""
                    roundedClass="rounded-[10px]"
                    className="w-[46px] h-[46px] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[var(--ink)] truncate">
                      #{ord.order_no} · {ord.customer_name}
                    </div>
                    <div className="text-[13px] text-[var(--muted)] tabular-nums mt-0.5 truncate">
                      {ord.total_label} · {ord.created_label}
                    </div>
                  </div>
                </div>
                <span className={meta.badgeClass}>{meta.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
