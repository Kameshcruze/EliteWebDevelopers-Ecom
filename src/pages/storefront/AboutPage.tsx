import React from 'react';
import { Link } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';

export function AboutPage() {
  const { pages, settings } = useStore();
  const aboutPage = pages.find((p) => p.slug === 'about');

  const heading = aboutPage?.title || `About ${settings.business_name}`;
  const paragraphs = aboutPage?.intro_paragraphs?.length
    ? aboutPage.intro_paragraphs
    : [
        '[Your story: who you are, what you sell and why customers trust you. Edited from Site Editor → Pages.]',
        '[Second paragraph: your values, years in business, location.]',
      ];
  const valueCards = aboutPage?.value_cards?.length
    ? aboutPage.value_cards
    : [
        { title: '[Value one]', description: '[Short description]' },
        { title: '[Value two]', description: '[Short description]' },
        { title: '[Value three]', description: '[Short description]' },
      ];

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        <PlaceholderBox
          src={aboutPage?.hero_image_url}
          alt={heading}
          label="About hero image"
          roundedClass="rounded-[16px]"
          className="w-full h-[220px] md:h-[300px] mb-6"
        />

        <h1 className="text-[28px] md:text-[32px] font-bold text-[var(--ink)] leading-tight">
          {heading}
        </h1>

        <div className="mt-4 space-y-4 max-w-[760px]">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="text-[15px] text-[var(--muted)] leading-relaxed">
              {para}
            </p>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {valueCards.map((card, idx) => (
            <div key={idx} className="ds-card">
              <h2 className="text-[17px] font-bold text-[var(--ink)]">{card.title}</h2>
              <p className="mt-1.5 text-[14px] text-[var(--muted)]">{card.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <Link to="/shop" className="ds-btn-primary w-full">
            Shop now
          </Link>
        </div>
      </div>
    </StorefrontLayout>
  );
}
