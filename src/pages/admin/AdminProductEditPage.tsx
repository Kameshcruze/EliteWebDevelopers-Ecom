import React, { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types';

export function AdminProductEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, categories, saveProduct, deleteProduct } = useStore();
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const isNew = !id || id === 'new';
  const existing = !isNew ? products.find((p) => p.id === id) : null;

  const [name, setName] = useState(existing?.name || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [images, setImages] = useState<string[]>(existing?.images || []);
  const [priceStr, setPriceStr] = useState(existing?.price !== null && existing?.price !== undefined ? String(existing.price) : '');
  const [mrpStr, setMrpStr] = useState(existing?.mrp !== null && existing?.mrp !== undefined ? String(existing.mrp) : '');
  const [sku, setSku] = useState(existing?.sku || '');
  const [stockStr, setStockStr] = useState(existing ? String(existing.stock) : '10');
  const [sizes, setSizes] = useState<string[]>(existing?.sizes || ['S', 'M', 'L']);
  const [addingSize, setAddingSize] = useState(false);
  const [newSizeInput, setNewSizeInput] = useState('');
  const [visible, setVisible] = useState(existing ? existing.visible : true);
  const [categoryId, setCategoryId] = useState(existing?.category_id || categories[0]?.id || 'cat-1');
  const [seoTitle, setSeoTitle] = useState(existing?.seo_title || '');
  const [metaDesc, setMetaDesc] = useState(existing?.meta_description || '');
  const [error, setError] = useState<string | null>(null);

  const handleImageAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImages((prev) => [...prev.slice(0, 3), reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddSize = () => {
    const val = newSizeInput.trim();
    if (val && !sizes.includes(val)) {
      setSizes((prev) => [...prev, val]);
    }
    setNewSizeInput('');
    setAddingSize(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Product name is required.');
      return;
    }
    setError(null);
    const parsedPrice = priceStr.trim() && !Number.isNaN(Number(priceStr)) ? Number(priceStr) : null;
    const parsedMrp = mrpStr.trim() && !Number.isNaN(Number(mrpStr)) ? Number(mrpStr) : null;
    const parsedStock = stockStr.trim() && !Number.isNaN(Number(stockStr)) ? Math.max(0, Number(stockStr)) : 0;

    const nextProduct: Product = {
      id: existing?.id || `prod-${Date.now()}`,
      name: trimmedName,
      slug:
        existing?.slug ||
        `${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`,
      description: description.trim() || '[Short product description from the admin panel.]',
      specifications: existing?.specifications || '',
      shipping_returns: existing?.shipping_returns || '',
      images,
      price: parsedPrice,
      price_label: parsedPrice !== null ? `₹${parsedPrice.toLocaleString('en-IN')}` : '₹[amount]',
      mrp: parsedMrp,
      mrp_label: parsedMrp !== null ? `₹${parsedMrp.toLocaleString('en-IN')}` : '₹[MRP]',
      sku: sku.trim() || '[code]',
      stock: parsedStock,
      low_stock_threshold: existing?.low_stock_threshold ?? 5,
      sizes,
      colors: existing?.colors || ['Colour 1', 'Colour 2'],
      visible,
      featured: existing?.featured ?? true,
      on_sale: Boolean(parsedMrp && parsedPrice && parsedMrp > parsedPrice),
      category_id: categoryId,
      seo_title: seoTitle.trim() || trimmedName,
      meta_description: metaDesc.trim(),
      created_at: existing?.created_at || new Date().toISOString(),
    };

    await saveProduct(nextProduct);
    navigate('/admin/products');
  };

  const handleDelete = async () => {
    if (existing) {
      await deleteProduct(existing.id);
    }
    navigate('/admin/products');
  };

  return (
    <AdminLayout title="Product edit">
      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left column (~60%) */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Core details & Images */}
          <section className="ds-card space-y-4">
            <div>
              <label htmlFor="prod-name" className="ds-label">
                Product name
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="[name]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="prod-desc" className="ds-label">
                Description
              </label>
              <textarea
                id="prod-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="[description]"
                className="ds-textarea"
              />
            </div>

            <div>
              <span className="ds-label">Images</span>
              <input
                ref={imgInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageAdd}
                className="hidden"
              />
              <div className="grid grid-cols-4 gap-3">
                {[0, 1, 2].map((idx) => (
                  <PlaceholderBox
                    key={idx}
                    src={images[idx]}
                    alt={`Product slot ${idx + 1}`}
                    label={idx === 0 ? 'Main' : ''}
                    roundedClass="rounded-[12px]"
                    className="aspect-square w-full"
                  />
                ))}
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="aspect-square w-full rounded-[12px] border-[1.5px] border-dashed border-[var(--input-border)] flex items-center justify-center text-[13px] font-medium text-[var(--muted)] hover:border-[var(--primary)] cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          </section>

          {/* Pricing and stock */}
          <section className="ds-card">
            <h2 className="text-[17px] font-bold text-[var(--ink)] mb-4">Pricing and stock</h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="prod-price" className="ds-label">
                  Price (₹)
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min={0}
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  placeholder="[amount]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="prod-mrp" className="ds-label">
                  MRP (₹)
                </label>
                <input
                  id="prod-mrp"
                  type="number"
                  min={0}
                  value={mrpStr}
                  onChange={(e) => setMrpStr(e.target.value)}
                  placeholder="[amount]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="prod-sku" className="ds-label">
                  SKU
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="[code]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="prod-stock" className="ds-label">
                  Stock
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  value={stockStr}
                  onChange={(e) => setStockStr(e.target.value)}
                  placeholder="[qty]"
                  className="ds-input"
                />
              </div>
            </div>
          </section>

          {/* Variants */}
          <section className="ds-card">
            <h2 className="text-[17px] font-bold text-[var(--ink)] mb-3">Variants</h2>
            <div className="text-[13px] font-semibold text-[var(--ink)] mb-2">Size</div>
            <div className="flex flex-wrap items-center gap-2">
              {sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSizes((prev) => prev.filter((s) => s !== size))}
                  title="Click to remove size"
                  className="min-w-[44px] h-[44px] px-4 rounded-full border-[1.5px] border-[var(--card-border)] bg-white text-[14px] font-semibold text-[var(--ink)] hover:border-[#9E2424] cursor-pointer"
                >
                  {size}
                </button>
              ))}
              {addingSize ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSizeInput}
                    onChange={(e) => setNewSizeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSize();
                      }
                    }}
                    placeholder="XL"
                    className="h-[44px] w-[80px] rounded-full border border-[var(--primary)] px-3 text-[14px]"
                  />
                  <button type="button" onClick={handleAddSize} className="ds-chip ds-chip-active">
                    Add
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingSize(true)}
                  className="ds-chip"
                >
                  + Add
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Right column (~40%): Visibility, Category, SEO, Save/Delete */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <section className="ds-card space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-medium text-[var(--ink)]">Visible in shop</span>
              <ToggleSwitch
                checked={visible}
                onChange={setVisible}
                ariaLabel="Visible in shop"
              />
            </div>

            <div>
              <label htmlFor="prod-category" className="ds-label">
                Category
              </label>
              <select
                id="prod-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="ds-input"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-seo-title" className="ds-label">
                SEO title
              </label>
              <input
                id="prod-seo-title"
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="[title]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="prod-meta-desc" className="ds-label">
                Meta description
              </label>
              <textarea
                id="prod-meta-desc"
                rows={4}
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
                placeholder="[text]"
                className="ds-textarea"
              />
            </div>
          </section>

          {error && <p className="text-[13px] text-[#9E2424] font-medium">{error}</p>}

          <div className="flex flex-col gap-3">
            <button type="submit" className="ds-btn-primary w-full">
              Save product
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="ds-btn-outline w-full"
            >
              Delete product
            </button>
          </div>
        </div>
      </form>
    </AdminLayout>
  );
}
