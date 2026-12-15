import React, { useMemo, useState } from 'react';
import {
  formatMoney,
  getCategoryEmoji,
  getCollectionEmoji,
  getManilaDateInfo,
  getReferenceWeekBounds,
} from '../utils/finance';

export default function SchoolPage({
  collections = [],
  transactions = [],
  schoolWeekStart,
  onRestartSchoolWeek,
  onOpenEntry,
  onSelectTx,
  onToast,
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [showAllTx, setShowAllTx] = useState(false);

  // Restart Week Flow Modals: 'transfer' -> 'budget' -> null
  const [restartStep, setRestartStep] = useState(null);
  const [newBudgetStr, setNewBudgetStr] = useState('');

  const manilaInfo = useMemo(() => getManilaDateInfo(new Date()), []);

  const schoolCol = useMemo(
    () =>
      collections.find(
        (c) => c.id === 'col_school' || c.name?.trim().toLowerCase() === 'school'
      ) || {
        id: 'col_school',
        name: 'School',
        emoji: '🎓',
        color: '#FFFFFF',
        balance: 0,
      },
    [collections]
  );

  const coinsCol = useMemo(
    () =>
      collections.find((c) => c.name?.trim().toLowerCase() === 'coins') || {
        id: 'col_coins',
        name: 'Coins',
        emoji: '🪙',
        color: '#EAB308',
        balance: 0,
      },
    [collections]
  );

  const schoolBalance = Number(schoolCol.balance) || 0;
  const isNewWeek = Boolean(
    schoolWeekStart && schoolWeekStart !== manilaInfo.weekStartKey
  );

  const weekBounds = useMemo(
    () => getReferenceWeekBounds(weekOffset),
    [weekOffset]
  );

  // ONLY transactions made on the School page or directly on the School collection
  const schoolTransactions = useMemo(() => {
    return [...transactions]
      .filter((tx) => {
        const isSchoolTx =
          tx.scope === 'school' ||
          tx.collectionId === schoolCol.id ||
          tx.targetCollectionId === schoolCol.id;
        if (!isSchoolTx) return false;
        const d = new Date(tx.date);
        return d >= weekBounds.start && d <= weekBounds.end;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, schoolCol.id, weekBounds]);

  const displayedTransactions = showAllTx
    ? schoolTransactions
    : schoolTransactions.slice(0, 4);

  const groupedTransactions = useMemo(() => {
    const groups = [];
    const map = new Map();
    displayedTransactions.forEach((tx) => {
      const d = new Date(tx.date);
      const dayKey = d
        .toLocaleDateString('en-US', {
          timeZone: 'Asia/Manila',
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        })
        .toUpperCase();
      if (!map.has(dayKey)) {
        const group = { dayKey, items: [] };
        map.set(dayKey, group);
        groups.push(group);
      }
      map.get(dayKey).items.push(tx);
    });
    return groups;
  }, [displayedTransactions]);

  const handleConfirmNewBudget = () => {
    const parsed = parseFloat(newBudgetStr);
    if (Number.isNaN(parsed) || parsed < 0) {
      onToast?.('Enter a valid school budget amount', 'rose');
      return;
    }
    onRestartSchoolWeek?.({
      outstandingToCash: Math.max(0, schoolBalance),
      newBudget: Number(parsed.toFixed(2)),
      nextWeekStartKey: manilaInfo.weekStartKey,
    });
    setNewBudgetStr('');
    setRestartStep(null);
  };

  return (
    <>
      {/* Hero: Philippine Day -> Amount -> Label -> New Week Alert */}
      <section className="py-2 text-center">
        {/* Current Day in the Philippines */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-pill text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-2">
          <span>🇵🇭</span>
          <span>{manilaInfo.fullDayLabel}</span>
        </div>

        {/* School Budget / Balance Amount */}
        <div
          className={`text-[44px] leading-tight font-extrabold tracking-tight tabular-nums ${
            schoolBalance < 0 ? 'text-[#F43F5E]' : 'text-[var(--text-primary)]'
          }`}
        >
          {formatMoney(schoolBalance)}
        </div>

        {/* Label Underneath */}
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)] mt-1.5">
          School Allowance • {manilaInfo.weekRangeLabel}
        </p>

        {/* Message Area Underneath (Empty during current week; shows New Week Alert! when week rolls over) */}
        {isNewWeek && (
          <div className="mt-4 flex flex-col items-center gap-2.5 animate-slide-up">
            <div className="liquid-glass-pill px-4 py-1.5 inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-400 border border-amber-400/40">
              <span>🔔</span>
              <span>New Week Alert!</span>
            </div>
            <button
              type="button"
              onClick={() => setRestartStep('transfer')}
              className="press-scale px-5 py-2.5 rounded-full text-xs font-extrabold bg-white text-[#09090B] shadow-lg"
            >
              Restart Week
            </button>
          </div>
        )}
      </section>

      {/* School & Coins Collections Row (Like Home) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            School Wallets
          </span>
          <button
            type="button"
            onClick={() => setRestartStep('transfer')}
            className="text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Reset Week ↻
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* School Wallet Card */}
          <button
            type="button"
            onClick={() => onOpenEntry('deduct', schoolCol.id)}
            className="press-scale liquid-glass-pill w-full px-3 py-3 text-left flex items-center gap-2.5 min-h-[68px]"
          >
            <div
              className="w-10 h-10 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-base shrink-0"
              style={{ borderColor: schoolCol.color || '#FFFFFF' }}
            >
              {getCollectionEmoji(schoolCol)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {schoolCol.name}
              </div>
              <div
                className={`text-sm font-extrabold tabular-nums mt-0.5 truncate ${
                  schoolBalance < 0
                    ? 'text-[#F43F5E]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {formatMoney(schoolBalance)}
              </div>
            </div>
          </button>

          {/* Coins Collection Card */}
          <div
            onClick={() => onOpenEntry('deduct', coinsCol.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenEntry('deduct', coinsCol.id);
              }
            }}
            className="press-scale liquid-glass-pill w-full px-3 py-3 text-left flex items-center gap-2.5 min-h-[68px] cursor-pointer"
          >
            <div
              className="w-10 h-10 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-base shrink-0"
              style={{ borderColor: coinsCol.color || '#EAB308' }}
            >
              {getCollectionEmoji(coinsCol)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {coinsCol.name}
              </div>
              <div className="text-sm font-extrabold tabular-nums mt-0.5 truncate text-[var(--text-primary)]">
                {formatMoney(coinsCol.balance)}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEntry('add', coinsCol.id);
              }}
              aria-label="Add to Coins"
              className="press-scale w-7 h-7 rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#10B981] flex items-center justify-center text-xs font-extrabold shrink-0"
            >
              +
            </button>
          </div>
        </div>
      </section>

      {/* School-Only Recent Transactions */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            School Transactions
          </span>
        </div>

        {/* Date Range Pill */}
        <div className="liquid-glass-pill flex items-center justify-between px-3 py-2 mb-5">
          <button
            type="button"
            onClick={() => {
              setWeekOffset((w) => w - 1);
              setShowAllTx(false);
            }}
            className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)]"
          >
            ‹
          </button>
          <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
            {weekBounds.rangeLabel}
          </span>
          <button
            type="button"
            onClick={() => {
              setWeekOffset((w) => w + 1);
              setShowAllTx(false);
            }}
            className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)]"
          >
            ›
          </button>
        </div>

        {groupedTransactions.length === 0 ? (
          <div className="liquid-glass-card py-8 px-4 text-center text-xs text-[var(--text-muted)]">
            No School transactions recorded for {weekBounds.rangeLabel}.
          </div>
        ) : (
          <div className="relative">
            <div className="space-y-5">
              {groupedTransactions.map((group) => (
                <div key={group.dayKey} className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
                    {group.dayKey}
                  </div>

                  {group.items.map((tx) => {
                    const col = collections.find((c) => c.id === tx.collectionId);
                    const isAdd = tx.type === 'add';
                    const isTransfer = tx.type === 'transfer';
                    const emoji = getCategoryEmoji(tx.category, tx.type);

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onSelectTx(tx)}
                        className="press-scale liquid-glass-pill w-full px-4 py-3 flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-white/10 dark:bg-white/5 border border-white/10 flex items-center justify-center text-base shrink-0">
                            {emoji}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                              {tx.category}
                            </div>
                            <div className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                              {col ? col.name : 'School'}
                              {tx.note ? ` • ${tx.note}` : ''}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`text-sm font-extrabold tabular-nums shrink-0 ${
                            isAdd
                              ? 'text-[#10B981]'
                              : isTransfer
                              ? 'text-sky-400'
                              : 'text-[#F43F5E]'
                          }`}
                        >
                          {isAdd ? '+' : isTransfer ? '' : '−'}
                          {formatMoney(tx.amount)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {schoolTransactions.length > 4 && !showAllTx && (
              <div className="relative -mt-20 pt-16 pb-2 flex justify-center tx-fade-mask">
                <button
                  type="button"
                  onClick={() => setShowAllTx(true)}
                  className="press-scale liquid-glass-pill px-5 py-2 text-xs font-bold text-[var(--text-primary)]"
                >
                  Show All ({schoolTransactions.length})
                </button>
              </div>
            )}

            {schoolTransactions.length > 4 && showAllTx && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllTx(false)}
                  className="press-scale liquid-glass-pill px-5 py-2 text-xs font-bold text-[var(--text-primary)]"
                >
                  Show Less
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* STEP 1 MODAL: Outstanding School Balance -> Transfer to Cash */}
      {restartStep === 'transfer' && (
        <div
          onClick={() => setRestartStep(null)}
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center px-5 animate-slide-up"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm liquid-glass-card p-6 space-y-4 border border-white/20 shadow-2xl text-center"
          >
            <div className="flex items-center justify-between">
              <span className="liquid-glass-pill px-3 py-1 text-[11px] font-bold text-amber-400">
                🎓 End of Week Summary
              </span>
              <button
                type="button"
                onClick={() => setRestartStep(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)]"
              >
                ✕
              </button>
            </div>

            <div className="py-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Outstanding School Balance
              </p>
              <div className="text-4xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1.5">
                {formatMoney(Math.max(0, schoolBalance))}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-2">
                {schoolBalance > 0
                  ? 'Move your leftover school money into your Cash wallet before setting this week’s budget.'
                  : 'No leftover school balance to transfer.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewBudgetStr('');
                setRestartStep('budget');
              }}
              className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#10B981] hover:bg-emerald-600 shadow-lg shadow-emerald-500/20"
            >
              {schoolBalance > 0
                ? `Transfer ${formatMoney(schoolBalance)} to Cash`
                : 'Transfer to Cash'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 MODAL: Restart Amount (New Weekly School Budget) */}
      {restartStep === 'budget' && (
        <div
          onClick={() => setRestartStep(null)}
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center px-5 animate-slide-up"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm liquid-glass-card p-6 space-y-4 border border-white/20 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  Restart School Budget
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Set budget for {manilaInfo.weekRangeLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestartStep(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)]"
              >
                ✕
              </button>
            </div>

            {/* Quick Presets (e.g., 2k or 3k) */}
            <div className="grid grid-cols-3 gap-2">
              {[1500, 2000, 3000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNewBudgetStr(String(preset))}
                  className={`press-scale py-2 rounded-full text-xs font-extrabold transition-all ${
                    Number(newBudgetStr) === preset
                      ? 'bg-white text-[#09090B]'
                      : 'liquid-glass-pill text-[var(--text-primary)]'
                  }`}
                >
                  {formatMoney(preset)}
                </button>
              ))}
            </div>

            <div className="liquid-glass-pill px-4 py-3 flex items-center gap-2">
              <span className="text-lg font-extrabold text-[var(--text-muted)]">
                ₱
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                autoFocus
                value={newBudgetStr}
                onChange={(e) => setNewBudgetStr(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirmNewBudget();
                  }
                }}
                placeholder="2000.00"
                className="w-full bg-transparent text-xl font-extrabold tabular-nums text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleConfirmNewBudget}
              className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm bg-white text-[#09090B] shadow-lg"
            >
              Set School Budget
            </button>
          </div>
        </div>
      )}
    </>
  );
}