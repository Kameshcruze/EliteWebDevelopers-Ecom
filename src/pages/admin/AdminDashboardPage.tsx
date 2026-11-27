import React from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import { formatInr, getOrderStatusMeta } from '../../lib/commerce';

export function AdminDashboardPage() {
  const { orders, products } = useStore();

  const awaitingCount = orders.filter((o) => o.status === 'awaiting_verification').length;
  const toShipCount = orders.filter((o) => o.status === 'paid' || o.status === 'packed').length;
  const lowStockProducts = products.filter(
    (p) => p.visible && p.stock > 0 && p.stock <= p.low_stock_threshold
  );

  const todaySales = orders
    .filter((o) => o.status !== 'rejected' && o.status !== 'cancelled' && typeof o.total === 'number')
    .reduce((sum, o) => sum + (o.total ?? 0), 0);

  const todayOrdersCount = orders.filter((o) => o.created_label === 'Just now').length;

  const recentOrders = orders.slice(0, 3);
  const lowStockDisplay = lowStockProducts.slice(0, 3);

  return (
    <AdminLayout title="Dashboard">
      {/* Verification Alert Banner */}
      <div className="bg-white border-[1.5px] border-[var(--primary)] rounded-[16px] p-5 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[16px] font-bold text-[var(--ink)]">
            [{awaitingCount}] payments waiting for verification
          </div>
          <div className="text-[13px] text-[var(--muted)] mt-0.5">
            Check the screenshots and confirm the orders.
          </div>
        </div>
        <Link
          to="/admin/orders?status=awaiting_verification"
          className="ds-btn-primary h-[44px] px-7 w-fit"
        >
          Review
        </Link>
      </div>

      {/* 4 Stat Boxes: 2x2 phone, 4-col desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4 mb-5">
        <div className="ds-card">
          <div className="text-[13px] text-[var(--muted)]">Sales today</div>
          <div className="mt-2 text-[26px] font-bold text-[var(--ink)] tabular-nums">
            {todaySales > 0 ? formatInr(todaySales) : '₹[0]'}
          </div>
        </div>
        <div className="ds-card">
          <div className="text-[13px] text-[var(--muted)]">Orders today</div>
          <div className="mt-2 text-[26px] font-bold text-[var(--ink)] tabular-nums">
            {todayOrdersCount > 0 ? todayOrdersCount : '[0]'}
          </div>
        </div>
        <div className="ds-card">
          <div className="text-[13px] text-[var(--muted)]">To ship</div>
          <div className="mt-2 text-[26px] font-bold text-[var(--ink)] tabular-nums">
            {toShipCount > 0 ? `[${toShipCount}]` : '[0]'}
          </div>
        </div>
        <div className="ds-card">
          <div className="text-[13px] text-[var(--muted)]">Low stock</div>
          <div className="mt-2 text-[26px] font-bold text-[var(--ink)] tabular-nums">
            {lowStockProducts.length > 0 ? `[${lowStockProducts.length}]` : '[0]'}
          </div>
        </div>
      </div>

      {/* Sales Chart Area */}
      <div className="rounded-[16px] bg-[var(--placeholder)] h-[190px] md:h-[220px] flex items-center justify-center mb-6">
        <span className="text-[13px] font-medium text-[var(--muted)]">Sales, last 30 days</span>
      </div>

      {/* Recent orders & Low stock (2 columns on desktop, stacked on phone) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent orders */}
        <section>
          <h2 className="text-[18px] font-bold text-[var(--ink)] mb-3.5">Recent orders</h2>
          <div className="flex flex-col gap-3">
            {recentOrders.map((ord) => {
              const meta = getOrderStatusMeta(ord.status);
              const pillLabel =
                ord.status === 'awaiting_verification' ? 'Verify' : meta.shortLabel;
              return (
                <Link
                  key={ord.id}
                  to={`/admin/orders/${encodeURIComponent(ord.id)}`}
                  className="ds-card p-4 flex items-center justify-between gap-3 hover:border-[var(--primary)] transition-colors"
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
                      <div className="text-[14px] font-bold text-[var(--ink)] truncate">
                        #{ord.order_no} · {ord.customer_name}
                      </div>
                      <div className="text-[13px] text-[var(--muted)] tabular-nums truncate">
                        {ord.total_label} · {ord.created_label}
                      </div>
                    </div>
                  </div>
                  <span className={meta.badgeClass}>{pillLabel}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Low stock */}
        <section>
          <h2 className="text-[18px] font-bold text-[var(--ink)] mb-3.5">Low stock</h2>
          <div className="flex flex-col gap-3">
            {lowStockDisplay.map((prod) => (
              <Link
                key={prod.id}
                to={`/admin/products/${encodeURIComponent(prod.id)}`}
                className="ds-card p-4 flex items-center justify-between gap-3 hover:border-[var(--primary)] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <PlaceholderBox
                    src={prod.images[0]}
                    alt={prod.name}
                    label=""
                    roundedClass="rounded-[10px]"
                    className="w-[46px] h-[46px] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-[var(--ink)] truncate">
                      {prod.name}
                    </div>
                    <div className="text-[13px] text-[var(--muted)] truncate">
                      SKU {prod.sku}
                    </div>
                  </div>
                </div>
                <span className={prod.stock <= 3 ? 'badge-red' : 'badge-yellow'}>
                  [{prod.stock}] left
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
