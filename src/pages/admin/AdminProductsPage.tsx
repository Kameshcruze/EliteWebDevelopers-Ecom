import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../lib/commerce';

export function AdminProductsPage() {
  const { products, importProductsCsv } = useStore();
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'draft' | 'low_stock'>('all');
  const [importNote, setImportNote] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (filter === 'active' && !p.visible) return false;
      if (filter === 'draft' && p.visible) return false;
      if (filter === 'low_stock' && !(p.stock > 0 && p.stock <= p.low_stock_threshold)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, filter, search]);

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const count = await importProductsCsv(text);
    setImportNote(
      count > 0
        ? `Imported ${count} products from CSV.`
        : 'CSV needs a header row (name,price,sku,stock,description) and at least one product row.'
    );
    e.target.value = '';
  };

  return (
    <AdminLayout title="Products">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products"
          aria-label="Search products"
          className="ds-input flex-1 min-w-[200px]"
        />
        <Link to="/admin/products/new" className="ds-btn-primary">
          Add product
        </Link>
        <input
          ref={csvInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleCsvFile}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => csvInputRef.current?.click()}
          className="ds-chip h-[48px] px-5"
        >
          Import CSV
        </button>
      </div>

      {importNote && (
        <div className="mb-4 px-4 py-3 rounded-[12px] bg-[#DFEFE9] text-[#165B4A] text-[14px] font-medium">
          {importNote}
        </div>
      )}

      {/* Status chips */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 mb-5 no-scrollbar">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'active', label: 'Active' },
            { key: 'draft', label: 'Draft' },
            { key: 'low_stock', label: 'Low stock' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`ds-chip ${filter === tab.key ? 'ds-chip-active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Product rows */}
      <div className="flex flex-col gap-3">
        {filtered.map((prod) => {
          const isDraft = !prod.visible;
          const isLow = prod.visible && prod.stock <= prod.low_stock_threshold;
          const badge = isDraft
            ? { label: 'Draft', cls: 'badge-grey' }
            : isLow
              ? { label: 'Low stock', cls: 'badge-red' }
              : { label: 'Active', cls: 'badge-green' };

          const priceText =
            prod.price !== null ? formatInr(prod.price) : prod.price_label || '₹[amount]';

          return (
            <Link
              key={prod.id}
              to={`/admin/products/${encodeURIComponent(prod.id)}`}
              className="ds-card p-4 flex items-center justify-between gap-4 hover:border-[var(--primary)] transition-colors"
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
                  <div className="text-[15px] font-bold text-[var(--ink)] truncate">
                    {prod.name}
                  </div>
                  <div className="text-[13px] text-[var(--muted)] tabular-nums truncate mt-0.5">
                    SKU {prod.sku} · {priceText}
                  </div>
                </div>
              </div>
              <span className={badge.cls}>{badge.label}</span>
            </Link>
          );
        })}
      </div>
    </AdminLayout>
  );
}
