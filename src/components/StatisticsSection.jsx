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

function formatCompactMoney(amount) {
  const num = Math.abs(Number(amount) || 0);
  if (num >= 100000) return `₱${(num / 1000).toFixed(0)}k`;
  return formatMoney(num);
}

function getMondayWeekBounds(weekOffset = 0) {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + diffToMonday + weekOffset * 7,
    0,
    0,
    0,
    0
  );
  const end = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 6,
    23,
    59,
    59,
    999
  );
  const startLabel = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const endLabel = end.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return { start, end, rangeLabel: `${startLabel} – ${endLabel}` };
}

export default function StatisticsSection({
  transactions = [],
  utangs = [],
  currentNetWorth = 0,
}) {
  const [periodMode, setPeriodMode] = useState('week'); // 'week' | 'month'
  const [periodOffset, setPeriodOffset] = useState(0);
  const [activeSliceKey, setActiveSliceKey] = useState(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  // Line Graph state: 'week' (Mon–Sun) | 'month' (Day 1–End)
  const [trendMode, setTrendMode] = useState('week');
  const [trendOffset, setTrendOffset] = useState(0);
  const [selectedPointIdx, setSelectedPointIdx] = useState(null);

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

    const matchingUtangs = utangs.filter((u) => {
      const d = new Date(u.date);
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

      const rawName = (tx.category || 'Others').trim();
      const lowerName = rawName.toLowerCase();
      let name = rawName;
      if (tx.type === 'add' && lowerName.startsWith('utang paid')) {
        name = 'Utang (Paid)';
      } else if (tx.type === 'deduct' && lowerName.startsWith('utang')) {
        name = 'Utang (Made)';
      }

      const key = `${tx.type}:${name}`;
      if (!map.has(key)) {
        map.set(key, { key, type: tx.type, name, cents: 0 });
      }
      map.get(key).cents += cents;
    });

    // Account for pending Utangs as 'Utang (Made)' while keeping total expenses exact
    matchingUtangs.forEach((u) => {
      const uCents = Math.round((Number(u.amount) || 0) * 100);
      if (uCents <= 0) return;

      const reasonName = (u.reason || 'Others').trim();
      const parentKey = `deduct:${reasonName}`;
      if (map.has(parentKey)) {
        const parent = map.get(parentKey);
        const reducible = Math.min(parent.cents, uCents);
        parent.cents -= reducible;
        if (parent.cents <= 0) {
          map.delete(parentKey);
        }
        const unallocated = uCents - reducible;
        if (unallocated > 0) {
          expenseCents += unallocated;
        }
      } else {
        expenseCents += uCents;
      }

      const utangMadeKey = 'deduct:Utang (Made)';
      if (!map.has(utangMadeKey)) {
        map.set(utangMadeKey, {
          key: utangMadeKey,
          type: 'deduct',
          name: 'Utang (Made)',
          cents: 0,
        });
      }
      map.get(utangMadeKey).cents += uCents;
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
  }, [transactions, utangs, bounds]);

  const focusedSlice = statsData.slices.find((s) => s.key === activeSliceKey);
  const netSign = statsData.net > 0 ? '+' : statsData.net < 0 ? '-' : '';
  const incomeSharePct =
    statsData.combinedCents > 0
      ? Math.round((statsData.totalIncome / statsData.combinedVolume) * 100)
      : 0;
  const expenseSharePct =
    statsData.combinedCents > 0 ? 100 - incomeSharePct : 0;

  // Compute slice geometry & anti-collision radial callout labels around the donut
  const chartGeometry = useMemo(() => {
    const cx = 200;
    const cy = 152;
    const outerR = detailsExpanded ? 86 : 104;
    const innerR = detailsExpanded ? 54 : 66;
    const rad = (deg) => ((deg - 90) * Math.PI) / 180;

    let angleCursor = 0;
    const rawSlices = statsData.slices.map((slice) => {
      const sweepDeg =
        statsData.combinedCents > 0
          ? (slice.cents / statsData.combinedCents) * 360
          : 0;
      const startAngle = angleCursor;
      const endAngle = angleCursor + sweepDeg;
      const midAngle = startAngle + sweepDeg / 2;
      angleCursor = endAngle;

      const anchorR = outerR + 4;
      const elbowR = outerR + 16;
      const ax = cx + anchorR * Math.cos(rad(midAngle));
      const ay = cy + anchorR * Math.sin(rad(midAngle));
      const ex = cx + elbowR * Math.cos(rad(midAngle));
      const ey = cy + elbowR * Math.sin(rad(midAngle));
      const isRight = midAngle <= 180;

      return {
        ...slice,
        startAngle,
        endAngle,
        midAngle,
        ax,
        ay,
        ex,
        ey,
        isRight,
        labelY: ey,
      };
    });

    // Prevent label overlaps independently on right (0..180 deg) and left (180..360 deg)
    const resolveSideCollisions = (sideItems) => {
      const sorted = [...sideItems].sort((a, b) => a.ey - b.ey);
      const minGap = 38;
      const minY = 24;
      const maxY = 280;

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].labelY - sorted[i - 1].labelY < minGap) {
          sorted[i].labelY = sorted[i - 1].labelY + minGap;
        }
      }
      if (sorted.length > 0 && sorted[sorted.length - 1].labelY > maxY) {
        sorted[sorted.length - 1].labelY = maxY;
        for (let i = sorted.length - 2; i >= 0; i--) {
          if (sorted[i + 1].labelY - sorted[i].labelY < minGap) {
            sorted[i].labelY = Math.max(minY, sorted[i + 1].labelY - minGap);
          }
        }
      }
      return sorted;
    };

    const rightItems = resolveSideCollisions(rawSlices.filter((s) => s.isRight));
    const leftItems = resolveSideCollisions(rawSlices.filter((s) => !s.isRight));
    const labelMap = new Map(
      [...rightItems, ...leftItems].map((item) => [item.key, item])
    );

    return {
      cx,
      cy,
      outerR,
      innerR,
      slices: rawSlices.map((s) => labelMap.get(s.key) || s),
    };
  }, [statsData.slices, statsData.combinedCents, detailsExpanded]);

  // Compute daily running balance series for the Week (Mon–Sun) or Month line graph
  const trendData = useMemo(() => {
    const now = new Date();
    const todayEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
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
      const tBounds = getMondayWeekBounds(trendOffset);
      rangeLabel = tBounds.rangeLabel;

      for (let i = 0; i < 7; i++) {
        const dayStart = new Date(
          tBounds.start.getFullYear(),
          tBounds.start.getMonth(),
          tBounds.start.getDate() + i,
          0,
          0,
          0,
          0
        );
        const dayEnd = new Date(
          tBounds.start.getFullYear(),
          tBounds.start.getMonth(),
          tBounds.start.getDate() + i,
          23,
          59,
          59,
          999
        );

        const isFuture = dayStart > todayEnd;
        const dayEndMs = dayEnd.getTime();
        const dayStartMs = dayStart.getTime();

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
          shortLabel: dayStart.toLocaleDateString('en-US', { weekday: 'short' }),
          fullLabel: dayStart.toLocaleDateString('en-US', {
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
      // Month tab: Jan – Dec per-month closing balances for the selected year
      const targetYear = now.getFullYear() + trendOffset;
      rangeLabel = `${targetYear} Monthly Overview`;

      for (let m = 0; m < 12; m++) {
        const monthStart = new Date(targetYear, m, 1, 0, 0, 0, 0);
        const monthEnd = new Date(targetYear, m + 1, 0, 23, 59, 59, 999);

        const isFuture = monthStart > todayEnd;
        const monthEndMs = monthEnd.getTime();
        const monthStartMs = monthStart.getTime();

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
          shortLabel: monthStart.toLocaleDateString('en-US', { month: 'short' }),
          fullLabel: monthStart.toLocaleDateString('en-US', {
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
      const ratio = maxVal === minVal ? 0.5 : (pt.balance - minVal) / (maxVal - minVal);
      const y = padT + plotH - ratio * plotH;
      return { ...pt, x, y };
    });

    const plotted = mappedPoints.filter((p) => !p.isFuture);
    const linePath = plotted
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      plotted.length > 0
        ? `${linePath} L ${plotted[plotted.length - 1].x.toFixed(1)} ${(
            padT + plotH
          ).toFixed(1)} L ${plotted[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
        : '';

    const startBal = plotted.length > 0 ? plotted[0].balance : 0;
    const endBal =
      plotted.length > 0 ? plotted[plotted.length - 1].balance : 0;
    const periodDelta = endBal - startBal;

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
      endBal,
      periodDelta,
    };
  }, [transactions, currentNetWorth, trendMode, trendOffset]);

  const activeTrendPoint =
    selectedPointIdx !== null && trendData.points[selectedPointIdx]
      ? trendData.points[selectedPointIdx]
      : trendData.plotted[trendData.plotted.length - 1] || trendData.points[0];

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
      <div className="liquid-glass-card p-4 sm:p-6 flex flex-col items-center gap-4">
        {/* Legend hint when details are open */}
        {detailsExpanded && statsData.slices.length > 0 && (
          <div className="w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
            <span className="flex items-center gap-1.5 text-[#10B981]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
              Income (+)
            </span>
            <span>Cashflow Breakdown</span>
            <span className="flex items-center gap-1.5 text-[#F43F5E]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" />
              Expense (−)
            </span>
          </div>
        )}

        <div
          className={`relative w-full flex items-center justify-center transition-all duration-300 ${
            detailsExpanded ? 'max-w-[400px]' : 'max-w-[270px]'
          }`}
        >
          <svg
            viewBox="0 0 400 304"
            className="w-full h-auto overflow-visible select-none"
          >
            {chartGeometry.slices.length === 0 ? (
              <circle
                cx={chartGeometry.cx}
                cy={chartGeometry.cy}
                r={(chartGeometry.outerR + chartGeometry.innerR) / 2}
                fill="none"
                stroke="currentColor"
                className="text-black/10 dark:text-white/10"
                strokeWidth={chartGeometry.outerR - chartGeometry.innerR}
              />
            ) : (
              <>
                {/* Donut Slices */}
                {chartGeometry.slices.map((slice) => {
                  const d = describeDonutArc(
                    chartGeometry.cx,
                    chartGeometry.cy,
                    chartGeometry.outerR,
                    chartGeometry.innerR,
                    slice.startAngle,
                    slice.endAngle
                  );

                  const isSelected = activeSliceKey === slice.key;
                  const isDimmed = activeSliceKey && !isSelected;

                  return (
                    <path
                      key={slice.key}
                      d={d}
                      fill={slice.color}
                      fillRule="evenodd"
                      stroke="var(--bg-page)"
                      strokeWidth={chartGeometry.slices.length > 1 ? 2 : 0}
                      opacity={isDimmed ? 0.35 : 1}
                      style={{
                        transformOrigin: `${chartGeometry.cx}px ${chartGeometry.cy}px`,
                        transform: isSelected ? 'scale(1.05)' : 'scale(1)',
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
                })}

                {/* Radial Callout Labels Around Donut (Only shown when Show Details is open) */}
                {detailsExpanded &&
                  chartGeometry.slices.map((slice) => {
                    const isSelected = activeSliceKey === slice.key;
                    const isDimmed = activeSliceKey && !isSelected;
                    const isIncome = slice.type === 'add';
                    const sign = isIncome ? '+' : '−';
                    const elbowX = slice.isRight
                      ? Math.max(slice.ex, chartGeometry.cx + chartGeometry.outerR + 12)
                      : Math.min(slice.ex, chartGeometry.cx - chartGeometry.outerR - 12);
                    const textEdgeX = slice.isRight ? 302 : 98;
                    const labelTextX = slice.isRight ? textEdgeX + 5 : textEdgeX - 5;
                    const shortName =
                      slice.name.length > 15
                        ? `${slice.name.slice(0, 14)}…`
                        : slice.name;

                    return (
                      <g
                        key={`callout_${slice.key}`}
                        opacity={isDimmed ? 0.35 : 1}
                        className="cursor-pointer transition-opacity duration-200"
                        onClick={() =>
                          setActiveSliceKey((prev) =>
                            prev === slice.key ? null : slice.key
                          )
                        }
                      >
                        <circle
                          cx={slice.ax}
                          cy={slice.ay}
                          r={3}
                          fill={slice.color}
                        />
                        <polyline
                          points={`${slice.ax.toFixed(1)},${slice.ay.toFixed(1)} ${elbowX.toFixed(1)},${slice.labelY.toFixed(1)} ${textEdgeX},${slice.labelY.toFixed(1)}`}
                          fill="none"
                          stroke={slice.color}
                          strokeWidth={isSelected ? 2.2 : 1.5}
                          strokeOpacity={0.9}
                        />
                        <text
                          x={labelTextX}
                          y={slice.labelY - 4}
                          textAnchor={slice.isRight ? 'start' : 'end'}
                          fill="currentColor"
                          className="text-[var(--text-primary)] font-extrabold"
                          fontSize="11.5"
                        >
                          {`${shortName} • ${slice.percentage.toFixed(0)}%`}
                        </text>
                        <text
                          x={labelTextX}
                          y={slice.labelY + 10.5}
                          textAnchor={slice.isRight ? 'start' : 'end'}
                          fill={isIncome ? '#10B981' : '#F43F5E'}
                          fontWeight="800"
                          fontSize="10.5"
                        >
                          {`${sign}${formatCompactMoney(slice.amount)}`}
                        </text>
                      </g>
                    );
                  })}
              </>
            )}
          </svg>

          {/* Clean Center Overlay */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-16">
            {focusedSlice ? (
              <>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate max-w-[108px]">
                  {focusedSlice.name}
                </span>
                <span
                  className={`text-base sm:text-lg font-extrabold tabular-nums mt-0.5 leading-tight ${
                    focusedSlice.type === 'add' ? 'text-[#10B981]' : 'text-[#F43F5E]'
                  }`}
                >
                  {focusedSlice.type === 'add' ? '+' : '−'}
                  {formatMoney(focusedSlice.amount)}
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5">
                  {focusedSlice.percentage.toFixed(1)}%
                </span>
              </>
            ) : (
              <>
                <span className="text-lg sm:text-xl font-extrabold tabular-nums text-[var(--text-primary)] leading-tight">
                  {formatMoney(statsData.combinedVolume)}
                </span>
                <span
                  className={`text-[11px] font-bold mt-1 ${
                    statsData.net > 0
                      ? 'text-[#10B981]'
                      : statsData.net < 0
                      ? 'text-[#F43F5E]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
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
          <div className="w-full pt-4 border-t border-black/10 dark:border-white/10 flex flex-col gap-3.5 animate-slide-up">
            {/* Visual Income vs Expense Cashflow Balance Bar */}
            {statsData.combinedCents > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#10B981]">
                    Income {incomeSharePct}%
                  </span>
                  <span className="text-[#F43F5E]">
                    Expense {expenseSharePct}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden flex">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-300"
                    style={{ width: `${incomeSharePct}%` }}
                  />
                  <div
                    className="h-full bg-[#F43F5E] transition-all duration-300"
                    style={{ width: `${expenseSharePct}%` }}
                  />
                </div>
              </div>
            )}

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

      {/* Balance Trend Line Graph (Week & Month Tabs) */}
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

          {/* Week / Month Tabs */}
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

        {/* Period Switcher + Active Point Readout */}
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

        {/* Interactive SVG Line Chart */}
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

            {/* Horizontal Y-Axis Reference Lines */}
            {[
              { val: trendData.maxVal, y: trendData.padT },
              {
                val: trendData.midVal,
                y: trendData.padT + trendData.plotH / 2,
              },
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

            {/* Area Fill & Line */}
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

            {/* Data Points & X-Axis Labels */}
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
                  {/* Vertical guide on selected period */}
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

                  {/* X-Axis Day or Month Label */}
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

                  {/* Point Dot (Only plotted up to current period) */}
                  {!pt.isFuture && (
                    <>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={12}
                        fill="transparent"
                      />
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
    </section>
  );
}