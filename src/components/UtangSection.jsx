import React, { useMemo } from 'react';
import { formatMoney, getCategoryEmoji } from '../utils/finance';

export default function UtangSection({ utangs = [], onSelectUtang }) {
  const sortedUtangs = useMemo(
    () =>
      [...utangs].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [utangs]
  );

  const totalUtang = useMemo(
    () =>
      sortedUtangs.reduce((sum, u) => sum + (Number(u.amount) || 0), 0),
    [sortedUtangs]
  );

  return (
    <section className="pt-4 border-t border-black/10 dark:border-white/10 flex flex-col gap-3">
      {/* Header + Total Pill */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Utangs
        </span>
        <span className="liquid-glass-pill px-3.5 py-1 text-xs font-extrabold tabular-nums text-amber-400">
          Total: {formatMoney(totalUtang)}
        </span>
      </div>

      {/* Utang Rows (Matching Recent Transactions Pill Layout) */}
      {sortedUtangs.length === 0 ? (
        <div className="liquid-glass-card py-6 px-4 text-center text-xs text-[var(--text-muted)]">
          No pending utangs. Toggle &ldquo;Utang&rdquo; when deducting to log one.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedUtangs.map((u) => {
            const d = new Date(u.date);
            const shortDate = d.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            });
            const emoji = getCategoryEmoji(u.reason, 'deduct');

            return (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectUtang?.(u)}
                className="press-scale liquid-glass-pill w-full px-4 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/10 dark:bg-white/5 border border-white/10 flex items-center justify-center text-base shrink-0">
                    {emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {u.name}
                    </div>
                    <div className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                      {shortDate}
                      {u.note ? ` • ${u.note}` : ''}
                    </div>
                  </div>
                </div>

                <div className="text-sm font-extrabold tabular-nums text-amber-400 shrink-0">
                  {formatMoney(u.amount)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}