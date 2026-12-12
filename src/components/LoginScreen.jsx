import React, { useState } from 'react';
import { ALLOWED_EMAIL, AUTHENTICATOR_SECRET } from '../firebase';
import { verifyGoogleAuthenticatorCode } from '../utils/totp';

export default function LoginScreen({ onTotpSuccess }) {
  const [error, setError] = useState('');
  const [code, setCode] = useState('');

  const checkAndUnlock = async (candidateCode) => {
    setError('');
    const isValid = await verifyGoogleAuthenticatorCode(
      candidateCode,
      AUTHENTICATOR_SECRET
    );
    if (!isValid) {
      setError(
        `Invalid 6-digit code. Enter the live code from Google Authenticator`
      );
      return;
    }
    onTotpSuccess();
  };

  const handleCodeChange = async (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (error) setError('');
    if (digits.length === 6) {
      await checkAndUnlock(digits);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await checkAndUnlock(code);
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-page)] text-[var(--text-primary)] flex items-center justify-center px-6 py-8">
      <div className="w-full max-w-sm p-7 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl text-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-2xl font-extrabold mx-auto mb-4">
          🔐
        </div>

        <h1 className="text-xl font-extrabold tracking-tight">
          Liam’s Money Tracker
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1.5 mb-6 leading-relaxed">
          Enter the 6-digit Google Authenticator code
        </p>

        {error && (
          <p className="text-xs font-semibold text-rose-500 bg-rose-500/10 px-3.5 py-2.5 rounded-xl mb-4 text-left">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={handleCodeChange}
            placeholder="000000"
            className="w-full py-3.5 px-4 rounded-2xl text-center text-2xl font-extrabold tracking-[0.35em] tabular-nums bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />

          <button
            type="submit"
            disabled={code.length !== 6}
            className="press-scale w-full py-3.5 px-4 rounded-2xl font-bold text-sm bg-[#10B981] hover:bg-emerald-600 text-white disabled:opacity-40 shadow-md"
          >
            Verify & Unlock
          </button>
        </form>
      </div>
    </div>
  );
}