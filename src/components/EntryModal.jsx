import React, { useEffect, useState } from 'react';
import { PRIMARY_CATEGORIES, formatMoney } from '../utils/finance';

const ADD_SOURCES = [
  { id: 'Baon', label: 'Baon', icon: '🎒' },
  { id: 'Tito Gani', label: 'Tito Gani', icon: '💵' },
  { id: 'Custom', label: 'Custom', icon: '📝' },
];

export default function EntryModal({
  isOpen,
  mode = 'deduct', // 'add' | 'deduct' | 'transfer'
  onClose,
  collections = [],
  initialCollectionId,
  onSubmitEntry,
  onToast,
}) {
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [targetCollectionId, setTargetCollectionId] = useState('');
  const [amountStr, setAmountStr] = useState('0');
  const [deductCategory, setDeductCategory] = useState('Food');
  const [customDeductReason, setCustomDeductReason] = useState('');
  const [addSource, setAddSource] = useState('Baon');
  const [customAddSource, setCustomAddSource] = useState('');
  const [isUtang, setIsUtang] = useState(false);
  const [utangPersons, setUtangPersons] = useState([{ name: '', amount: '' }]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaultFrom =
      initialCollectionId && collections.some((c) => c.id === initialCollectionId)
        ? initialCollectionId
        : collections[0]?.id || '';
    const defaultTo =
      collections.find((c) => c.id !== defaultFrom)?.id || collections[0]?.id || '';

    setSelectedCollectionId(defaultFrom);
    setTargetCollectionId(defaultTo);
    setAmountStr('0');
    setDeductCategory('Food');
    setCustomDeductReason('');
    setAddSource('Baon');
    setCustomAddSource('');
    setIsUtang(false);
    setUtangPersons([{ name: '', amount: '' }]);
    setNote('');
  }, [isOpen, mode, initialCollectionId, collections]);

  const numericAmount = parseFloat(amountStr) || 0;
  const hasValidAmount = numericAmount > 0;

  // Auto-close Utang split if user erases amount back to 0 (must stay above early return)
  useEffect(() => {
    if (!hasValidAmount && isUtang) {
      setIsUtang(false);
    }
  }, [hasValidAmount, isUtang]);

  if (!isOpen) return null;

  const pressKey = (digit) => {
    setAmountStr((prev) => {
      if (digit === '.') {
        return prev.includes('.') ? prev : `${prev}.`;
      }
      if (prev.includes('.')) {
        const decimals = prev.split('.')[1];
        if (decimals.length >= 2) return prev;
      }
      if (prev.replace('.', '').length >= 9) return prev;
      return prev === '0' ? digit : `${prev}${digit}`;
    });
  };

  const pressBackspace = () => {
    setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const totalUtangAllocated = utangPersons.reduce(
    (sum, p) => sum + (parseFloat(p.amount) || 0),
    0
  );
  const remainingFromTotal = Math.max(
    0,
    Number((numericAmount - totalUtangAllocated).toFixed(2))
  );

  const handleUtangAmountChange = (idx, rawVal) => {
    if (rawVal === '') {
      setUtangPersons((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, amount: '' } : item))
      );
      return;
    }

    const parsed = parseFloat(rawVal);
    if (Number.isNaN(parsed) || parsed < 0) return;

    const otherSum = utangPersons.reduce(
      (sum, p, i) => (i === idx ? sum : sum + (parseFloat(p.amount) || 0)),
      0
    );
    const maxAllowedForRow = Math.max(
      0,
      Number((numericAmount - otherSum).toFixed(2))
    );

    if (parsed > maxAllowedForRow) {
      onToast?.(
        `Utang split cannot exceed ${formatMoney(numericAmount)}`,
        'rose'
      );
      setUtangPersons((prev) =>
        prev.map((item, i) =>
          i === idx ? { ...item, amount: String(maxAllowedForRow) } : item
        )
      );
      return;
    }

    setUtangPersons((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, amount: rawVal } : item))
    );
  };

  const parts = amountStr.split('.');
  const intFormatted = Number(parts[0] || '0').toLocaleString('en-US');
  const displayAmount = parts.length > 1 ? `${intFormatted}.${parts[1]}` : intFormatted;

  const handleConfirm = () => {
    const rawAmount = parseFloat(amountStr);
    if (!rawAmount || rawAmount <= 0) {
      onToast?.('Enter an amount greater than ₱0', 'rose');
      return;
    }

    if (!selectedCollectionId) {
      onToast?.('Please select a collection', 'rose');
      return;
    }

    if (mode === 'transfer') {
      if (!targetCollectionId || targetCollectionId === selectedCollectionId) {
        onToast?.('Select a different destination collection', 'rose');
        return;
      }
      onSubmitEntry?.({
        actionType: 'transfer',
        amount: Number(rawAmount.toFixed(2)),
        collectionId: selectedCollectionId,
        targetCollectionId,
        category: 'Transfer',
        note: note.trim(),
      });
      return;
    }

    if (mode === 'add') {
      const finalSource =
        addSource === 'Custom'
          ? customAddSource.trim() || 'Custom Income'
          : addSource;

      onSubmitEntry?.({
        actionType: 'add',
        amount: Number(rawAmount.toFixed(2)),
        collectionId: selectedCollectionId,
        category: finalSource,
        note: note.trim(),
      });
      return;
    }

    // mode === 'deduct'
    const finalReason =
      deductCategory === 'Others'
        ? customDeductReason.trim() || 'Others'
        : deductCategory;

    let validUtangs = [];
    if (isUtang) {
      validUtangs = utangPersons
        .map((p) => ({
          name: p.name.trim(),
          amount: parseFloat(p.amount),
        }))
        .filter((p) => p.name && p.amount > 0);

      if (validUtangs.length === 0) {
        onToast?.('Enter at least one person & amount for Utang', 'rose');
        return;
      }

      const utangSum = validUtangs.reduce((sum, p) => sum + p.amount, 0);
      if (utangSum > Number(rawAmount.toFixed(2)) + 0.001) {
        onToast?.(
          `Total Utang (${formatMoney(utangSum)}) cannot exceed ${formatMoney(rawAmount)}`,
          'rose'
        );
        return;
      }
    }

    onSubmitEntry?.({
      actionType: 'deduct',
      amount: Number(rawAmount.toFixed(2)),
      collectionId: selectedCollectionId,
      category: finalReason,
      note: note.trim(),
      isUtang,
      utangPersons: validUtangs,
    });
  };

  const titleText =
    mode === 'add'
      ? 'Add Funds'
      : mode === 'transfer'
      ? 'Transfer Funds'
      : 'Deduct Funds';

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-30 bg-black/60 backdrop-blur-xs flex flex-col justify-end pt-10"
    >
      <section
        onClick={(e) => e.stopPropagation()}
        className="ambient-canvas relative w-full max-h-full rounded-t-[36px] border-t-2 border-white/30 dark:border-white/20 bg-[var(--bg-page)] shadow-[0_-20px_60px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden animate-slide-up"
      >
        <div className="ambient-blotch-mid" />

        {/* Distinct Panel Grab Handle + Header */}
        <div className="relative z-10 shrink-0 px-5 pt-3 pb-3 border-b border-black/5 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] backdrop-blur-md">
          <div className="w-11 h-1.5 rounded-full bg-slate-400/50 dark:bg-white/25 mx-auto mb-3" />

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="press-scale liquid-glass-pill w-10 h-10 flex items-center justify-center text-[var(--text-primary)]"
            >
              ✕
            </button>

            <h2 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
              {titleText}
            </h2>

            <div className="w-10" />
          </div>
        </div>

        {/* Scrollable Panel Body */}
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-5 pt-4 pb-6 flex flex-col gap-3.5">
          {/* Collection Picker */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              {mode === 'transfer' ? 'From Collection' : 'Select Collection'}
            </label>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {collections.map((col) => {
                const isSelected = col.id === selectedCollectionId;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => {
                      setSelectedCollectionId(col.id);
                      if (mode === 'transfer' && col.id === targetCollectionId) {
                        const next = collections.find((c) => c.id !== col.id);
                        if (next) setTargetCollectionId(next.id);
                      }
                    }}
                    className={`press-scale shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B] shadow-md'
                        : 'liquid-glass-pill text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: col.color }}
                    />
                    <span>{col.name}</span>
                    <span className="opacity-70 tabular-nums">
                      {formatMoney(col.balance)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Destination Collection Picker (Transfer mode) */}
          {mode === 'transfer' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                To Collection
              </label>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {collections
                  .filter((c) => c.id !== selectedCollectionId)
                  .map((col) => {
                    const isSelected = col.id === targetCollectionId;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setTargetCollectionId(col.id)}
                        className={`press-scale shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                          isSelected
                            ? 'bg-sky-500 text-white shadow-md'
                            : 'liquid-glass-pill text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: col.color }}
                        />
                        <span>{col.name}</span>
                        <span className="opacity-75 tabular-nums">
                          {formatMoney(col.balance)}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Amount Readout */}
          <div className="liquid-glass-pill py-4 px-5 text-center">
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="text-2xl font-bold text-[var(--text-muted)]">₱</span>
              <span className="text-[40px] leading-none font-extrabold tracking-tight tabular-nums text-[var(--text-primary)]">
                {displayAmount}
              </span>
            </div>
          </div>

          {/* ADD MODE: Source Picker (Baon, Tito Gani, Custom) */}
          {mode === 'add' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Source
              </label>
              <div className="grid grid-cols-3 gap-2">
                {ADD_SOURCES.map((src) => {
                  const isSelected = addSource === src.id;
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setAddSource(src.id)}
                      className={`press-scale py-2.5 px-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                        isSelected
                          ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B] shadow-md'
                          : 'liquid-glass-pill text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{src.icon}</span>
                      <span className="truncate">{src.label}</span>
                    </button>
                  );
                })}
              </div>

              {addSource === 'Custom' && (
                <input
                  type="text"
                  value={customAddSource}
                  onChange={(e) => setCustomAddSource(e.target.value)}
                  placeholder="Enter custom source..."
                  className="mt-2.5 w-full px-4 py-2.5 rounded-full text-xs font-medium liquid-glass-pill text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                />
              )}
            </div>
          )}

          {/* DEDUCT MODE: Reason + Multi-Selectable Utang */}
          {mode === 'deduct' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Reason
                </span>
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {isUtang ? `${deductCategory} + Utang` : deductCategory}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {PRIMARY_CATEGORIES.map((cat) => {
                  const isSelected = deductCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setDeductCategory(cat.id)}
                      className={`press-scale flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B] border-transparent shadow-md'
                          : 'liquid-glass-card text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="text-base leading-none mb-1">{cat.icon}</span>
                      <span className="text-[11px] font-semibold truncate max-w-full">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={!hasValidAmount}
                  onClick={() => {
                    if (!hasValidAmount) return;
                    setIsUtang((v) => !v);
                  }}
                  className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl border transition-all ${
                    !hasValidAmount
                      ? 'liquid-glass-card text-[var(--text-muted)] opacity-40 cursor-not-allowed'
                      : isUtang
                      ? 'press-scale bg-amber-500 text-white border-amber-400 shadow-md'
                      : 'press-scale liquid-glass-card text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-base leading-none mb-1">🤝</span>
                  <span className="text-[11px] font-bold">Utang</span>
                </button>
              </div>

              {deductCategory === 'Others' && (
                <input
                  type="text"
                  value={customDeductReason}
                  onChange={(e) => setCustomDeductReason(e.target.value)}
                  placeholder="Enter custom reason..."
                  className="mt-2.5 w-full px-4 py-2.5 rounded-full text-xs font-medium liquid-glass-pill text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                />
              )}

              {isUtang && hasValidAmount && (
                <div className="mt-2.5 p-3 rounded-2xl liquid-glass-card border border-amber-400/40 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-500">
                    <span>🤝 Utang Split</span>
                    <button
                      type="button"
                      disabled={remainingFromTotal <= 0}
                      onClick={() =>
                        setUtangPersons((prev) => [...prev, { name: '', amount: '' }])
                      }
                      className="px-2.5 py-1 rounded-full bg-amber-500/15 text-[11px] disabled:opacity-40"
                    >
                      + Add Person
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)] px-1">
                    <span>
                      Utang: {formatMoney(totalUtangAllocated)} / {formatMoney(numericAmount)}
                    </span>
                    <span>Your share: {formatMoney(remainingFromTotal)}</span>
                  </div>

                  {utangPersons.map((p, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) =>
                          setUtangPersons((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Person name"
                        className="flex-1 min-w-0 px-3 py-2 rounded-full text-xs liquid-glass-pill text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={numericAmount}
                        value={p.amount}
                        onChange={(e) => handleUtangAmountChange(idx, e.target.value)}
                        placeholder="₱0.00"
                        className="w-24 px-3 py-2 rounded-full text-xs font-bold tabular-nums liquid-glass-pill text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                      />
                      {utangPersons.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setUtangPersons((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-[var(--text-muted)] px-1"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => pressKey(key)}
                className="press-scale liquid-glass-pill py-2.5 text-lg font-bold text-[var(--text-primary)]"
              >
                {key}
              </button>
            ))}
            <button
              type="button"
              onClick={pressBackspace}
              aria-label="Backspace"
              className="press-scale liquid-glass-pill py-2.5 text-base font-bold text-[var(--text-muted)] flex items-center justify-center"
            >
              ⌫
            </button>
          </div>

          {/* Notes (Label Outside Box) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a note..."
              className="w-full min-h-[88px] px-4 py-3 rounded-3xl text-sm font-medium leading-relaxed liquid-glass-card text-[var(--text-primary)] placeholder-[var(--text-muted)] resize-none focus:outline-none"
            />
          </div>

          {/* Confirm CTA */}
          <div className="pt-2">
            {mode === 'add' && (
              <button
                type="button"
                onClick={handleConfirm}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#10B981] hover:bg-emerald-600 shadow-lg shadow-emerald-500/25"
              >
                + Confirm Add
              </button>
            )}

            {mode === 'deduct' && (
              <button
                type="button"
                onClick={handleConfirm}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#F43F5E] hover:bg-rose-600 shadow-lg shadow-rose-500/25"
              >
                − Confirm Deduct
              </button>
            )}

            {mode === 'transfer' && (
              <button
                type="button"
                onClick={handleConfirm}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-sky-500 hover:bg-sky-600 shadow-lg shadow-sky-500/25"
              >
                🔁 Confirm Transfer
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}