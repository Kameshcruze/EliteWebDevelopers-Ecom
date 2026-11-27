import React, { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const PRESET_COLORS = ['#1F6F5C', '#1D4ED8', '#9A3412', '#6B21A8', '#1A1A1A'];

export function FirstRunWizardPage() {
  const { setupStatus, completeSetupWizard } = useStore();
  const navigate = useNavigate();
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#1F6F5C');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [ownerLoginId, setOwnerLoginId] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [editorPassword, setEditorPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (setupStatus === 'complete') {
    return <Navigate to="/" replace />;
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setError('Enter your business name.');
      return;
    }
    if (ownerLoginId.trim().length < 3) {
      setError('Owner login ID must be at least 3 characters (email or username).');
      return;
    }
    if (ownerPassword.trim().length < 8) {
      setError('Owner password must be at least 8 characters.');
      return;
    }
    if (editorPassword.trim().length < 6) {
      setError('Site Editor password must be at least 6 characters.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await completeSetupWizard({
        businessName,
        primaryColor,
        industry,
        logoUrl,
        ownerName,
        ownerLoginId,
        ownerPassword,
        editorPassword,
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      console.error('[Setup Wizard] Failed to save setup:', err);
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to save store setup. Please check your details and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] py-10 px-4">
      <div className="max-w-[520px] mx-auto">
        <div className="text-center mb-6">
          <div className="w-[64px] h-[64px] rounded-[16px] bg-[var(--placeholder)] mx-auto flex items-center justify-center overflow-hidden mb-3">
            {logoUrl ? (
              <img src={logoUrl} alt="Business logo" className="w-full h-full object-cover" />
            ) : (
              <span className="text-[13px] font-medium text-[var(--muted)]">Logo</span>
            )}
          </div>
          <h1 className="text-[28px] font-bold text-[var(--ink)]">Set up your store</h1>
          <p className="mt-1 text-[14px] text-[var(--muted)]">
            Configure your brand, create the owner account, and set your Site Editor lock password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="ds-card space-y-5">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-3">1. Brand identity</h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="wiz-name" className="ds-label">
                  Business name
                </label>
                <input
                  id="wiz-name"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="[Business Name]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="wiz-industry" className="ds-label">
                  Industry
                </label>
                <input
                  id="wiz-industry"
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="[Apparel, Homeware, Food, Electronics...]"
                  className="ds-input"
                />
              </div>

              <div>
                <span className="ds-label">Logo (optional)</span>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="ds-chip"
                  >
                    Upload logo
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl(null)}
                      className="text-[13px] font-semibold text-[var(--muted)] underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="wiz-color" className="ds-label">
                  Primary brand colour
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setPrimaryColor(hex)}
                      aria-label={`Select colour ${hex}`}
                      className="w-10 h-10 rounded-full border-2 cursor-pointer"
                      style={{
                        backgroundColor: hex,
                        borderColor: primaryColor === hex ? '#1A1A1A' : 'transparent',
                      }}
                    />
                  ))}
                  <input
                    id="wiz-color"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    aria-label="Custom brand colour"
                    className="w-10 h-10 rounded-full cursor-pointer border border-[var(--input-border)]"
                  />
                  <span className="text-[13px] text-[var(--muted)] font-mono">{primaryColor}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--card-border)] pt-5">
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-3">
              2. Owner account and editor lock
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="wiz-owner-name" className="ds-label">
                  Owner full name
                </label>
                <input
                  id="wiz-owner-name"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="[Owner name]"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="wiz-owner-login" className="ds-label">
                  Owner login ID
                </label>
                <input
                  id="wiz-owner-login"
                  type="text"
                  autoComplete="username"
                  value={ownerLoginId}
                  onChange={(e) => setOwnerLoginId(e.target.value)}
                  placeholder="owner or owner@example.com"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="wiz-owner-pass" className="ds-label">
                  Owner password
                </label>
                <input
                  id="wiz-owner-pass"
                  type="password"
                  autoComplete="new-password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="ds-input"
                />
              </div>

              <div>
                <label htmlFor="wiz-editor-pass" className="ds-label">
                  Site Editor lock password
                </label>
                <input
                  id="wiz-editor-pass"
                  type="password"
                  value={editorPassword}
                  onChange={(e) => setEditorPassword(e.target.value)}
                  placeholder="Separate password to unlock Site Editor"
                  className="ds-input"
                />
                <p className="mt-1 text-[12px] text-[var(--muted)]">
                  Required to unlock website branding, homepage sections, menus, and pages.
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#E5B4B4] bg-[#FDECEC] p-3.5 flex items-start gap-2.5 text-[13px] text-[#9E2424] font-medium leading-relaxed"
            >
              <AlertCircle size={18} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={submitting} className="ds-btn-primary w-full">
            {submitting ? 'Setting up store...' : 'Create store and seed sample content'}
          </button>
        </form>
      </div>
    </div>
  );
}
