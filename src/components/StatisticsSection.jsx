import React, { useMemo, useState } from 'react';
import {
  CATEGORY_COLORS,
  formatMoney,
  getReferenceMonthBounds,
  getReferenceWeekBounds,
} from '../utils/finance';

const INCOME_PALETTE = ['#10B981', '#06B6D4', '#14B8A6', '#34D399'];
const EXPENSE_PALETTE = ['#F97316', '#3B82F6', '#8B5CF6', '#F43F5E', '#EC4899', '#F59E0B'];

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

export default function StatisticsSection({ transactions = [] }) {
  const [periodMode, setPeriodMode] = useState('week'); // 'week' | 'month'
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

  const statsData = useMemo(() => {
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

      if (tx.type === 'add') {
        incomeCents += cents;
      } else {
        expenseCents += cents;
      }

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
            : CATEGORY_COLORS[item.name] || EXPENSE_PALETTE[expIdx++ % EXPENSE_PALETTE.length];
        return {
          ...item,
          amount: item.cents / 100,
          color,
          percentage: combinedCents > 0 ? (item.cents / combinedCents) * 100 : 0,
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

  const focusedSlice = statsData.slices.find((s) => s.key === activeSliceKey);
  const netSign = statsData.net > 0 ? '+' : statsData.net < 0 ? '-' : '';

  let cumulativeAngle = 0;

  return (
    <section className="pt-4 border-t border-black/10 dark:border-white/10 flex flex-col gap-4">
      {/* Header + Week / Month Toggle */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Statistics
        </span>

        <div className="liquid-glass-pill p-1 flex items-center text-[11px] font-bold">
          <button
            type="button"
            onClick={() => {
              setPeriodMode('week');
              setPeriodOffset(0);
              setActiveSliceKey(null);
            }}
            className={`px-3 py-1 rounded-full transition-colors ${
              periodMode === 'week'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B]'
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
            className={`px-3 py-1 rounded-full transition-colors ${
              periodMode === 'month'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {/* Date Range Pill */}
      <div className="liquid-glass-pill flex items-center justify-between px-3 py-2">
        <button
          type="button"
          onClick={() => {
            setPeriodOffset((o) => o - 1);
            setActiveSliceKey(null);
          }}
          className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)]"
        >
          ‹
        </button>
        <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
          {bounds.rangeLabel}
        </span>
        <button
          type="button"
          onClick={() => {
            setPeriodOffset((o) => o + 1);
            setActiveSliceKey(null);
          }}
          className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)]"
        >
          ›
        </button>
      </div>

      {/* Donut Chart Container */}
      <div className="liquid-glass-card p-6 flex flex-col items-center gap-5">
        <div className="relative w-[224px] h-[224px] flex items-center justify-center">
          <svg viewBox="0 0 220 220" className="w-full h-full overflow-visible">
            {statsData.slices.length === 0 ? (
              <circle
                cx="110"
                cy="110"
                r="79"
                fill="none"
                stroke="currentColor"
                className="text-black/10 dark:text-white/10"
                strokeWidth="34"
              />
            ) : (
              statsData.slices.map((slice) => {
                const sweepDeg = (slice.cents / statsData.combinedCents) * 360;
                const d = describeDonutArc(
                  110,
                  110,
                  96,
                  62,
                  cumulativeAngle,
                  cumulativeAngle + sweepDeg
                );
                cumulativeAngle += sweepDeg;

                const isSelected = activeSliceKey === slice.key;
                const isDimmed = activeSliceKey && !isSelected;

                return (
                  <path
                    key={slice.key}
                    d={d}
                    fill={slice.color}
                    fillRule="evenodd"
                    opacity={isDimmed ? 0.35 : 1}
                    style={{
                      transformOrigin: '110px 110px',
                      transform: isSelected ? 'scale(1.04)' : 'scale(1)',
                      transition: 'transform 0.18s ease, opacity 0.18s ease',
                      cursor: 'pointer',
                    }}
                    onClick={() =>
                      setActiveSliceKey((prev) =>
                        prev === slice.key ? null : slice.key
                      )
                    }
                  />
                );
              })
            )}
          </svg>

          {/* Clean Center Overlay (Date removed; only Total / Selected Category) */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            {focusedSlice ? (
              <>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate max-w-full">
                  {focusedSlice.name}
                </span>
                <span className="text-lg font-extrabold tabular-nums text-[var(--text-primary)] mt-0.5 leading-tight">
                  {focusedSlice.type === 'add' ? '+' : '-'}
                  {formatMoney(focusedSlice.amount)}
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5">
                  {focusedSlice.percentage.toFixed(1)}%
                </span>
              </>
            ) : (
              <>
                <span className="text-xl font-extrabold tabular-nums text-[var(--text-primary)] leading-tight">
                  {formatMoney(statsData.combinedVolume)}
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)] mt-1">
                  {statsData.slices.length === 0
                    ? 'No activity'
                    : `Net ${netSign}${formatMoney(Math.abs(statsData.net))}`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Show Details Pill Toggle */}
        <button
          type="button"
          onClick={() => setDetailsExpanded((v) => !v)}
          className="press-scale liquid-glass-pill px-5 py-2 text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5"
        >
          <span>{detailsExpanded ? 'Hide Details' : 'Show Details'}</span>
          <span
            className="text-[10px] transition-transform"
            style={{ transform: detailsExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
          >
            ▼
          </span>
        </button>

        {/* Collapsible Breakdown Details */}
        {detailsExpanded && (
          <div className="w-full pt-4 border-t border-black/10 dark:border-white/10 flex flex-col gap-3.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="liquid-glass-pill px-3 py-2.5 text-center">
                <div className="text-[10px] font-bold text-[var(--text-muted)]">
                  Income
                </div>
                <div className="text-xs font-extrabold tabular-nums text-[#10B981] mt-0.5 truncate">
                  +{formatMoney(statsData.totalIncome)}
                </div>
              </div>

              <div className="liquid-glass-pill px-3 py-2.5 text-center">
                <div className="text-[10px] font-bold text-[var(--text-muted)]">
                  Expenses
                </div>
                <div className="text-xs font-extrabold tabular-nums text-[#F43F5E] mt-0.5 truncate">
                  -{formatMoney(statsData.totalExpense)}
                </div>
              </div>

              <div className="liquid-glass-pill px-3 py-2.5 text-center">
                <div className="text-[10px] font-bold text-[var(--text-muted)]">
                  Net
                </div>
                <div
                  className={`text-xs font-extrabold tabular-nums mt-0.5 truncate ${
                    statsData.net > 0
                      ? 'text-[#10B981]'
                      : statsData.net < 0
                      ? 'text-[#F43F5E]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {netSign}
                  {formatMoney(Math.abs(statsData.net))}
                </div>
              </div>
            </div>

            {statsData.slices.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-muted)] py-2">
                No transactions recorded for {bounds.rangeLabel}.
              </p>
            ) : (
              <div className="space-y-2">
                {statsData.slices.map((slice) => {
                  const isIncome = slice.type === 'add';
                  const isSelected = activeSliceKey === slice.key;
                  return (
                    <button
                      key={slice.key}
                      type="button"
                      onClick={() =>
                        setActiveSliceKey((prev) =>
                          prev === slice.key ? null : slice.key
                        )
                      }
                      className={`press-scale liquid-glass-pill w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left ${
                        isSelected ? 'ring-1 ring-white/40' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {slice.name}
                          </div>
                          <div className="text-[10px] font-semibold text-[var(--text-muted)]">
                            {slice.percentage.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      <div
                        className={`text-xs font-extrabold tabular-nums shrink-0 ${
                          isIncome ? 'text-[#10B981]' : 'text-[#F43F5E]'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMoney(slice.amount)}
                      </div>
                    </button>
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