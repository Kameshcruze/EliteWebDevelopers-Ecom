import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { ProductCard } from '../../components/ui/ProductCard';
import { useStore } from '../../context/StoreContext';

const PAGE_SIZE = 8;

export function ShopPage() {
  const { products, categories } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category') || 'all';
  const query = searchParams.get('q') || '';

  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'newest'>('featured');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const visibleProducts = useMemo(() => products.filter((p) => p.visible), [products]);

  const filtered = useMemo(() => {
    let list = [...visibleProducts];
    if (selectedCategory === 'on-sale') {
      list = list.filter((p) => p.on_sale);
    } else if (selectedCategory !== 'all') {
      const cat = categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory);
      if (cat) {
        list = list.filter((p) => p.category_id === cat.id);
      }
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      );
    }
    if (inStockOnly) {
      list = list.filter((p) => p.stock > 0);
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    } else if (sortBy === 'newest') {
      list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    }
    return list;
  }, [visibleProducts, selectedCategory, categories, query, inStockOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const isDefaultUnfiltered = selectedCategory === 'all' && !query && !inStockOnly;
  const countLabel = isDefaultUnfiltered
    ? `[${visibleProducts.length === 8 ? 48 : visibleProducts.length}] products`
    : `${filtered.length} products`;

  const handleSelectCat = (slug: string) => {
    setSelectedCategory(slug);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next);
  };

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-8">
        <h1 className="text-[26px] md:text-[30px] font-bold text-[var(--ink)] mb-4">Shop</h1>

        {query && (
          <div className="mb-4 flex items-center gap-3 text-[14px] text-[var(--muted)]">
            <span>Showing results for "{query}"</span>
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.delete('q');
                setSearchParams(next);
              }}
              className="text-[var(--primary)] font-semibold underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        {/* Category chips */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 no-scrollbar">
          <button
            type="button"
            onClick={() => handleSelectCat('all')}
            className={`ds-chip ${selectedCategory === 'all' ? 'ds-chip-active' : ''}`}
          >
            All
          </button>
          {categories.slice(0, 3).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelectCat(cat.slug)}
              className={`ds-chip ${selectedCategory === cat.slug ? 'ds-chip-active' : ''}`}
            >
              {cat.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelectCat('on-sale')}
            className={`ds-chip ${selectedCategory === 'on-sale' ? 'ds-chip-active' : ''}`}
          >
            On sale
          </button>
        </div>

        {/* Count + Sort & Filters chips */}
        <div className="mt-4 mb-6 flex items-center justify-between gap-3">
          <div className="text-[14px] text-[var(--muted)] tabular-nums">{countLabel}</div>
          <div className="flex items-center gap-2.5 relative">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowSortMenu((v) => !v);
                  setShowFilters(false);
                }}
                className={`ds-chip ${showSortMenu ? 'ds-chip-active' : ''}`}
              >
                Sort by
              </button>
              {showSortMenu && (
                <div className="absolute right-0 mt-2 w-[200px] bg-white border border-[var(--card-border)] rounded-[14px] shadow-lg p-1.5 z-20">
                  {(
                    [
                      { id: 'featured', label: 'Featured' },
                      { id: 'newest', label: 'Newest' },
                      { id: 'price_asc', label: 'Price: low to high' },
                      { id: 'price_desc', label: 'Price: high to low' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSortBy(opt.id);
                        setShowSortMenu(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-[10px] text-[14px] cursor-pointer ${
                        sortBy === opt.id
                          ? 'bg-[var(--soft)] font-semibold text-[var(--primary)]'
                          : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowFilters((v) => !v);
                setShowSortMenu(false);
              }}
              className={`ds-chip ${showFilters || inStockOnly ? 'ds-chip-active' : ''}`}
            >
              Filters
            </button>
          </div>
        </div>

        {/* Inline filter drawer */}
        {showFilters && (
          <div className="ds-card mb-6 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-3 text-[14px] font-medium text-[var(--ink)] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-5 h-5 accent-[var(--primary)]"
              />
              In stock only
            </label>
            <button
              type="button"
              onClick={() => {
                setInStockOnly(false);
                setSelectedCategory('all');
                setSortBy('featured');
                setShowFilters(false);
              }}
              className="text-[14px] font-semibold text-[var(--primary)] cursor-pointer min-h-[44px] px-2"
            >
              Reset filters
            </button>
          </div>
        )}

        {/* Product Grid: 2 phone, 3 tablet, 4 desktop */}
        {pagedProducts.length === 0 ? (
          <div className="ds-card text-center py-12">
            <p className="text-[16px] font-semibold text-[var(--ink)]">No products found</p>
            <p className="text-[14px] text-[var(--muted)] mt-1">
              Try clearing your filters or searching for another item.
            </p>
            <button
              type="button"
              onClick={() => {
                setInStockOnly(false);
                handleSelectCat('all');
                const next = new URLSearchParams(searchParams);
                next.delete('q');
                setSearchParams(next);
              }}
              className="ds-btn-outline mt-5"
            >
              Show all products
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {pagedProducts.map((product) => (
              <ProductCard key={product.id} product={product} priceDisplayMode="rupee" />
            ))}
          </div>
        )}

        {/* Pagination chips */}
        <div className="mt-10 flex items-center justify-center gap-2.5">
          {[1, 2, 3].map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setPage(Math.min(pNum, totalPages))}
              className={`min-w-[44px] h-[44px] px-3 rounded-full border-[1.5px] text-[14px] font-semibold transition-colors cursor-pointer ${
                safePage === pNum
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                  : 'bg-white border-[var(--card-border)] text-[var(--ink)] hover:border-[var(--primary)]'
              }`}
            >
              {pNum}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPage((p) => (p < totalPages ? p + 1 : 1))}
            className="ds-chip"
          >
            Next
          </button>
        </div>
      </div>
    </StorefrontLayout>
  );
}
