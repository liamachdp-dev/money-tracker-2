import React, { useMemo } from 'react';
import { formatMoney, getCategoryEmoji } from '../utils/finance';

export default function UtangSection({ utangs, onSelectUtang }) {
  const sortedUtangs = useMemo(
    () =>
      [...utangs].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [utangs]
  );

  const totalPHP = useMemo(
    () => sortedUtangs.reduce((sum, u) => sum + (Number(u.amount) || 0), 0),
    [sortedUtangs]
  );

  return (
    <section className="pt-2 border-t border-[var(--border-subtle)]/70 flex flex-col gap-3.5">
      <div className="flex items-center justify-between pt-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Utangs
        </span>
        <span className="liquid-glass-pill px-3 py-1 text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400">
          Total: {formatMoney(totalPHP)}
        </span>
      </div>

      {sortedUtangs.length === 0 ? (
        <div className="liquid-glass py-5 px-4 rounded-3xl text-center text-xs text-[var(--text-muted)]">
          No pending utangs. Select "Utang" when deducting to log one.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedUtangs.map((u) => {
            const d = new Date(u.date);
            const shortDate = d.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            });
            const emoji = getCategoryEmoji(u.reason);
            const reasonAndNote = u.note
              ? `${emoji} ${u.reason} • ${u.note}`
              : `${emoji} ${u.reason}`;

            return (
              <div
                key={u.id}
                onClick={() => onSelectUtang(u)}
                className="press-scale liquid-glass grid grid-cols-[1fr_0.75fr_1.5fr_0.95fr] items-center gap-2 px-4 py-3 rounded-full cursor-pointer"
              >
                <span className="text-xs font-bold truncate">{u.name}</span>
                <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                  {shortDate}
                </span>
                <span
                  title={reasonAndNote}
                  className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/50 dark:bg-white/10 truncate"
                >
                  {reasonAndNote}
                </span>
                <span className="text-xs font-extrabold tabular-nums text-amber-600 dark:text-amber-400 text-right truncate">
                  {formatMoney(u.amount)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
