import React, { useMemo, useState } from 'react';
import {
  getReferenceMonthBounds,
  getReferenceWeekBounds,
} from '../utils/finance';
import { buildCashflowStats } from '../utils/statsHelpers';
import CashflowDonutChart from './CashflowDonutChart';
import BalanceTrendChart from './BalanceTrendChart';

export default function StatisticsSection({
  transactions = [],
  utangs = [],
  currentNetWorth = 0,
}) {
  const [periodMode, setPeriodMode] = useState('week'); // 'week' | 'month'
  const [periodOffset, setPeriodOffset] = useState(0);

  const bounds = useMemo(
    () =>
      periodMode === 'week'
        ? getReferenceWeekBounds(periodOffset)
        : getReferenceMonthBounds(periodOffset),
    [periodMode, periodOffset]
  );

  const statsData = useMemo(
    () => buildCashflowStats(transactions, utangs, bounds),
    [transactions, utangs, bounds]
  );

  return (
    <section className="flex flex-col gap-4 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Statistics
        </span>
      </div>

      {/* Cashflow Donut Chart + Controls Inside Card */}
      <CashflowDonutChart
        statsData={statsData}
        rangeLabel={bounds.rangeLabel}
        periodMode={periodMode}
        onChangePeriodMode={(mode) => {
          setPeriodMode(mode);
          setPeriodOffset(0);
        }}
        onPrevPeriod={() => setPeriodOffset((o) => o - 1)}
        onNextPeriod={() => setPeriodOffset((o) => o + 1)}
      />

      {/* Sunday – Saturday Philippine Time Line Graph */}
      <BalanceTrendChart
        transactions={transactions}
        currentNetWorth={currentNetWorth}
      />
    </section>
  );
}