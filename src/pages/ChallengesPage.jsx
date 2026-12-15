import React from 'react';

export default function ChallengesPage() {
  return (
    <section className="flex-1 min-h-[60dvh] flex items-center justify-center px-4 animate-slide-up">
      <div className="liquid-glass-card w-full max-w-sm p-6 text-center space-y-2.5">
        <div className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
          Page Idea (TBD)
        </div>
        <p className="text-xs font-medium text-[var(--text-muted)] leading-relaxed">
          Week by week year goals for X amount of money
        </p>
      </div>
    </section>
  );
}