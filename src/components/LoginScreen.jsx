import React, { useEffect, useState } from 'react';
import { verifyTotpCode } from '../utils/totp';

export default function LoginScreen({
  allowedEmail = 'liam.hadap.11.2006@gmail.com',
  secret = 'LIAM26TRACKER777',
  onUnlock,
  onSuccess,
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(
    30 - (Math.floor(Date.now() / 1000) % 30)
  );

  // Live 30-second countdown ring/bar
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft(30 - (Math.floor(Date.now() / 1000) % 30));
    }, 500);
    return () => clearInterval(timer);
  }, []);

  const handleVerify = async (inputCode) => {
    const cleaned = String(inputCode || '').replace(/\D/g, '');
    if (cleaned.length !== 6) return;

    const valid = await verifyTotpCode(cleaned, secret, 2);
    if (valid) {
      setError('');
      if (typeof onUnlock === 'function') onUnlock();
      if (typeof onSuccess === 'function') onSuccess();
    } else {
      setError('Invalid 6-digit Google Authenticator code.');
      setCode('');
    }
  };

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    setError('');
    if (digits.length === 6) {
      handleVerify(digits);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#09090B] text-[#FAFAFA] px-5">
      <div className="w-full max-w-sm liquid-glass-card p-7 text-center shadow-2xl">
        <div className="w-12 h-12 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] font-extrabold text-xl flex items-center justify-center mx-auto mb-4">
          ₱
        </div>

        <h1 className="text-xl font-extrabold tracking-tight">
          Liam&apos;s Money Tracker
        </h1>
        <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
          Enter the 6-digit Google Authenticator code for{' '}
          <span className="text-zinc-200 font-semibold">{allowedEmail}</span>
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleVerify(code);
          }}
          className="mt-6 space-y-4"
        >
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={handleChange}
            placeholder="000000"
            className="w-full py-3.5 px-4 rounded-full text-center text-2xl font-extrabold tracking-[0.35em] tabular-nums bg-zinc-900/90 border border-zinc-700 text-white placeholder-zinc-600 focus:outline-none focus:border-[#10B981]"
          />

          <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-400">
            <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
            <span>Code refreshes in {secondsLeft}s</span>
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={code.length !== 6}
            className="press-scale w-full py-3.5 rounded-full font-bold text-sm text-white bg-[#10B981] hover:bg-emerald-600 disabled:opacity-40 transition-all shadow-lg shadow-emerald-500/20"
          >
            Verify &amp; Unlock
          </button>
        </form>
      </div>
    </div>
  );
}
