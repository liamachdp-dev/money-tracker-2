import React, { useMemo, useState } from 'react';
import { formatMoney } from '../utils/finance';
import { describeDonutArc, formatCompactMoney } from '../utils/statsHelpers';

export default function CashflowDonutChart({
  statsData,
  rangeLabel,
  periodMode = 'week',
  onChangePeriodMode,
  onPrevPeriod,
  onNextPeriod,
}) {
  const [activeSliceKey, setActiveSliceKey] = useState(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [showAllBreakdown, setShowAllBreakdown] = useState(false);

  const focusedSlice = statsData.slices.find((s) => s.key === activeSliceKey);
  const netSign = statsData.net > 0 ? '+' : statsData.net < 0 ? '-' : '';
  const incomeSharePct =
    statsData.combinedCents > 0
      ? Math.round((statsData.totalIncome / statsData.combinedVolume) * 100)
      : 0;
  const expenseSharePct =
    statsData.combinedCents > 0 ? 100 - incomeSharePct : 0;

  // Bigger ring when collapsed; balanced ring with side margins for full labels when expanded
  const chartGeometry = useMemo(() => {
    const svgW = detailsExpanded ? 400 : 250;
    const svgH = detailsExpanded ? 290 : 250;
    const cx = svgW / 2;
    const cy = svgH / 2;
    const outerR = detailsExpanded ? 82 : 112;
    const innerR = detailsExpanded ? 61 : 86;
    const midR = (outerR + innerR) / 2;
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

      const pctX = cx + midR * Math.cos(rad(midAngle));
      const pctY = cy + midR * Math.sin(rad(midAngle));

      const anchorR = outerR + 3;
      const elbowR = outerR + 10;
      const ax = cx + anchorR * Math.cos(rad(midAngle));
      const ay = cy + anchorR * Math.sin(rad(midAngle));
      const ex = cx + elbowR * Math.cos(rad(midAngle));
      const ey = cy + elbowR * Math.sin(rad(midAngle));
      const isRight = midAngle <= 180;

      return {
        ...slice,
        sweepDeg,
        startAngle,
        endAngle,
        midAngle,
        pctX,
        pctY,
        ax,
        ay,
        ex,
        ey,
        isRight,
        labelY: ey,
      };
    });

    const resolveSideCollisions = (sideItems) => {
      const sorted = [...sideItems].sort((a, b) => a.ey - b.ey);
      const minGap = 32;
      const minY = 20;
      const maxY = svgH - 20;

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
      svgW,
      svgH,
      cx,
      cy,
      outerR,
      innerR,
      slices: rawSlices.map((s) => labelMap.get(s.key) || s),
    };
  }, [statsData.slices, statsData.combinedCents, detailsExpanded]);

  const visibleBreakdownSlices = showAllBreakdown
    ? statsData.slices
    : statsData.slices.slice(0, 4);

  return (
    <div className="liquid-glass-card p-4 sm:p-5 flex flex-col gap-3.5 overflow-hidden">
      {/* Card Header + Week / Month Toggle Inside Box */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Cashflow Breakdown
          </span>
          <div className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5 truncate">
            {rangeLabel}
          </div>
        </div>

        <div className="liquid-glass-pill p-1 flex items-center text-[11px] font-bold shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveSliceKey(null);
              onChangePeriodMode?.('week');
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
              setActiveSliceKey(null);
              onChangePeriodMode?.('month');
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

      {/* Period Navigation Row (< >) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <span className="flex items-center gap-1 text-[#10B981]">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            Income
          </span>
          <span className="flex items-center gap-1 text-[#F43F5E]">
            <span className="w-2 h-2 rounded-full bg-[#F43F5E]" />
            Expense
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveSliceKey(null);
              onPrevPeriod?.();
            }}
            aria-label="Previous Period"
            className="press-scale liquid-glass-pill w-8 h-8 flex items-center justify-center text-xs font-bold text-[var(--text-muted)]"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSliceKey(null);
              onNextPeriod?.();
            }}
            aria-label="Next Period"
            className="press-scale liquid-glass-pill w-8 h-8 flex items-center justify-center text-xs font-bold text-[var(--text-muted)]"
          >
            ›
          </button>
        </div>
      </div>

      {/* Donut Chart Container */}
      <div
        className={`relative w-full mx-auto flex items-center justify-center transition-all duration-300 ${
          detailsExpanded ? 'max-w-full' : 'max-w-[250px]'
        }`}
      >
        <svg
          viewBox={`0 0 ${chartGeometry.svgW} ${chartGeometry.svgH}`}
          className="w-full h-auto select-none"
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
              {/* Donut Ring Slices */}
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
              })}

              {/* Percentages Inside the Donut Wall */}
              {chartGeometry.slices.map((slice) => {
                if (slice.percentage < 4.5) return null;
                const isDimmed =
                  activeSliceKey && activeSliceKey !== slice.key;
                const lightTextColors = new Set([
                  '#FDE047',
                  '#86EFAC',
                  '#EAB308',
                  '#94A3B8',
                ]);
                const insideTextFill = lightTextColors.has(
                  slice.color.toUpperCase()
                )
                  ? '#09090B'
                  : '#FFFFFF';

                return (
                  <text
                    key={`pct_${slice.key}`}
                    x={slice.pctX.toFixed(1)}
                    y={slice.pctY.toFixed(1)}
                    dy="0.35em"
                    textAnchor="middle"
                    fill={insideTextFill}
                    fontWeight="900"
                    fontSize={detailsExpanded ? '8.5' : '9.5'}
                    opacity={isDimmed ? 0.35 : 1}
                    className="pointer-events-none tabular-nums"
                  >
                    {`${Math.round(slice.percentage)}%`}
                  </text>
                );
              })}

              {/* Full Untruncated Outer Labels: Name & Amount */}
              {detailsExpanded &&
                chartGeometry.slices.map((slice) => {
                  const isSelected = activeSliceKey === slice.key;
                  const isDimmed = activeSliceKey && !isSelected;
                  const isIncome = slice.type === 'add';
                  const sign = isIncome ? '+' : '−';
                  const elbowX = slice.isRight
                    ? Math.max(
                        slice.ex,
                        chartGeometry.cx + chartGeometry.outerR + 6
                      )
                    : Math.min(
                        slice.ex,
                        chartGeometry.cx - chartGeometry.outerR - 6
                      );
                  const textEdgeX = slice.isRight ? 294 : 106;
                  const labelTextX = slice.isRight
                    ? textEdgeX + 4
                    : textEdgeX - 4;
                  const nameFontSize =
                    slice.name.length > 17
                      ? '8'
                      : slice.name.length > 13
                      ? '8.8'
                      : '9.5';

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
                        r={2.3}
                        fill={slice.color}
                      />
                      <polyline
                        points={`${slice.ax.toFixed(1)},${slice.ay.toFixed(
                          1
                        )} ${elbowX.toFixed(1)},${slice.labelY.toFixed(
                          1
                        )} ${textEdgeX},${slice.labelY.toFixed(1)}`}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={isSelected ? 1.9 : 1.3}
                        strokeOpacity={0.9}
                      />
                      <text
                        x={labelTextX}
                        y={slice.labelY - 2.5}
                        textAnchor={slice.isRight ? 'start' : 'end'}
                        fill="currentColor"
                        className="text-[var(--text-primary)] font-extrabold"
                        fontSize={nameFontSize}
                      >
                        {slice.name}
                      </text>
                      <text
                        x={labelTextX}
                        y={slice.labelY + 9}
                        textAnchor={slice.isRight ? 'start' : 'end'}
                        fill={isIncome ? '#10B981' : '#F43F5E'}
                        fontWeight="800"
                        fontSize="9"
                      >
                        {`${sign}${formatCompactMoney(slice.amount)}`}
                      </text>
                    </g>
                  );
                })}
            </>
          )}
        </svg>

        {/* Center Label + Amount + Net Overlay Fitted Cleanly Inside the Ring */}
        <div
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center ${
            detailsExpanded ? 'px-28' : 'px-12'
          }`}
        >
          {focusedSlice ? (
            <>
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] leading-tight max-w-[105px] break-words">
                {focusedSlice.name}
              </span>
              <span
                className={`text-sm font-extrabold tabular-nums mt-0.5 leading-tight ${
                  focusedSlice.type === 'add' ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }`}
              >
                {focusedSlice.type === 'add' ? '+' : '−'}
                {formatMoney(focusedSlice.amount)}
              </span>
              <span className="text-[10px] font-semibold text-[var(--text-muted)] mt-0.5">
                {focusedSlice.percentage.toFixed(1)}%
              </span>
            </>
          ) : (
            <>
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-[var(--text-muted)] leading-tight">
                {detailsExpanded ? 'Total' : 'Total Cashflow'}
              </span>
              <span
                className={`${
                  detailsExpanded ? 'text-xs sm:text-sm' : 'text-lg sm:text-xl'
                } font-extrabold tabular-nums text-[var(--text-primary)] mt-0.5 leading-tight`}
              >
                {formatMoney(statsData.combinedVolume)}
              </span>
              <span
                className={`text-[10px] font-bold mt-0.5 leading-tight ${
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

      {/* Show Details / Hide Details Toggle */}
      <div className="flex justify-center">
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
      </div>

      {/* Collapsible Breakdown Details */}
      {detailsExpanded && (
        <div className="w-full pt-4 border-t border-black/10 dark:border-white/10 flex flex-col gap-3.5 animate-slide-up">
          {statsData.combinedCents > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-[#10B981]">Income {incomeSharePct}%</span>
                <span className="text-[#F43F5E]">Expense {expenseSharePct}%</span>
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
              No transactions recorded for {rangeLabel}.
            </p>
          ) : (
            <div className="space-y-2">
              {visibleBreakdownSlices.map((slice) => {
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
                        <div className="text-xs font-bold text-[var(--text-primary)] break-words">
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

              {statsData.slices.length > 4 && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllBreakdown((v) => !v)}
                    className="press-scale liquid-glass-pill px-5 py-1.5 text-xs font-bold text-[var(--text-primary)]"
                  >
                    {showAllBreakdown
                      ? 'Show Less'
                      : `Show All (${statsData.slices.length})`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}