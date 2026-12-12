import React, { useMemo, useState } from 'react';
import {
  CATEGORY_COLORS,
  formatMoney,
  getCategoryEmoji,
  getReferenceWeekBounds,
  getReferenceMonthBounds,
} from '../utils/finance';

const INCOME_PALETTE = ['#10B981', '#06B6D4', '#14B8A6', '#34D399'];
const EXPENSE_PALETTE = [
  '#F97316',
  '#3B82F6',
  '#8B5CF6',
  '#F43F5E',
  '#EC4899',
  '#F59E0B',
];

function describeDonutArc(cx, cy, outerR, innerR, startAngleDeg, endAngleDeg) {
  const sweep = endAngleDeg - startAngleDeg;
  if (sweep >= 359.99) {
    return [
      `M ${cx} ${cy - outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy + outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy - outerR}`,
      `M ${cx} ${cy - innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy + innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy - innerR}`,
      'Z',
    ].join(' ');
  }

  const rad = (deg) => ((deg - 90) * Math.PI) / 180;
  const x1Outer = cx + outerR * Math.cos(rad(startAngleDeg));
  const y1Outer = cy + outerR * Math.sin(rad(startAngleDeg));
  const x2Outer = cx + outerR * Math.cos(rad(endAngleDeg));
  const y2Outer = cy + outerR * Math.sin(rad(endAngleDeg));

  const x2Inner = cx + innerR * Math.cos(rad(endAngleDeg));
  const y2Inner = cy + innerR * Math.sin(rad(endAngleDeg));
  const x1Inner = cx + innerR * Math.cos(rad(startAngleDeg));
  const y1Inner = cy + innerR * Math.sin(rad(startAngleDeg));

  const largeArcFlag = sweep > 180 ? 1 : 0;

  return [
    `M ${x1Outer.toFixed(2)} ${y1Outer.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${x2Outer.toFixed(2)} ${y2Outer.toFixed(2)}`,
    `L ${x2Inner.toFixed(2)} ${y2Inner.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${x1Inner.toFixed(2)} ${y1Inner.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export default function StatisticsSection({ transactions }) {
  const [periodMode, setPeriodMode] = useState('week');
  const [periodOffset, setPeriodOffset] = useState(0);
  const [activeSliceKey, setActiveSliceKey] = useState(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const bounds = useMemo(
    () =>
      periodMode === 'week'
        ? getReferenceWeekBounds(periodOffset)
        : getReferenceMonthBounds(periodOffset),
    [periodMode, periodOffset]
  );

  const stats = useMemo(() => {
    const matching = transactions.filter((tx) => {
      if (tx.type !== 'add' && tx.type !== 'deduct') return false;
      const d = new Date(tx.date);
      return d >= bounds.start && d <= bounds.end;
    });

    let incomeCents = 0;
    let expenseCents = 0;
    const map = new Map();

    matching.forEach((tx) => {
      const cents = Math.round((Number(tx.amount) || 0) * 100);
      if (cents <= 0) return;

      if (tx.type === 'add') incomeCents += cents;
      else expenseCents += cents;

      const name = (tx.category || 'Others').trim();
      const key = `${tx.type}:${name}`;
      if (!map.has(key)) {
        map.set(key, { key, type: tx.type, name, cents: 0 });
      }
      map.get(key).cents += cents;
    });

    const combinedCents = incomeCents + expenseCents;
    let incIdx = 0;
    let expIdx = 0;

    const slices = Array.from(map.values())
      .sort((a, b) => b.cents - a.cents)
      .map((item) => {
        const color =
          item.type === 'add'
            ? INCOME_PALETTE[incIdx++ % INCOME_PALETTE.length]
            : CATEGORY_COLORS[item.name] ||
              EXPENSE_PALETTE[expIdx++ % EXPENSE_PALETTE.length];

        return {
          ...item,
          amount: item.cents / 100,
          color,
          percentage:
            combinedCents > 0 ? (item.cents / combinedCents) * 100 : 0,
        };
      });

    return {
      totalIncome: incomeCents / 100,
      totalExpense: expenseCents / 100,
      net: (incomeCents - expenseCents) / 100,
      combinedVolume: combinedCents / 100,
      combinedCents,
      slices,
    };
  }, [transactions, bounds]);

  const focusedSlice = stats.slices.find((s) => s.key === activeSliceKey);
  const netSign = stats.net > 0 ? '+' : stats.net < 0 ? '-' : '';

  let runningAngle = 0;

  return (
    <section className="pt-2 border-t border-[var(--border-subtle)]/70 flex flex-col gap-5">
      {/* Section Header + Week / Month Liquid Glass Pill Toggle */}
      <div className="flex items-center justify-between gap-2 pt-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Statistics
        </span>

        <div className="liquid-glass-pill flex items-center p-1 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => {
              setPeriodMode('week');
              setPeriodOffset(0);
              setActiveSliceKey(null);
            }}
            className={`px-3.5 py-1 rounded-full transition-colors ${
              periodMode === 'week'
                ? 'bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => {
              setPeriodMode('month');
              setPeriodOffset(0);
              setActiveSliceKey(null);
            }}
            className={`px-3.5 py-1 rounded-full transition-colors ${
              periodMode === 'month'
                ? 'bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {/* Liquid Glass Date Range Switcher Pill */}
      <div className="liquid-glass-pill flex items-center justify-between px-2.5 py-2">
        <button
          type="button"
          onClick={() => {
            setPeriodOffset((prev) => prev - 1);
            setActiveSliceKey(null);
          }}
          className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-white/50 dark:hover:bg-white/10"
        >
          ‹
        </button>

        <div className="text-sm font-bold tracking-tight">
          {bounds.rangeLabel}
        </div>

        <button
          type="button"
          onClick={() => {
            setPeriodOffset((prev) => prev + 1);
            setActiveSliceKey(null);
          }}
          className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-white/50 dark:hover:bg-white/10"
        >
          ›
        </button>
      </div>

      {/* Donut Chart First + Show Details Button */}
      <div className="liquid-glass p-6 rounded-[32px] flex flex-col items-center gap-5">
        <div className="relative w-[224px] h-[224px] flex items-center justify-center">
          <svg
            viewBox="0 0 220 220"
            className="w-full h-full overflow-visible"
          >
            {stats.slices.length === 0 || stats.combinedCents <= 0 ? (
              <circle
                cx="110"
                cy="110"
                r="79"
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="34"
              />
            ) : (
              stats.slices.map((s) => {
                const sweepDeg = (s.cents / stats.combinedCents) * 360;
                const d = describeDonutArc(
                  110,
                  110,
                  96,
                  62,
                  runningAngle,
                  runningAngle + sweepDeg
                );
                runningAngle += sweepDeg;

                const isSelected = activeSliceKey === s.key;
                const isDimmed = activeSliceKey && !isSelected;

                return (
                  <path
                    key={s.key}
                    d={d}
                    fill={s.color}
                    fillRule="evenodd"
                    stroke="var(--bg-card)"
                    strokeWidth={stats.slices.length > 1 ? 2.5 : 0}
                    opacity={isDimmed ? 0.35 : 1}
                    style={{
                      transform: isSelected ? 'scale(1.04)' : 'scale(1)',
                      transformOrigin: '110px 110px',
                      transition: 'transform 0.18s ease, opacity 0.18s ease',
                      cursor: 'pointer',
                    }}
                    onClick={() =>
                      setActiveSliceKey(isSelected ? null : s.key)
                    }
                  />
                );
              })
            )}
          </svg>

          {/* Center Overlay: Date Range & Total */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] leading-tight line-clamp-2">
              {focusedSlice
                ? `${getCategoryEmoji(focusedSlice.name, focusedSlice.type)} ${focusedSlice.name}`
                : bounds.rangeLabel}
            </span>
            <span className="text-lg font-extrabold tabular-nums mt-1 leading-tight">
              {focusedSlice
                ? `${focusedSlice.type === 'add' ? '+' : '-'}${formatMoney(
                    focusedSlice.amount
                  )}`
                : formatMoney(stats.combinedVolume)}
            </span>
            <span className="text-[10px] font-semibold text-[var(--text-muted)] mt-0.5">
              {focusedSlice
                ? `${focusedSlice.percentage.toFixed(1)}% of total`
                : stats.combinedCents > 0
                ? `Net ${netSign}${formatMoney(stats.net)}`
                : 'No activity'}
            </span>
          </div>
        </div>

        {/* Show Details Pill Button */}
        <button
          type="button"
          onClick={() => setDetailsExpanded((prev) => !prev)}
          className="press-scale liquid-glass-pill px-5 py-2 text-xs font-semibold flex items-center gap-1.5"
        >
          <span>{detailsExpanded ? 'Hide Details' : 'Show Details'}</span>
          <svg
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              detailsExpanded ? 'rotate-180' : ''
            }`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        {/* Collapsible Details Panel */}
        {detailsExpanded && (
          <div className="w-full pt-4 border-t border-[var(--border-subtle)]/80 flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="liquid-glass px-3 py-2.5 rounded-2xl">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                  <span>Income</span>
                </div>
                <div className="text-xs font-extrabold tabular-nums text-[#10B981] mt-1 truncate">
                  +{formatMoney(stats.totalIncome)}
                </div>
              </div>

              <div className="liquid-glass px-3 py-2.5 rounded-2xl">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]" />
                  <span>Expenses</span>
                </div>
                <div className="text-xs font-extrabold tabular-nums text-[#F43F5E] mt-1 truncate">
                  -{formatMoney(stats.totalExpense)}
                </div>
              </div>

              <div className="liquid-glass px-3 py-2.5 rounded-2xl">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  <span>Net</span>
                </div>
                <div
                  className={`text-xs font-extrabold tabular-nums mt-1 truncate ${
                    stats.net > 0
                      ? 'text-[#10B981]'
                      : stats.net < 0
                      ? 'text-[#F43F5E]'
                      : ''
                  }`}
                >
                  {netSign}
                  {formatMoney(stats.net)}
                </div>
              </div>
            </div>

            {stats.slices.length === 0 ? (
              <div className="text-center py-2 text-xs text-[var(--text-muted)]">
                No transactions recorded for {bounds.rangeLabel}.
              </div>
            ) : (
              <div className="w-full space-y-2.5">
                {stats.slices.map((s) => {
                  const isSelected = activeSliceKey === s.key;
                  const isIncome = s.type === 'add';
                  const emoji = getCategoryEmoji(s.name, s.type);
                  return (
                    <div
                      key={s.key}
                      onClick={() =>
                        setActiveSliceKey(isSelected ? null : s.key)
                      }
                      className={`press-scale flex items-center justify-between gap-3 px-4 py-3 rounded-full cursor-pointer transition-colors ${
                        isSelected
                          ? 'liquid-glass-strong ring-1 ring-slate-400/60'
                          : 'liquid-glass'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold truncate">
                              {emoji} {s.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isIncome
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {isIncome ? 'Income' : 'Expense'}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[var(--text-muted)]">
                            {s.percentage.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      <div
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          isIncome ? 'text-[#10B981]' : 'text-[#F43F5E]'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMoney(s.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
