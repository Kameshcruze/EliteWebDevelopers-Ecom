import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../lib/commerce';
import { PlaceholderBox } from './PlaceholderBox';

interface ProductCardProps {
  product: Product;
  priceDisplayMode?: 'bracket' | 'rupee';
}

export function ProductCard({ product, priceDisplayMode = 'rupee' }: ProductCardProps) {
  const { addToCart } = useStore();
  const [added, setAdded] = useState(false);

  const displayPrice =
    product.price !== null
      ? formatInr(product.price)
      : priceDisplayMode === 'bracket'
        ? '[Price]'
        : product.price_label || '₹[amount]';

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart({
      product_id: product.id,
      name: product.name,
      price: product.price,
      price_label: product.price !== null ? formatInr(product.price) : product.price_label,
      size: product.sizes[1] || product.sizes[0] || 'M',
      color: product.colors[0] || 'Colour 1',
      quantity: 1,
      image_url: product.images[0] || null,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  };

  return (
    <div className="flex flex-col">
      <Link to={`/product/${product.slug}`} className="group block">
        <PlaceholderBox
          src={product.images[0]}
          alt={product.name}
          label="Product image"
          roundedClass="rounded-[12px]"
          className="aspect-square w-full mb-2.5 transition-opacity duration-150 group-hover:opacity-95"
        />
        <div className="text-[14px] font-medium text-[var(--ink)] leading-snug truncate">
          {product.name}
        </div>
        <div className="text-[13px] text-[var(--muted)] tabular-nums mt-0.5 mb-2.5">
          {displayPrice}
        </div>
      </Link>
      <button
        type="button"
        onClick={handleAdd}
        className="w-full h-[44px] rounded-[10px] border border-[var(--ink)] bg-white text-[var(--ink)] text-[13px] font-semibold hover:bg-[var(--soft)] transition-colors cursor-pointer whitespace-nowrap"
      >
        {added ? 'Added to cart' : 'Add to cart'}
      </button>
    </div>
  );
}
