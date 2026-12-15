import React, { useMemo, useState } from 'react';
import {
  formatMoney,
  getCategoryEmoji,
  getCollectionEmoji,
  getReferenceWeekBounds,
} from '../utils/finance';
import UtangSection from '../components/UtangSection';

export default function HomePage({
  netWorth,
  monthlyNet,
  collections,
  utangs,
  transactions,
  dataLoaded,
  weekOffset,
  setWeekOffset,
  onReorderCollections,
  onOpenEditCollection,
  onOpenNewCollection,
  onOpenEntry,
  onSelectTx,
  onSelectUtang,
}) {
  const [showAllTx, setShowAllTx] = useState(false);
  const [activeCollectionMenuId, setActiveCollectionMenuId] = useState(null);
  const [draggedColId, setDraggedColId] = useState(null);
  const [dragOverColId, setDragOverColId] = useState(null);

  const homeCollections = useMemo(
    () =>
      collections.filter(
        (c) => c.id !== 'col_school' && c.name?.trim().toLowerCase() !== 'school'
      ),
    [collections]
  );

  const weekBounds = useMemo(
    () => getReferenceWeekBounds(weekOffset),
    [weekOffset]
  );

  const weeklyTransactions = useMemo(() => {
    return [...transactions]
      .filter((tx) => {
        const isSchoolOnly =
          tx.scope === 'school' ||
          tx.collectionId === 'col_school' ||
          tx.targetCollectionId === 'col_school';
        if (isSchoolOnly) return false;
        const d = new Date(tx.date);
        return d >= weekBounds.start && d <= weekBounds.end;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, weekBounds]);

  const displayedTransactions = showAllTx
    ? weeklyTransactions
    : weeklyTransactions.slice(0, 4);

  const groupedTransactions = useMemo(() => {
    const groups = [];
    const map = new Map();
    displayedTransactions.forEach((tx) => {
      const d = new Date(tx.date);
      const dayKey = d
        .toLocaleDateString('en-US', {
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

  return (
    <>
      {/* Hero: Total Net Worth + Monthly Cashflow Tracker */}
      <section className="py-2 text-center">
        <div
          className={`text-[44px] leading-tight font-extrabold tracking-tight tabular-nums ${
            netWorth < 0 ? 'text-[#F43F5E]' : 'text-[var(--text-primary)]'
          }`}
        >
          {formatMoney(netWorth)}
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)] mt-1.5">
          Total Net Worth
        </p>

        {/* Monthly Expenditure / Gain Indicator */}
        <div className="mt-3 flex justify-center">
          <div
            className={`liquid-glass-pill px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-extrabold tabular-nums ${
              monthlyNet < 0
                ? 'text-[#F43F5E]'
                : monthlyNet > 0
                ? 'text-[#10B981]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            <span className="text-[11px] leading-none">
              {monthlyNet < 0 ? '▼' : monthlyNet > 0 ? '▲' : '•'}
            </span>
            <span>{formatMoney(Math.abs(monthlyNet))}</span>
            <span className="text-[10px] font-semibold opacity-75 ml-0.5">
              This Month
            </span>
          </div>
        </div>
      </section>

      {/* Collections Grid */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Collections
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveCollectionMenuId(null);
              onOpenNewCollection();
            }}
            className="press-scale inline-flex items-center gap-1 text-xs font-extrabold text-[#00E5FF] hover:opacity-85 transition-opacity"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            +
          </span>
            
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {homeCollections.map((col) => {
            const isMenuOpen = activeCollectionMenuId === col.id;
            const isDragging = draggedColId === col.id;
            const isDragTarget =
              dragOverColId === col.id && draggedColId && draggedColId !== col.id;

            return (
              <div
                key={col.id}
                data-col-id={col.id}
                draggable={!isMenuOpen}
                onDragStart={(e) => {
                  setDraggedColId(col.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', col.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedColId && draggedColId !== col.id) {
                    setDragOverColId(col.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColId === col.id) setDragOverColId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId =
                    draggedColId || e.dataTransfer.getData('text/plain');
                  onReorderCollections(sourceId, col.id);
                  setDraggedColId(null);
                  setDragOverColId(null);
                }}
                onDragEnd={() => {
                  setDraggedColId(null);
                  setDragOverColId(null);
                }}
                onTouchStart={() => {
                  if (!isMenuOpen) setDraggedColId(col.id);
                }}
                onTouchMove={(e) => {
                  if (!draggedColId) return;
                  const pt = e.touches[0];
                  const el = document.elementFromPoint(pt.clientX, pt.clientY);
                  const targetPill = el?.closest('[data-col-id]');
                  const targetId = targetPill?.getAttribute('data-col-id');
                  if (targetId && targetId !== draggedColId) {
                    setDragOverColId(targetId);
                  } else {
                    setDragOverColId(null);
                  }
                }}
                onTouchEnd={() => {
                  if (
                    draggedColId &&
                    dragOverColId &&
                    draggedColId !== dragOverColId
                  ) {
                    onReorderCollections(draggedColId, dragOverColId);
                  }
                  setDraggedColId(null);
                  setDragOverColId(null);
                }}
                onClick={() => {
                  setActiveCollectionMenuId((prev) =>
                    prev === col.id ? null : col.id
                  );
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveCollectionMenuId((prev) =>
                      prev === col.id ? null : col.id
                    );
                  }
                }}
                className={`liquid-glass-pill w-full px-3 py-3 text-left flex items-center gap-2.5 min-h-[68px] cursor-grab active:cursor-grabbing select-none transition-all ${
                  isDragging
                    ? 'opacity-55 scale-95'
                    : isDragTarget
                    ? 'ring-2 ring-emerald-400 scale-[1.02]'
                    : isMenuOpen
                    ? 'ring-2 ring-white/35'
                    : 'press-scale'
                }`}
              >
                {/* Left Emoji Circle */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveCollectionMenuId((prev) =>
                      prev === col.id ? null : col.id
                    );
                  }}
                  aria-label={col.name}
                  className="press-scale w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-base shrink-0"
                  style={{ borderColor: col.color }}
                >
                  {getCollectionEmoji(col)}
                </button>

                {/* Right Side: 4 Action Buttons OR Name + Balance */}
                {isMenuOpen ? (
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-1 animate-slide-up">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCollectionMenuId(null);
                        onOpenEditCollection(col);
                      }}
                      aria-label={`Edit ${col.name}`}
                      className="press-scale w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 flex items-center justify-center text-[11px] shrink-0"
                    >
                      ✏️
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCollectionMenuId(null);
                        onOpenEntry('add', col.id);
                      }}
                      aria-label={`Add to ${col.name}`}
                      className="press-scale w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#10B981] flex items-center justify-center text-xs font-extrabold shrink-0"
                    >
                      ＋
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCollectionMenuId(null);
                        onOpenEntry('deduct', col.id);
                      }}
                      aria-label={`Deduct from ${col.name}`}
                      className="press-scale w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#F43F5E]/20 border border-[#F43F5E]/50 text-[#F43F5E] flex items-center justify-center text-xs font-extrabold shrink-0"
                    >
                      −
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCollectionMenuId(null);
                        onOpenEntry('transfer', col.id);
                      }}
                      aria-label={`Transfer from ${col.name}`}
                      className="press-scale w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300 flex items-center justify-center text-[11px] shrink-0"
                    >
                      🔁
                    </button>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {col.name}
                    </div>
                    <div
                      className={`text-sm font-extrabold tabular-nums mt-0.5 truncate ${
                        Number(col.balance) < 0
                          ? 'text-[#F43F5E]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {formatMoney(col.balance)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Recent Transactions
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
            {dataLoaded
              ? `No transactions recorded for ${weekBounds.rangeLabel}.`
              : 'Loading transactions...'}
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
                              {col ? col.name : 'Wallet'}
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

            {weeklyTransactions.length > 4 && !showAllTx && (
              <div className="relative -mt-20 pt-16 pb-2 flex justify-center tx-fade-mask">
                <button
                  type="button"
                  onClick={() => setShowAllTx(true)}
                  className="press-scale liquid-glass-pill px-5 py-2 text-xs font-bold text-[var(--text-primary)]"
                >
                  Show All ({weeklyTransactions.length})
                </button>
              </div>
            )}

            {weeklyTransactions.length > 4 && showAllTx && (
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

      {/* Utangs Section */}
      <UtangSection utangs={utangs} onSelectUtang={onSelectUtang} />
    </>
  );
}