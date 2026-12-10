'use client';

import React, { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [signUpSaving, setSignUpSaving] = useState(false);
  const [signUpSuccess, setSignUpSuccess] = useState('');
  const [signUpForm, setSignUpForm] = useState({
    fullName: '',
    email: '',
    branchName: '',
    phone: '',
    message: '',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('wms_remember_me');
      if (saved) {
        const parsed = JSON.parse(decodeURIComponent(atob(saved)));
        if (parsed?.username) setUsername(parsed.username);
        if (parsed?.password) setPassword(parsed.password);
        setRememberMe(true);
      }
    } catch {
      localStorage.removeItem('wms_remember_me');
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const res = await signIn('credentials', {
      username: username.trim(),
      password,
      redirect: false,
    });

    if (res?.error) {
      setError('Invalid username or password. Please check your credentials and try again.');
      setLoading(false);
    } else {
      if (rememberMe) {
        try {
          const encoded = btoa(
            encodeURIComponent(JSON.stringify({ username: username.trim(), password }))
          );
          localStorage.setItem('wms_remember_me', encoded);
        } catch {
          // Ignore storage quota or encoding errors
        }
      } else {
        localStorage.removeItem('wms_remember_me');
      }
      router.push('/dashboard');
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignUpSaving(true);
    setError('');
    setSignUpSuccess('');
    try {
      const res = await fetch('/api/admin-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signUpForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to send sign-up request.');
        setSignUpSaving(false);
        return;
      }
      setSignUpSuccess(json.message || 'Your sign-up request has been sent to the Super Administrator.');
      setSignUpForm({ fullName: '', email: '', branchName: '', phone: '', message: '' });
    } catch {
      setError('Network error while sending sign-up request.');
    } finally {
      setSignUpSaving(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background:
          'radial-gradient(circle at 15% 15%, rgba(141, 21, 58, 0.06) 0%, transparent 45%), radial-gradient(circle at 85% 85%, rgba(0, 83, 78, 0.05) 0%, transparent 45%), linear-gradient(180deg, #F8F9FA 0%, #ECEEEF 100%)',
        padding: '2rem 1rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: '440px' }}>
        {/* Top Institutional Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <img
            src="/moe-emblem.png"
            alt="Ministry of Education Sri Lanka"
            style={{
              height: '78px',
              width: 'auto',
              margin: '0 auto 0.65rem auto',
              display: 'block',
            }}
          />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0',
              lineHeight: 1.15,
              marginBottom: '0.85rem',
              color: '#111111',
              fontFamily: "Georgia, 'Times New Roman', Times, serif",
            }}
          >
            <span style={{ fontSize: '0.95rem', fontWeight: 700, letterSpacing: '0.01em', lineHeight: 1.15 }}>
              අධ්‍යාපන අමාත්‍යාංශය
            </span>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, letterSpacing: '0.01em', lineHeight: 1.15 }}>
              கல்வி அமைச்சு
            </span>
            <span
              style={{
                fontSize: '1.12rem',
                fontWeight: 700,
                letterSpacing: '0.01em',
                color: '#111111',
                lineHeight: 1.15,
              }}
            >
              Ministry of Education
            </span>
          </div>
          <h1
            style={{
              fontSize: '1.65rem',
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: 'var(--text-primary)',
              lineHeight: 1.2,
              margin: 0,
            }}
          >
            Workshop Management System
          </h1>
          <p
            style={{
              color: 'var(--text-secondary)',
              marginTop: '0.45rem',
              fontSize: '0.88rem',
              lineHeight: 1.4,
            }}
          >
            National Education Planning &bull; Provincial &amp; Zonal Hierarchy
          </p>
        </div>

        {/* Centered Sign In Card */}
        <div
          className="card"
          style={{
            padding: '2.25rem 2rem',
            borderTop: '4px solid var(--primary)',
            borderRadius: '14px',
            boxShadow:
              '0 20px 40px -15px rgba(26, 26, 26, 0.08), 0 4px 14px rgba(141, 21, 58, 0.05)',
          }}
        >
          <div style={{ marginBottom: '1.5rem' }}>
            <h2
              style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '0.25rem',
              }}
            >
              {isSignUp ? 'Sign Up Request' : 'Sign In'}
            </h2>
            <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', margin: 0 }}>
              {isSignUp
                ? 'Send an account request message to the Super Administrator'
                : 'Enter your organizational credentials to continue'}
            </p>
          </div>

          {signUpSuccess && (
            <div
              role="status"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                background: '#ecfdf5',
                border: '1px solid #10b981',
                color: '#065f46',
                fontSize: '0.84rem',
                lineHeight: 1.4,
                marginBottom: '1.25rem',
                fontWeight: 600,
              }}
            >
              ✅ {signUpSuccess}
            </div>
          )}

          {error && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.6rem',
                padding: '0.75rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--error-bg)',
                border: '1px solid rgba(198, 40, 40, 0.25)',
                color: 'var(--error)',
                fontSize: '0.84rem',
                lineHeight: 1.4,
                marginBottom: '1.25rem',
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0, marginTop: '2px' }}
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {isSignUp ? (
            <form onSubmit={handleSignUp} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label htmlFor="su-fullname" className="form-label" style={{ marginBottom: '0.3rem' }}>
                  Full Name *
                </label>
                <input
                  id="su-fullname"
                  type="text"
                  className="form-input"
                  value={signUpForm.fullName}
                  onChange={(e) => setSignUpForm({ ...signUpForm, fullName: e.target.value })}
                  placeholder="e.g. Kandy Zone ICT Officer"
                  required
                />
              </div>
              <div>
                <label htmlFor="su-email" className="form-label" style={{ marginBottom: '0.3rem' }}>
                  Email *
                </label>
                <input
                  id="su-email"
                  type="email"
                  className="form-input"
                  value={signUpForm.email}
                  onChange={(e) => setSignUpForm({ ...signUpForm, email: e.target.value })}
                  placeholder="e.g. officer@moe.gov.lk"
                  required
                />
              </div>
              <div>
                <label htmlFor="su-branch" className="form-label" style={{ marginBottom: '0.3rem' }}>
                  Branch / Zone / Province *
                </label>
                <input
                  id="su-branch"
                  type="text"
                  className="form-input"
                  value={signUpForm.branchName}
                  onChange={(e) => setSignUpForm({ ...signUpForm, branchName: e.target.value })}
                  placeholder="e.g. Kandy Zonal Education Office"
                  required
                />
              </div>
              <div>
                <label htmlFor="su-phone" className="form-label" style={{ marginBottom: '0.3rem' }}>
                  Phone
                </label>
                <input
                  id="su-phone"
                  type="text"
                  className="form-input"
                  value={signUpForm.phone}
                  onChange={(e) => setSignUpForm({ ...signUpForm, phone: e.target.value })}
                  placeholder="07x-xxxxxxx"
                />
              </div>
              <div>
                <label htmlFor="su-message" className="form-label" style={{ marginBottom: '0.3rem' }}>
                  Message
                </label>
                <textarea
                  id="su-message"
                  className="form-input"
                  rows={2}
                  value={signUpForm.message}
                  onChange={(e) => setSignUpForm({ ...signUpForm, message: e.target.value })}
                  placeholder="Optional message to Super Administrator..."
                  style={{ resize: 'vertical' }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={signUpSaving}
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  padding: '0.8rem 1rem',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  borderRadius: 'var(--radius-md)',
                }}
              >
                {signUpSaving ? 'Sending...' : 'Send Sign Up Request'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(false);
                  setError('');
                  setSignUpSuccess('');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '0.25rem',
                }}
              >
                ← Back to Login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin}>
            <div className="form-group" style={{ marginBottom: '1.1rem' }}>
              <label htmlFor="username" className="form-label" style={{ marginBottom: '0.4rem' }}>
                Username
              </label>
              <input
                id="username"
                type="text"
                className="form-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="password" className="form-label" style={{ marginBottom: '0.4rem' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  style={{ paddingRight: '2.75rem' }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '0.65rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    padding: '0.25rem',
                    cursor: 'pointer',
                    color: 'var(--text-tertiary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {showPassword ? (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                marginBottom: '1.35rem',
              }}
            >
              <label
                htmlFor="rememberMe"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.85rem',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  id="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRememberMe(checked);
                    if (!checked) {
                      localStorage.removeItem('wms_remember_me');
                    }
                  }}
                  style={{
                    width: '16px',
                    height: '16px',
                    accentColor: 'var(--primary)',
                    cursor: 'pointer',
                    margin: 0,
                  }}
                />
                <span>Remember me</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '0.8rem 1rem',
                fontSize: '0.95rem',
                fontWeight: 600,
                borderRadius: 'var(--radius-md)',
              }}
            >
              {loading ? <div className="spinner" /> : 'Login'}
            </button>

            <div style={{ textAlign: 'center', marginTop: '1rem' }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-tertiary)' }}>
                Don&apos;t have an account?{' '}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(true);
                  setError('');
                  setSignUpSuccess('');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'underline',
                }}
              >
                Sign Up
              </button>
            </div>
          </form>
          )}
        </div>

        {/* Footer */}
        <p
          style={{
            textAlign: 'center',
            marginTop: '1.5rem',
            fontSize: '0.76rem',
            color: 'var(--text-tertiary)',
          }}
        >
          Ministry of Education, Sri Lanka &bull; Authorized Personnel Only
        </p>
      </div>
    </div>
  );
}
