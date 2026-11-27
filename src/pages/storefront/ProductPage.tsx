import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { ProductCard } from '../../components/ui/ProductCard';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../lib/commerce';

export function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { products, addToCart } = useStore();

  const product =
    products.find((p) => p.slug === slug || p.id === slug) || products.find((p) => p.visible) || products[0];

  const [activeThumb, setActiveThumb] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[1] || product.sizes[0] || 'M');
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || 'Colour 1');
  const [quantity, setQuantity] = useState(1);
  const [pinCode, setPinCode] = useState('');
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const thumbnails = [0, 1, 2, 3].map((idx) => product.images[idx] || null);
  const relatedProducts = products
    .filter((p) => p.visible && p.id !== product.id)
    .slice(0, 4);

  const stockBadge =
    product.stock <= 0
      ? { text: 'Out of stock', cls: 'badge-red' }
      : product.stock <= product.low_stock_threshold
        ? { text: `Low stock (${product.stock} left)`, cls: 'badge-red' }
        : { text: 'In stock', cls: 'badge-green' };

  const priceDisplay =
    product.price !== null ? formatInr(product.price) : product.price_label || '₹[amount]';
  const mrpDisplay =
    product.mrp !== null ? formatInr(product.mrp) : product.mrp_label || '₹[MRP]';

  const handleAddToCart = () => {
    addToCart({
      product_id: product.id,
      name: product.name,
      price: product.price,
      price_label: priceDisplay,
      size: selectedSize,
      color: selectedColor,
      quantity,
      image_url: product.images[0] || null,
    });
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1500);
  };

  const handleBuyNow = () => {
    addToCart({
      product_id: product.id,
      name: product.name,
      price: product.price,
      price_label: priceDisplay,
      size: selectedSize,
      color: selectedColor,
      quantity,
      image_url: product.images[0] || null,
    });
    navigate('/checkout');
  };

  const handleCheckPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setPinMessage('Enter a valid 6-digit PIN code.');
      return;
    }
    setPinMessage(`Delivery available to ${pinCode.trim()} in 3–5 business days.`);
  };

  const accordionItems = [
    { key: 'desc', title: 'Description', content: product.description },
    {
      key: 'specs',
      title: 'Specifications',
      content: product.specifications || `SKU: ${product.sku}`,
    },
    {
      key: 'ship',
      title: 'Shipping and returns',
      content: product.shipping_returns || 'Standard shipping and return terms apply.',
    },
  ];

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        {/* Two-pane layout: stacked on phone, ~60/40 split on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Gallery (7 cols on desktop) */}
          <div className="lg:col-span-7">
            <PlaceholderBox
              src={thumbnails[activeThumb]}
              alt={product.name}
              label="Product image"
              roundedClass="rounded-[16px]"
              className="w-full aspect-square"
            />
            <div className="grid grid-cols-4 gap-3 mt-3">
              {thumbnails.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveThumb(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`rounded-[12px] overflow-hidden border-2 transition-colors cursor-pointer ${
                    activeThumb === idx ? 'border-[var(--primary)]' : 'border-transparent'
                  }`}
                >
                  <PlaceholderBox
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    label=""
                    roundedClass="rounded-[10px]"
                    className="w-full aspect-square"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Purchase Panel (5 cols on desktop) */}
          <div className="lg:col-span-5">
            <span className={stockBadge.cls}>{stockBadge.text}</span>

            <h1 className="mt-3 text-[28px] md:text-[32px] font-bold leading-tight text-[var(--ink)]">
              {product.name}
            </h1>

            <div className="mt-2 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-[24px] font-bold text-[var(--ink)]">{priceDisplay}</span>
              <span className="text-[15px] text-[var(--muted)] line-through">{mrpDisplay}</span>
            </div>

            <p className="mt-3 text-[15px] text-[var(--muted)] leading-relaxed">
              {product.description}
            </p>

            {/* Size selector */}
            {product.sizes.length > 0 && (
              <div className="mt-5">
                <div className="text-[13px] font-semibold text-[var(--ink)] mb-2">Size</div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[44px] h-[44px] px-4 rounded-full border-[1.5px] text-[14px] font-semibold cursor-pointer transition-colors ${
                        selectedSize === size
                          ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                          : 'bg-white border-[var(--card-border)] text-[var(--ink)] hover:border-[var(--primary)]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Colour selector */}
            {product.colors.length > 0 && (
              <div className="mt-5">
                <div className="text-[13px] font-semibold text-[var(--ink)] mb-2">Colour</div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`ds-chip ${selectedColor === color ? 'ds-chip-active' : ''}`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity stepper + Add to cart */}
            <div className="mt-6 flex items-center gap-3">
              <div className="inline-flex items-center h-[48px] rounded-full border-[1.5px] border-[var(--card-border)] bg-white px-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-[40px] h-[44px] flex items-center justify-center text-[var(--ink)] cursor-pointer"
                >
                  <Minus size={16} strokeWidth={2} />
                </button>
                <span className="w-[32px] text-center text-[15px] font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="w-[40px] h-[44px] flex items-center justify-center text-[var(--ink)] cursor-pointer"
                >
                  <Plus size={16} strokeWidth={2} />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={product.stock <= 0}
                className="ds-btn-primary flex-1"
              >
                {addedFeedback ? 'Added to cart' : 'Add to cart'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={product.stock <= 0}
              className="ds-btn-outline w-full mt-3"
            >
              Buy now
            </button>

            {/* Delivery PIN check */}
            <form onSubmit={handleCheckPin} className="mt-5 flex items-center gap-2.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinCode}
                onChange={(e) => {
                  setPinCode(e.target.value.replace(/\D/g, ''));
                  setPinMessage(null);
                }}
                placeholder="Delivery PIN code"
                aria-label="Delivery PIN code"
                className="ds-input flex-1"
              />
              <button type="submit" className="ds-chip h-[48px] px-5">
                Check
              </button>
            </form>
            {pinMessage && (
              <p className="mt-2 text-[13px] text-[var(--primary)] font-medium">{pinMessage}</p>
            )}

            {/* Accordion rows */}
            <div className="mt-5 flex flex-col gap-2.5">
              {accordionItems.map((row) => {
                const isOpen = openAccordion === row.key;
                return (
                  <div
                    key={row.key}
                    className="bg-white border border-[var(--card-border)] rounded-[14px] px-4"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenAccordion(isOpen ? null : row.key)}
                      className="w-full min-h-[52px] flex items-center justify-between text-left text-[15px] font-semibold text-[var(--ink)] cursor-pointer"
                    >
                      <span>{row.title}</span>
                      {isOpen ? (
                        <Minus size={18} strokeWidth={2} />
                      ) : (
                        <Plus size={18} strokeWidth={2} />
                      )}
                    </button>
                    {isOpen && (
                      <div className="pb-4 text-[14px] text-[var(--muted)] leading-relaxed">
                        {row.content}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* You may also like */}
        <section className="mt-12">
          <h2 className="text-[20px] md:text-[22px] font-bold text-[var(--ink)] mb-5">
            You may also like
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      </div>
    </StorefrontLayout>
  );
}
