import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StorefrontLayout } from '../../components/storefront/StorefrontLayout';
import { useStore } from '../../context/StoreContext';

export function AuthPage() {
  const { signInCustomer, signUpCustomer } = useStore();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'signin'
          ? await signInCustomer(identifier, password)
          : await signUpCustomer(fullName, identifier, password);
      if (!res.ok) {
        setError(res.error || 'Authentication failed.');
        return;
      }
      navigate('/account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StorefrontLayout>
      <div className="ds-container py-10 md:py-14">
        <div className="max-w-[440px] mx-auto">
          <h1 className="text-[28px] md:text-[30px] font-bold text-center text-[var(--ink)]">
            {mode === 'signin' ? 'Welcome back' : 'Create account'}
          </h1>

          {/* Mode chips */}
          <div className="mt-4 mb-6 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setInfo(null);
              }}
              className={`ds-chip ${mode === 'signin' ? 'ds-chip-active' : ''}`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setInfo(null);
              }}
              className={`ds-chip ${mode === 'signup' ? 'ds-chip-active' : ''}`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="ds-card space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-fullname" className="ds-label">
                  Full name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="[Full name]"
                  className="ds-input"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-identifier" className="ds-label">
                Mobile number or email
              </label>
              <input
                id="auth-identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="[mobile or email]"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="ds-label">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ds-input"
              />
            </div>

            {error && <p className="text-[13px] text-[#9E2424] font-medium">{error}</p>}
            {info && <p className="text-[13px] text-[var(--primary)] font-medium">{info}</p>}

            <button type="submit" disabled={submitting} className="ds-btn-primary w-full">
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
            </button>

            {mode === 'signin' && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setInfo('If an account exists for that contact, password reset instructions have been sent.')
                  }
                  className="text-[14px] font-semibold text-[var(--primary)] hover:underline cursor-pointer min-h-[44px]"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </form>

          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="ds-btn-outline w-full mt-4"
          >
            Continue as guest
          </button>
        </div>
      </div>
    </StorefrontLayout>
  );
}
