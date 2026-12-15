import React, { useMemo, useState } from 'react';
import { formatMoney } from '../utils/finance';
import { getManilaSundayWeekBounds, getManilaYMD } from '../utils/statsHelpers';

export default function BalanceTrendChart({
  transactions = [],
  currentNetWorth = 0,
}) {
  const [trendMode, setTrendMode] = useState('week'); // 'week' (Sun–Sat PHT) | 'month'
  const [trendOffset, setTrendOffset] = useState(0);
  const [selectedPointIdx, setSelectedPointIdx] = useState(null);

  const trendData = useMemo(() => {
    const manilaToday = getManilaYMD(new Date());
    const todayEndMs = Date.UTC(
      manilaToday.year,
      manilaToday.month - 1,
      manilaToday.day,
      15,
      59,
      59,
      999
    );

    const parsedTxs = transactions
      .filter((tx) => tx.type === 'add' || tx.type === 'deduct')
      .map((tx) => ({
        time: new Date(tx.date).getTime(),
        deltaCents:
          (tx.type === 'add' ? 1 : -1) *
          Math.round((Number(tx.amount) || 0) * 100),
      }));

    const currentNetCents = Math.round((Number(currentNetWorth) || 0) * 100);
    const points = [];
    let rangeLabel = '';

    if (trendMode === 'week') {
      // Sunday -> Saturday in Philippine Time (Asia/Manila, UTC+8)
      const tBounds = getManilaSundayWeekBounds(trendOffset);
      rangeLabel = tBounds.rangeLabel;

      for (let i = 0; i < 7; i++) {
        const dayUtc = new Date(
          Date.UTC(
            tBounds.sundayUtc.getUTCFullYear(),
            tBounds.sundayUtc.getUTCMonth(),
            tBounds.sundayUtc.getUTCDate() + i,
            12,
            0,
            0
          )
        );

        const dayStartMs = Date.UTC(
          dayUtc.getUTCFullYear(),
          dayUtc.getUTCMonth(),
          dayUtc.getUTCDate(),
          -8,
          0,
          0,
          0
        );
        const dayEndMs = Date.UTC(
          dayUtc.getUTCFullYear(),
          dayUtc.getUTCMonth(),
          dayUtc.getUTCDate(),
          15,
          59,
          59,
          999
        );

        const isFuture = dayStartMs > todayEndMs;

        let deltaAfterCents = 0;
        let periodNetChangeCents = 0;
        for (let j = 0; j < parsedTxs.length; j++) {
          const t = parsedTxs[j];
          if (t.time > dayEndMs) {
            deltaAfterCents += t.deltaCents;
          } else if (t.time >= dayStartMs && t.time <= dayEndMs) {
            periodNetChangeCents += t.deltaCents;
          }
        }

        points.push({
          index: i,
          shortLabel: dayUtc.toLocaleDateString('en-US', {
            timeZone: 'UTC',
            weekday: 'short',
          }),
          fullLabel: dayUtc.toLocaleDateString('en-US', {
            timeZone: 'UTC',
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }),
          balance: (currentNetCents - deltaAfterCents) / 100,
          dayChange: periodNetChangeCents / 100,
          isFuture,
        });
      }
    } else {
      const targetYear = manilaToday.year + trendOffset;
      rangeLabel = `${targetYear} Monthly Overview (PHT)`;

      for (let m = 0; m < 12; m++) {
        const monthMidUtc = new Date(Date.UTC(targetYear, m, 15, 12, 0, 0));
        const monthStartMs = Date.UTC(targetYear, m, 1, -8, 0, 0, 0);
        const monthEndMs = Date.UTC(targetYear, m + 1, 0, 15, 59, 59, 999);

        const isFuture = monthStartMs > todayEndMs;

        let deltaAfterCents = 0;
        let monthNetChangeCents = 0;
        for (let j = 0; j < parsedTxs.length; j++) {
          const t = parsedTxs[j];
          if (t.time > monthEndMs) {
            deltaAfterCents += t.deltaCents;
          } else if (t.time >= monthStartMs && t.time <= monthEndMs) {
            monthNetChangeCents += t.deltaCents;
          }
        }

        points.push({
          index: m,
          shortLabel: monthMidUtc.toLocaleDateString('en-US', {
            timeZone: 'UTC',
            month: 'short',
          }),
          fullLabel: monthMidUtc.toLocaleDateString('en-US', {
            timeZone: 'UTC',
            month: 'long',
            year: 'numeric',
          }),
          balance: (currentNetCents - deltaAfterCents) / 100,
          dayChange: monthNetChangeCents / 100,
          isFuture,
        });
      }
    }

    const totalSlots = points.length;
    const activePoints = points.filter((p) => !p.isFuture);
    const values = (activePoints.length > 0 ? activePoints : points).map(
      (p) => p.balance
    );
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = rawMax - rawMin;
    const pad = span === 0 ? Math.max(Math.abs(rawMax) * 0.15, 50) : span * 0.18;
    const minVal = rawMin - pad;
    const maxVal = rawMax + pad;

    const svgW = 340;
    const svgH = 156;
    const padL = 46;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const mappedPoints = points.map((pt, idx) => {
      const x =
        totalSlots > 1
          ? padL + (idx / (totalSlots - 1)) * plotW
          : padL + plotW / 2;
      const ratio =
        maxVal === minVal ? 0.5 : (pt.balance - minVal) / (maxVal - minVal);
      const y = padT + plotH - ratio * plotH;
      return { ...pt, x, y };
    });

    const plotted = mappedPoints.filter((p) => !p.isFuture);
    const linePath = plotted
      .map(
        (p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      )
      .join(' ');
    const areaPath =
      plotted.length > 0
        ? `${linePath} L ${plotted[plotted.length - 1].x.toFixed(1)} ${(
            padT + plotH
          ).toFixed(1)} L ${plotted[0].x.toFixed(1)} ${(padT + plotH).toFixed(
            1
          )} Z`
        : '';

    return {
      rangeLabel,
      points: mappedPoints,
      plotted,
      linePath,
      areaPath,
      minVal,
      maxVal,
      midVal: (minVal + maxVal) / 2,
      svgW,
      svgH,
      padL,
      padR,
      padT,
      padB,
      plotH,
    };
  }, [transactions, currentNetWorth, trendMode, trendOffset]);

  const activeTrendPoint =
    selectedPointIdx !== null && trendData.points[selectedPointIdx]
      ? trendData.points[selectedPointIdx]
      : trendData.plotted[trendData.plotted.length - 1] || trendData.points[0];

  return (
    <div className="liquid-glass-card p-4 sm:p-5 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Balance Trend
          </span>
          <div className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5">
            {trendData.rangeLabel}
          </div>
        </div>

        <div className="liquid-glass-pill p-1 flex items-center text-[11px] font-bold">
          <button
            type="button"
            onClick={() => {
              setTrendMode('week');
              setTrendOffset(0);
              setSelectedPointIdx(null);
            }}
            className={`px-3 py-1 rounded-full transition-colors ${
              trendMode === 'week'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => {
              setTrendMode('month');
              setTrendOffset(0);
              setSelectedPointIdx(null);
            }}
            className={`px-3 py-1 rounded-full transition-colors ${
              trendMode === 'month'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {/* Period Switcher + Selected Day/Month Readout */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">
            {activeTrendPoint ? activeTrendPoint.fullLabel : trendData.rangeLabel}
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
              {formatMoney(activeTrendPoint ? activeTrendPoint.balance : 0)}
            </span>
            {activeTrendPoint && activeTrendPoint.dayChange !== 0 && (
              <span
                className={`text-[11px] font-extrabold tabular-nums ${
                  activeTrendPoint.dayChange > 0
                    ? 'text-[#10B981]'
                    : 'text-[#F43F5E]'
                }`}
              >
                {activeTrendPoint.dayChange > 0 ? '+' : '−'}
                {formatMoney(Math.abs(activeTrendPoint.dayChange))}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTrendOffset((o) => o - 1);
              setSelectedPointIdx(null);
            }}
            aria-label="Previous Period"
            className="press-scale liquid-glass-pill w-8 h-8 flex items-center justify-center text-xs font-bold text-[var(--text-muted)]"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => {
              setTrendOffset((o) => o + 1);
              setSelectedPointIdx(null);
            }}
            aria-label="Next Period"
            className="press-scale liquid-glass-pill w-8 h-8 flex items-center justify-center text-xs font-bold text-[var(--text-muted)]"
          >
            ›
          </button>
        </div>
      </div>

      {/* Interactive SVG Line Chart (Sun–Sat PHT) */}
      <div className="w-full">
        <svg
          viewBox={`0 0 ${trendData.svgW} ${trendData.svgH}`}
          className="w-full h-auto overflow-visible select-none"
        >
          <defs>
            <linearGradient id="balanceTrendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[
            { val: trendData.maxVal, y: trendData.padT },
            { val: trendData.midVal, y: trendData.padT + trendData.plotH / 2 },
            { val: trendData.minVal, y: trendData.padT + trendData.plotH },
          ].map((tick, i) => (
            <g key={i}>
              <line
                x1={trendData.padL}
                y1={tick.y}
                x2={trendData.svgW - trendData.padR}
                y2={tick.y}
                stroke="currentColor"
                className="text-black/10 dark:text-white/10"
                strokeDasharray={i === 1 ? '3 3' : undefined}
                strokeWidth="1"
              />
              <text
                x={trendData.padL - 6}
                y={tick.y + 3}
                textAnchor="end"
                fill="currentColor"
                className="text-[var(--text-muted)] font-semibold tabular-nums"
                fontSize="9"
              >
                {Math.abs(tick.val) >= 1000
                  ? `₱${(tick.val / 1000).toFixed(1)}k`
                  : `₱${Math.round(tick.val)}`}
              </text>
            </g>
          ))}

          {trendData.areaPath && (
            <path d={trendData.areaPath} fill="url(#balanceTrendFill)" />
          )}
          {trendData.linePath && (
            <path
              d={trendData.linePath}
              fill="none"
              stroke="#10B981"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {trendData.points.map((pt) => {
            const isSelected = activeTrendPoint?.index === pt.index;

            return (
              <g
                key={pt.index}
                className={pt.isFuture ? 'opacity-35' : 'cursor-pointer'}
                onClick={() => {
                  if (!pt.isFuture) setSelectedPointIdx(pt.index);
                }}
              >
                {isSelected && !pt.isFuture && (
                  <line
                    x1={pt.x}
                    y1={trendData.padT}
                    x2={pt.x}
                    y2={trendData.padT + trendData.plotH}
                    stroke="#10B981"
                    strokeOpacity="0.45"
                    strokeDasharray="2 2"
                    strokeWidth="1.2"
                  />
                )}

                <text
                  x={pt.x}
                  y={trendData.svgH - 6}
                  textAnchor="middle"
                  fill="currentColor"
                  className={
                    isSelected && !pt.isFuture
                      ? 'text-[var(--text-primary)] font-extrabold'
                      : 'text-[var(--text-muted)] font-semibold'
                  }
                  fontSize={trendMode === 'week' ? '9.5' : '8'}
                >
                  {pt.shortLabel}
                </text>

                {!pt.isFuture && (
                  <>
                    <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 4.8 : 3.2}
                      fill={isSelected ? '#10B981' : 'var(--bg-page)'}
                      stroke="#10B981"
                      strokeWidth={isSelected ? 2.4 : 2}
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}