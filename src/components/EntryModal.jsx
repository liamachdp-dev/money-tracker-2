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
  isSchoolContext = false,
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
  const [coinChangeModalOpen, setCoinChangeModalOpen] = useState(false);
  const [itemPriceStr, setItemPriceStr] = useState('');
  const [coinChangeStr, setCoinChangeStr] = useState('');
  const [coinsAmountStr, setCoinsAmountStr] = useState('');
  const [selectedCoinPreset, setSelectedCoinPreset] = useState(null);
  const coinsInputRef = React.useRef(null);

  // Put 'School' collection first in EntryModal only
  const orderedCollections = React.useMemo(() => {
    const schoolCol = collections.find(
      (c) => c.id === 'col_school' || c.name?.trim().toLowerCase() === 'school'
    );
    const others = collections.filter((c) => c.id !== schoolCol?.id);
    return schoolCol ? [schoolCol, ...others] : others;
  }, [collections]);

  useEffect(() => {
    if (!isOpen) return;
    const defaultFrom =
      initialCollectionId &&
      orderedCollections.some((c) => c.id === initialCollectionId)
        ? initialCollectionId
        : orderedCollections[0]?.id || '';
    const defaultTo =
      orderedCollections.find((c) => c.id !== defaultFrom)?.id ||
      orderedCollections[0]?.id ||
      '';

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
    setCoinChangeModalOpen(false);
    setItemPriceStr('');
    setCoinChangeStr('');
    setCoinsAmountStr('');
    setSelectedCoinPreset(null);
  }, [isOpen, mode, initialCollectionId, orderedCollections]);

  const numericAmount = parseFloat(amountStr) || 0;
  const hasValidAmount = numericAmount > 0;

  // Auto-close Utang split if user erases amount back to 0 (must stay above early return)
  useEffect(() => {
    if (!hasValidAmount && isUtang) {
      setIsUtang(false);
    }
  }, [hasValidAmount, isUtang]);

  if (!isOpen) return null;

  const activeCollection = collections.find((c) => c.id === selectedCollectionId);
  const isCoinsSelected =
    activeCollection?.name?.trim().toLowerCase() === 'coins';

  const COIN_SCHOOL_PRESETS = [12, 17, 13, 19, 40];

  const handleCoinsDeductConfirm = () => {
    const val = parseFloat(coinsAmountStr);
    if (!val || val <= 0) {
      onToast?.('Enter a valid coin deduction amount', 'rose');
      return;
    }
    onSubmitEntry?.({
      actionType: 'deduct',
      amount: Number(val.toFixed(2)),
      amountPaid: Number(val.toFixed(2)),
      coinChange: 0,
      billChangeTargetId: selectedCollectionId,
      collectionId: selectedCollectionId,
      category: 'School',
      note: '',
      isUtang: false,
      utangPersons: [],
      isSchoolContext: true,
    });
  };

  const handleCoinsAddConfirm = () => {
    const val = parseFloat(coinsAmountStr);
    if (!val || val <= 0) {
      onToast?.('Enter a valid amount to add to Coins', 'rose');
      return;
    }
    onSubmitEntry?.({
      actionType: 'add',
      amount: Number(val.toFixed(2)),
      collectionId: selectedCollectionId,
      category: 'Coins',
      note: '',
      isSchoolContext,
    });
  };

  if (isCoinsSelected && (mode === 'deduct' || mode === 'add')) {
    return (
      <div
        onClick={onClose}
        className="absolute inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center px-5 animate-slide-up"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm liquid-glass-card p-6 space-y-5 border border-amber-400/35 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-base">
                🪙
              </span>
              <div>
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  {mode === 'deduct' ? 'Deduct from Coins' : 'Add to Coins'}
                </h3>
                <p className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                  Balance: {formatMoney(activeCollection?.balance || 0)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Coins Modal"
              className="press-scale liquid-glass-pill w-8 h-8 flex items-center justify-center text-xs text-[var(--text-muted)]"
            >
              ✕
            </button>
          </div>

          {mode === 'deduct' ? (
            <>
              {/* School Label + Preset Buttons */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                    🎓 School
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Select fare / amount
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {COIN_SCHOOL_PRESETS.map((preset) => {
                    const isSelected = selectedCoinPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSelectedCoinPreset(preset);
                          setCoinsAmountStr(String(preset));
                        }}
                        className={`press-scale py-3 rounded-2xl text-sm font-extrabold tabular-nums transition-all ${
                          isSelected
                            ? 'bg-white text-[#09090B] shadow-md ring-2 ring-amber-400'
                            : 'liquid-glass-pill text-[var(--text-primary)]'
                        }`}
                      >
                        ₱{preset}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCoinPreset('custom');
                      setCoinsAmountStr('');
                      setTimeout(() => coinsInputRef.current?.focus(), 20);
                    }}
                    className={`press-scale py-3 rounded-2xl text-xs font-extrabold transition-all ${
                      selectedCoinPreset === 'custom'
                        ? 'bg-amber-400 text-[#09090B] shadow-md'
                        : 'liquid-glass-pill text-amber-400'
                    }`}
                  >
                    Custom
                  </button>
                </div>
              </div>

              {/* Bottom Amount Text Box */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Deduction Amount
                </label>
                <div className="liquid-glass-pill px-4 py-3 flex items-center gap-2">
                  <span className="text-lg font-extrabold text-[var(--text-muted)]">
                    ₱
                  </span>
                  <input
                    ref={coinsInputRef}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={coinsAmountStr}
                    onChange={(e) => {
                      setCoinsAmountStr(e.target.value);
                      if (selectedCoinPreset !== 'custom') {
                        setSelectedCoinPreset('custom');
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCoinsDeductConfirm();
                      }
                    }}
                    placeholder="0.00"
                    className="w-full bg-transparent text-xl font-extrabold tabular-nums text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleCoinsDeductConfirm}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#F43F5E] hover:bg-rose-600 shadow-lg shadow-rose-500/25"
              >
                Confirm Deduction
              </button>
            </>
          ) : (
            <>
              {/* Add to Coins Text Field */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Amount to Add
                </label>
                <div className="liquid-glass-pill px-4 py-3 flex items-center gap-2">
                  <span className="text-lg font-extrabold text-[var(--text-muted)]">
                    ₱
                  </span>
                  <input
                    ref={coinsInputRef}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    autoFocus
                    value={coinsAmountStr}
                    onChange={(e) => setCoinsAmountStr(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCoinsAddConfirm();
                      }
                    }}
                    placeholder="0.00"
                    className="w-full bg-transparent text-xl font-extrabold tabular-nums text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleCoinsAddConfirm}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#10B981] hover:bg-emerald-600 shadow-lg shadow-emerald-500/25"
              >
                + Add to Coins
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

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

  const finalizeDeduct = ({
    itemPrice = numericAmount,
    amountPaid = numericAmount,
    coinChangeAmount = 0,
  } = {}) => {
    const cleanPrice = Number((Number(itemPrice) || numericAmount).toFixed(2));
    const cleanPaid = Number((Number(amountPaid) || numericAmount).toFixed(2));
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
    }

    setCoinChangeModalOpen(false);
    setItemPriceStr('');
    setCoinChangeStr('');

    onSubmitEntry?.({
      actionType: 'deduct',
      amount: cleanPrice,
      amountPaid: cleanPaid,
      coinChange: Number((Number(coinChangeAmount) || 0).toFixed(2)),
      billChangeTargetId: selectedCollectionId,
      collectionId: selectedCollectionId,
      category: finalReason,
      note: note.trim(),
      isUtang,
      utangPersons: validUtangs,
      isSchoolContext,
    });
  };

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
        isSchoolContext,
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
        isSchoolContext,
      });
      return;
    }

    // Skip Payment & Change modal when deducting directly from the Coins collection
    const selectedCol = collections.find((c) => c.id === selectedCollectionId);
    const isCoinsCollection =
      selectedCol?.name?.trim().toLowerCase() === 'coins';

    if (isCoinsCollection) {
      finalizeDeduct({
        itemPrice: rawAmount,
        amountPaid: rawAmount,
        coinChangeAmount: 0,
      });
      return;
    }

    // Open Payment & Change modal for all other collections
    setItemPriceStr('');
    setCoinChangeStr('');
    setCoinChangeModalOpen(true);
  };

  const selectedSourceCol = collections.find((c) => c.id === selectedCollectionId);
  const sourceColName = selectedSourceCol?.name || 'Original Collection';

  const parsedItemPrice =
    itemPriceStr.trim() === ''
      ? numericAmount
      : Math.max(0, parseFloat(itemPriceStr) || 0);
  const totalChangeAmount = Math.max(
    0,
    Number((numericAmount - parsedItemPrice).toFixed(2))
  );
  const parsedCoinChange = Math.max(0, parseFloat(coinChangeStr) || 0);
  const remainingBillChange = Math.max(
    0,
    Number((totalChangeAmount - parsedCoinChange).toFixed(2))
  );

  const handleConfirmPaymentAndChange = () => {
    if (parsedItemPrice <= 0) {
      onToast?.('Item price must be greater than ₱0', 'rose');
      return;
    }

    if (parsedItemPrice > numericAmount) {
      onToast?.(
        `Price cannot exceed amount paid (${formatMoney(numericAmount)})`,
        'rose'
      );
      return;
    }

    if (parsedCoinChange > totalChangeAmount) {
      onToast?.(
        `Coins cannot exceed total change (${formatMoney(totalChangeAmount)})`,
        'rose'
      );
      return;
    }

    finalizeDeduct({
      itemPrice: parsedItemPrice,
      amountPaid: numericAmount,
      coinChangeAmount: parsedCoinChange,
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
      style={{ paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 3.25rem) + 1rem)' }}
      className="absolute inset-0 z-30 bg-black/60 backdrop-blur-xs flex flex-col justify-end"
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
        <div
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto px-5 pt-4 flex flex-col gap-3.5"
        >
          {/* Collection Picker */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              {mode === 'transfer' ? 'From Collection' : 'Select Collection'}
            </label>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {orderedCollections.map((col) => {
                const isSelected = col.id === selectedCollectionId;
                const isSchool =
                  col.id === 'col_school' ||
                  col.name?.trim().toLowerCase() === 'school';

                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => {
                      setSelectedCollectionId(col.id);
                      if (mode === 'transfer' && col.id === targetCollectionId) {
                        const next = orderedCollections.find(
                          (c) => c.id !== col.id
                        );
                        if (next) setTargetCollectionId(next.id);
                      }
                    }}
                    className={`press-scale shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-white text-[#09090B] ring-2 ring-white shadow-lg'
                        : isSchool
                        ? 'bg-white/90 text-[#09090B] border border-white shadow-md'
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
                {orderedCollections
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

        {/* Payment & Change Modal (Triggered on Confirm Deduct for non-Coins collections) */}
        {coinChangeModalOpen && (
          <div
            onClick={() => setCoinChangeModalOpen(false)}
            className="absolute inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center px-5 animate-slide-up"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm liquid-glass-card p-6 space-y-4 border border-amber-400/35 shadow-2xl max-h-[88dvh] overflow-y-auto no-scrollbar"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-base">
                    🪙
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                      Payment &amp; Change
                    </h3>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">
                      Amount paid: {formatMoney(numericAmount)} from {sourceColName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCoinChangeModalOpen(false)}
                  aria-label="Close Payment and Change"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>

              {/* One-tap Exact Payment Shortcut */}
              <button
                type="button"
                onClick={() =>
                  finalizeDeduct({
                    itemPrice: numericAmount,
                    amountPaid: numericAmount,
                    coinChangeAmount: 0,
                  })
                }
                className="press-scale w-full py-3 rounded-full font-extrabold text-xs bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B] shadow-md"
              >
                ✓ Paid Exact Amount ({formatMoney(numericAmount)})
              </button>

              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <span className="flex-1 h-px bg-white/10" />
                <span>or enter item price</span>
                <span className="flex-1 h-px bg-white/10" />
              </div>

              {/* Item Price Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Item Price
                  </label>
                  <span className="text-[11px] font-extrabold text-emerald-400 tabular-nums">
                    Total Change: {formatMoney(totalChangeAmount)}
                  </span>
                </div>
                <div className="liquid-glass-pill px-4 py-2.5 flex items-center gap-2">
                  <span className="text-base font-extrabold text-[var(--text-muted)]">
                    ₱
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max={numericAmount}
                    autoFocus
                    value={itemPriceStr}
                    onChange={(e) => setItemPriceStr(e.target.value)}
                    placeholder={numericAmount.toFixed(2)}
                    className="w-full bg-transparent text-lg font-extrabold tabular-nums text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Coin Change Input (Sent to Coins collection; remainder returns to source collection) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Coins Received → Coins
                  </label>
                  <span className="text-[11px] font-extrabold text-amber-400 tabular-nums">
                    + {formatMoney(parsedCoinChange)} to Coins
                  </span>
                </div>
                <div className="liquid-glass-pill px-4 py-2.5 flex items-center gap-2">
                  <span className="text-base font-extrabold text-[var(--text-muted)]">
                    ₱
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max={totalChangeAmount}
                    value={coinChangeStr}
                    onChange={(e) => setCoinChangeStr(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmPaymentAndChange();
                      }
                    }}
                    placeholder="0.00"
                    className="w-full bg-transparent text-lg font-extrabold tabular-nums text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Math Summary */}
              <div className="p-3 rounded-2xl bg-black/20 border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[var(--text-muted)]">
                  <span>Paid from {sourceColName}</span>
                  <span className="font-bold tabular-nums text-[#F43F5E]">
                    −{formatMoney(numericAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--text-muted)]">
                  <span>Change back to {sourceColName}</span>
                  <span className="font-bold tabular-nums text-[#10B981]">
                    +{formatMoney(remainingBillChange)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--text-muted)]">
                  <span>Coins added to Coins</span>
                  <span className="font-bold tabular-nums text-amber-400">
                    +{formatMoney(parsedCoinChange)}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-white/10 flex items-center justify-between font-extrabold text-[var(--text-primary)]">
                  <span>Net {sourceColName} Change</span>
                  <span className="tabular-nums">
                    −{formatMoney(Number((numericAmount - remainingBillChange).toFixed(2)))}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmPaymentAndChange}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#10B981] hover:bg-emerald-600 shadow-lg shadow-emerald-500/20"
              >
                Confirm Deduction
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}