import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import type { HeroSlide, HomepageSection, TestimonialItem } from '../../types';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { ProductCard } from '../../components/ui/ProductCard';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';

export function HomePage() {
  const { sections, categories, products, subscribeNewsletter } = useStore();
  const navigate = useNavigate();
  const [mobileSearch, setMobileSearch] = useState('');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSaved, setNewsletterSaved] = useState(false);

  const visibleProducts = products.filter((p) => p.visible);
  const featuredList = visibleProducts.filter((p) => p.featured);
  const displayProducts = featuredList.length > 0 ? featuredList : visibleProducts;

  const handleMobileSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = mobileSearch.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    await subscribeNewsletter(newsletterEmail.trim());
    setNewsletterSaved(true);
    setNewsletterEmail('');
  };

  const renderSection = (section: HomepageSection) => {
    if (!section.enabled) return null;

    switch (section.type) {
      case 'hero': {
        const slides = (section.config.slides as HeroSlide[] | undefined) || [
          {
            id: 'default-slide',
            headline: '[Headline for your business]',
            supporting_text: '[One line about your products or offer.]',
            button_label: 'Shop now',
            button_link: '/shop',
            secondary_label: 'Learn more',
            secondary_link: '/about',
            image_url: null,
          },
        ];
        const safeIdx = Math.min(activeSlideIdx, slides.length - 1);
        const slide = slides[safeIdx];

        return (
          <section key={section.id} className="ds-container pt-4 pb-8 md:py-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 items-center">
              {/* Image appears first on phone, right column on tablet/desktop */}
              <div className="order-1 md:order-2">
                <PlaceholderBox
                  src={slide.image_url}
                  alt={slide.headline}
                  label={
                    slides.length > 1
                      ? `Hero image · slide ${safeIdx + 1} of ${slides.length}`
                      : 'Hero image'
                  }
                  roundedClass="rounded-[16px]"
                  className="w-full aspect-[4/3] md:aspect-[5/4]"
                />
              </div>

              {/* Copy column */}
              <div className="order-2 md:order-1">
                <h1 className="text-[32px] md:text-[42px] lg:text-[48px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--ink)]">
                  {slide.headline}
                </h1>
                <p className="mt-3 text-[15px] md:text-[16px] text-[var(--muted)] leading-relaxed">
                  {slide.supporting_text}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link to={slide.button_link || '/shop'} className="ds-btn-primary">
                    {slide.button_label || 'Shop now'}
                  </Link>
                  {slide.secondary_label && (
                    <Link
                      to={slide.secondary_link || '/about'}
                      className="hidden lg:inline-flex ds-btn-outline"
                    >
                      {slide.secondary_label}
                    </Link>
                  )}
                </div>

                {/* Carousel indicator dots */}
                {slides.length > 1 && (
                  <div className="mt-5 flex items-center gap-2" role="tablist" aria-label="Hero slides">
                    {slides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === safeIdx}
                        aria-label={`Slide ${idx + 1}`}
                        onClick={() => setActiveSlideIdx(idx)}
                        className="h-[6px] rounded-full transition-all duration-150 cursor-pointer"
                        style={{
                          width: idx === safeIdx ? '24px' : '6px',
                          backgroundColor: idx === safeIdx ? 'var(--primary)' : '#CFCBBF',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      }

      case 'categories': {
        const heading = (section.config.heading as string) || 'Shop by category';
        return (
          <section key={section.id} className="ds-container py-6 md:py-8">
            <h2 className="text-[20px] md:text-[22px] font-bold text-[var(--ink)] mb-5">
              {heading}
            </h2>
            {/* Horizontal scroll on phone, 4-col tablet, 6-col desktop */}
            <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-4 lg:grid-cols-6 md:gap-6 md:overflow-visible no-scrollbar">
              {categories.slice(0, 6).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="flex flex-col items-center shrink-0 w-[84px] md:w-auto group"
                >
                  <PlaceholderBox
                    src={cat.image_url}
                    alt={cat.name}
                    label=""
                    roundedClass="rounded-full"
                    className="w-[76px] h-[76px] md:w-full md:h-auto md:aspect-square transition-opacity group-hover:opacity-90"
                  />
                  <span className="mt-2.5 text-[13px] font-medium text-[var(--ink)] text-center truncate w-full">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );
      }

      case 'featured_products': {
        const heading = (section.config.heading as string) || 'Featured products';
        const itemsToShow = displayProducts.slice(0, 4);
        return (
          <section key={section.id} className="ds-container py-6 md:py-8">
            <h2 className="text-[20px] md:text-[22px] font-bold text-[var(--ink)] mb-5">
              {heading}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {itemsToShow.map((prod) => (
                <ProductCard key={prod.id} product={prod} priceDisplayMode="bracket" />
              ))}
            </div>
          </section>
        );
      }

      case 'offer_banner': {
        const headline = (section.config.headline as string) || '[Offer headline]';
        const details = (section.config.details as string) || '[Offer details, code or deadline]';
        const buttonLabel = (section.config.button_label as string) || 'Claim offer';
        const buttonLink = (section.config.button_link as string) || '/shop';
        const imageUrl = (section.config.image_url as string | null) ?? null;

        return (
          <section key={section.id} className="ds-container py-6 md:py-8">
            <div className="bg-[var(--dark)] text-white rounded-[16px] p-6 md:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
              <div className="flex flex-col md:flex-row lg:flex-col md:items-center lg:items-start justify-between gap-5">
                <div>
                  <h2 className="text-[22px] md:text-[26px] font-bold leading-tight text-white">
                    {headline}
                  </h2>
                  <p className="mt-2 text-[14px] text-white/75">{details}</p>
                </div>
                <Link
                  to={buttonLink}
                  className="inline-flex items-center justify-center h-[48px] px-7 rounded-full bg-white text-[var(--ink)] text-[14px] font-semibold hover:bg-[var(--soft)] transition-colors whitespace-nowrap w-fit"
                >
                  {buttonLabel}
                </Link>
              </div>
              <div className="hidden lg:block">
                <PlaceholderBox
                  src={imageUrl}
                  alt={headline}
                  label="Offer image"
                  roundedClass="rounded-[12px]"
                  className="w-full h-[180px]"
                />
              </div>
            </div>
          </section>
        );
      }

      case 'testimonials': {
        const heading = (section.config.heading as string) || 'What customers say';
        const items = (section.config.items as TestimonialItem[] | undefined) || [
          { id: 't1', text: '[Customer review text goes here.]', author: '[Customer name]' },
        ];
        return (
          <section key={section.id} className="ds-container py-6 md:py-8">
            <h2 className="text-[20px] md:text-[22px] font-bold text-[var(--ink)] mb-5">
              {heading}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {items.map((item) => (
                <div key={item.id} className="ds-card flex flex-col justify-between gap-3">
                  <p className="text-[14px] text-[var(--ink)] leading-relaxed">{item.text}</p>
                  <div className="text-[14px] font-bold text-[var(--ink)]">{item.author}</div>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'brand_logos': {
        const logos = (section.config.logos as string[] | undefined) || [
          'Brand logo',
          'Brand logo',
          'Brand logo',
          'Brand logo',
          'Brand logo',
        ];
        return (
          <section key={section.id} className="ds-container py-4 md:py-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {logos.map((logo, idx) => (
                <div
                  key={`${logo}-${idx}`}
                  className="h-[52px] rounded-[12px] bg-[var(--placeholder)] flex items-center justify-center text-[13px] font-medium text-[var(--muted)]"
                >
                  {logo}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'newsletter': {
        const heading = (section.config.heading as string) || 'Stay in the loop';
        const pitch = (section.config.pitch as string) || '[Newsletter pitch.]';
        const buttonLabel = (section.config.button_label as string) || 'Subscribe';

        return (
          <section key={section.id} className="bg-[var(--soft)] mt-6 py-8 md:py-10">
            <div className="ds-container flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div>
                <h2 className="text-[20px] md:text-[22px] font-bold text-[var(--ink)]">
                  {heading}
                </h2>
                <p className="mt-1 text-[14px] text-[var(--muted)]">{pitch}</p>
              </div>
              <form
                onSubmit={handleNewsletter}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    setNewsletterSaved(false);
                  }}
                  placeholder="Your email"
                  aria-label="Your email"
                  className="h-[48px] md:w-[280px] rounded-full border border-[var(--card-border)] bg-white px-5 text-[14px] text-[var(--ink)] placeholder:text-[#6B6A63] focus:outline-none focus:border-[var(--primary)]"
                />
                <button type="submit" className="ds-btn-primary">
                  {newsletterSaved ? 'Subscribed' : buttonLabel}
                </button>
              </form>
            </div>
          </section>
        );
      }

      case 'footer':
        return null;
    }
  };

  return (
    <StorefrontLayout>
      {/* Phone inline search pill right below 56px header matching Screenshot 1 */}
      <div className="md:hidden px-4 pt-3 pb-1">
        <form onSubmit={handleMobileSearch}>
          <input
            type="search"
            value={mobileSearch}
            onChange={(e) => setMobileSearch(e.target.value)}
            placeholder="Search products"
            aria-label="Search products"
            className="w-full h-[46px] rounded-full border border-[var(--input-border)] bg-white px-5 text-[14px] text-[var(--ink)] placeholder:text-[#6B6A63] focus:outline-none focus:border-[var(--primary)]"
          />
        </form>
      </div>

      {sections.map((section) => renderSection(section))}
    </StorefrontLayout>
  );
}
