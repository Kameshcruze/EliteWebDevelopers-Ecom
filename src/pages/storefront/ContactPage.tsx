import React, { useState } from 'react';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { useStore } from '../../context/StoreContext';
import { buildWhatsAppUrl, isSafeUrl } from '../../lib/commerce';

export function ContactPage() {
  const { settings, submitContactForm } = useStore();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) {
      setError('Please enter your name and message.');
      return;
    }
    setError(null);
    await submitContactForm({ name, mobile, email, message });
    setSent(true);
    setName('');
    setMobile('');
    setEmail('');
    setMessage('');
  };

  const whatsappHref = buildWhatsAppUrl(
    settings.owner_whatsapp || settings.contact_phone,
    `Hi ${settings.business_name}, I have a question.`
  );

  return (
    <StorefrontLayout>
      <div className="ds-container py-6 md:py-10">
        <h1 className="text-[26px] md:text-[30px] font-bold text-[var(--ink)] mb-5">Contact us</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Contact form (~60%) */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 ds-card space-y-4">
            <div>
              <label htmlFor="contact-name" className="ds-label">
                Your name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="[name]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="contact-mobile" className="ds-label">
                Mobile number
              </label>
              <input
                id="contact-mobile"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 [mobile number]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="ds-label">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="[email]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="ds-label">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="[message]"
                className="ds-textarea"
              />
            </div>

            {error && <p className="text-[13px] text-[#9E2424] font-medium">{error}</p>}
            {sent && (
              <p className="text-[13px] text-[var(--primary)] font-medium">
                Message sent. We will get back to you shortly.
              </p>
            )}

            <button type="submit" className="ds-btn-primary w-full">
              Send message
            </button>
          </form>

          {/* Info box + Map placeholder (~40%) */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="ds-card">
              <h2 className="text-[18px] font-bold text-[var(--ink)] mb-2">Visit or call</h2>
              <div className="text-[14px] text-[var(--muted)] leading-relaxed space-y-1">
                <div>{settings.shop_address}</div>
                <div>Phone: {settings.contact_phone}</div>
                <div>Email: {settings.contact_email}</div>
                <div>Hours: {settings.shop_hours}</div>
              </div>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-outline w-full mt-5"
              >
                Chat on WhatsApp
              </a>
            </div>

            <div className="rounded-[16px] overflow-hidden bg-[var(--placeholder)] h-[220px] flex items-center justify-center">
              {isSafeUrl(settings.map_embed_url) && settings.map_embed_url ? (
                <iframe
                  src={settings.map_embed_url}
                  title="Shop location map"
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              ) : (
                <span className="text-[13px] font-medium text-[var(--muted)]">Map</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
