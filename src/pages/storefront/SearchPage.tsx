import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { ProductCard } from '../../components/ui/ProductCard';
import { useStore } from '../../context/StoreContext';

export function SearchPage() {
  const { products, categories } = useStore();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const visible = products.filter((p) => p.visible);
    if (!query.trim()) return visible.slice(0, 8);
    const q = query.trim().toLowerCase();
    return visible.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [products, query]);

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-8">
        <h1 className="text-[26px] font-bold text-[var(--ink)] mb-4">Search</h1>

        <div className="relative max-w-[560px] mb-5">
          <Search
            size={18}
            strokeWidth={2}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products"
            aria-label="Search products"
            className="ds-input pl-11 rounded-full"
          />
        </div>

        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 mb-6 no-scrollbar">
          {categories.slice(0, 4).map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${encodeURIComponent(cat.slug)}`}
              className="ds-chip"
            >
              {cat.name}
            </Link>
          ))}
        </div>

        <div className="text-[14px] text-[var(--muted)] mb-4">
          {query.trim() ? `${results.length} matching products` : 'Popular products'}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {results.map((prod) => (
            <ProductCard key={prod.id} product={prod} />
          ))}
        </div>
      </div>
    </StorefrontLayout>
  );
}
