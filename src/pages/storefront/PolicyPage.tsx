import React from 'react';
import { useParams } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { useStore } from '../../context/StoreContext';

export function PolicyPage() {
  const { slug } = useParams();
  const { pages } = useStore();

  const page =
    pages.find((p) => p.slug === slug) ||
    pages.find((p) => p.slug === 'privacy') || {
      id: 'fallback',
      slug: slug || 'privacy',
      title: 'Privacy policy',
      updated_label: 'Last updated [date]',
      sections: [
        {
          heading: '[Section heading]',
          body: '[Section text, written with the rich-text editor in Site Editor → Pages. The same layout is used for Terms, Shipping and Refund policies.]',
        },
      ],
      updated_at: '',
    };

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        <div className="max-w-[740px]">
          <h1 className="text-[28px] md:text-[32px] font-bold text-[var(--ink)]">{page.title}</h1>
          <p className="mt-1.5 text-[13px] text-[var(--muted)]">{page.updated_label}</p>

          <div className="mt-6 space-y-6">
            {page.sections.map((sec, idx) => (
              <section key={idx}>
                <h2 className="text-[18px] font-bold text-[var(--ink)]">{sec.heading}</h2>
                <p className="mt-2 text-[15px] text-[var(--muted)] leading-relaxed whitespace-pre-line">
                  {sec.body}
                </p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
