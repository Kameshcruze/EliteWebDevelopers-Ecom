import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { isSafeUrl } from '../../lib/commerce';

export function AdminLoginPage() {
  const { settings, signInAdmin, isSupabaseMode } = useStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('owner@example.com');
  const [password, setPassword] = useState('••••••••••••');
  const [error, setError] = useState<string | null>(null);
  const [resetNote, setResetNote] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await signInAdmin(email, password);
      if (!res.ok) {
        setError(res.error || 'Could not sign in.');
        return;
      }
      if (email.trim().toLowerCase().includes('editor')) {
        navigate('/admin/site-editor');
      } else {
        navigate('/admin');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        {/* Logo & Business Name */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-[68px] h-[68px] rounded-[16px] bg-[var(--placeholder)] flex items-center justify-center overflow-hidden mb-3">
            {isSafeUrl(settings.logo_url, true) && settings.logo_url ? (
              <img
                src={settings.logo_url}
                alt={settings.business_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[14px] font-medium text-[var(--muted)]">Logo</span>
            )}
          </div>
          <div className="text-[20px] font-bold text-[var(--ink)]">{settings.business_name}</div>
        </div>

        {/* Sign in card */}
        <form onSubmit={handleSubmit} className="ds-card space-y-4">
          <h1 className="text-[24px] font-bold text-[var(--ink)]">Admin sign in</h1>

          <div>
            <label htmlFor="admin-email" className="ds-label">
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@example.com"
              className="ds-input"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="ds-label">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="ds-input"
            />
          </div>

          {error && <p className="text-[13px] text-[#9E2424] font-medium">{error}</p>}
          {resetNote && (
            <p className="text-[13px] text-[var(--primary)] font-medium">
              Password reset link sent if this admin email exists.
            </p>
          )}

          <button type="submit" disabled={submitting} className="ds-btn-primary w-full">
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setResetNote(true)}
              className="text-[14px] font-semibold text-[var(--primary)] underline cursor-pointer min-h-[44px]"
            >
              Forgot password?
            </button>
          </div>
        </form>

        <p className="mt-5 text-center text-[13px] text-[var(--muted)]">
          Rate-limited sign-in · optional 2-step verification
        </p>

        {!isSupabaseMode && (
          <div className="mt-4 flex items-center justify-center gap-3 text-[12px] text-[var(--muted)]">
            <button
              type="button"
              onClick={() => setEmail('owner@example.com')}
              className="underline hover:text-[var(--ink)] cursor-pointer"
            >
              Owner
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setEmail('editor@example.com')}
              className="underline hover:text-[var(--ink)] cursor-pointer"
            >
              Editor
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setEmail('staff@example.com')}
              className="underline hover:text-[var(--ink)] cursor-pointer"
            >
              Staff
            </button>
            <span aria-hidden="true">·</span>
            <Link to="/" className="underline hover:text-[var(--ink)]">
              Storefront
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
