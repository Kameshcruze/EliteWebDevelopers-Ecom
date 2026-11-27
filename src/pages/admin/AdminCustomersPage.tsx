import React, { useMemo, useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import { buildWhatsAppUrl } from '../../lib/commerce';

export function AdminCustomersPage() {
  const { customers, settings } = useStore();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <AdminLayout title="Customers">
      <div className="mb-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or phone"
          aria-label="Search name or phone"
          className="ds-input"
        />
      </div>

      <div className="flex flex-col gap-3">
        {filtered.map((cust) => {
          const waHref = buildWhatsAppUrl(
            cust.phone,
            `Hi ${cust.name}, greetings from ${settings.business_name}.`
          );
          return (
            <div
              key={cust.id}
              className="ds-card p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <PlaceholderBox
                  src={null}
                  alt={cust.name}
                  label=""
                  roundedClass="rounded-[10px]"
                  className="w-[46px] h-[46px] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[var(--ink)] truncate">
                    {cust.name}
                  </div>
                  <div className="text-[13px] text-[var(--muted)] tabular-nums truncate mt-0.5">
                    {cust.phone} · [{cust.order_count}]{' '}
                    {cust.order_count === 1 ? 'order' : 'orders'}
                  </div>
                </div>
              </div>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="badge-green min-h-[36px] px-4 text-[13px] hover:opacity-90"
              >
                WhatsApp
              </a>
            </div>
          );
        })}
      </div>
    </AdminLayout>
  );
}
