import React, { useEffect, useState } from 'react';
import {
  ADD_SOURCES,
  PRIMARY_CATEGORIES,
  formatMoney,
} from '../utils/finance';

export default function EntryModal({
  isOpen,
  mode = 'deduct', // 'add' | 'deduct' | 'transfer'
  onClose,
  collections,
  initialCollectionId,
  onSubmitEntry,
}) {
  const [selectedCollectionId, setSelectedCollectionId] = useState(
    initialCollectionId || collections[0]?.id || 'col_cash'
  );
  const [targetCollectionId, setTargetCollectionId] = useState(
    collections[1]?.id || collections[0]?.id || 'col_gcash'
  );
  const [amountStr, setAmountStr] = useState('0');
  const [category, setCategory] = useState('Food');
  const [customReason, setCustomReason] = useState('');
  const [addSource, setAddSource] = useState('Baon');
  const [customSource, setCustomSource] = useState('');
  const [isUtang, setIsUtang] = useState(false);
  const [utangPersons, setUtangPersons] = useState([{ name: '', amount: '' }]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaultFrom = initialCollectionId || collections[0]?.id || 'col_cash';
    const defaultTo =
      collections.find((c) => c.id !== defaultFrom)?.id || defaultFrom;

    setSelectedCollectionId(defaultFrom);
    setTargetCollectionId(defaultTo);
    setAmountStr('0');
    setCategory('Food');
    setCustomReason('');
    setAddSource('Baon');
    setCustomSource('');
    setIsUtang(false);
    setUtangPersons([{ name: '', amount: '' }]);
    setNote('');
  }, [isOpen, mode, initialCollectionId, collections]);

  const pressKey = (digit) => {
    setAmountStr((prev) => {
      if (digit === '.') {
        if (prev.includes('.')) return prev;
        return prev + '.';
      }
      if (prev.includes('.')) {
        const decimals = prev.split('.')[1];
        if (decimals.length >= 2) return prev;
      }
      if (prev.replace('.', '').length >= 9) return prev;
      return prev === '0' ? digit : prev + digit;
    });
  };

  const pressBackspace = () => {
    setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag && ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pressKey(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        pressKey('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pressBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parts = amountStr.split('.');
  const intFormatted = Number(parts[0] || '0').toLocaleString('en-US');
  const displayAmount =
    parts.length > 1 ? `${intFormatted}.${parts[1]}` : intFormatted;

  const handleConfirm = () => {
    const rawAmount = parseFloat(amountStr);
    if (!rawAmount || rawAmount <= 0) return;

    let finalCategory = 'Others';
    if (mode === 'transfer') {
      finalCategory = 'Transfer';
    } else if (mode === 'add') {
      finalCategory =
        addSource === 'Custom' ? customSource.trim() || 'Income' : addSource;
    } else {
      finalCategory =
        category === 'Others' ? customReason.trim() || 'Others' : category;
    }

    // Strictly passes exact mode ('add' | 'deduct' | 'transfer')
    onSubmitEntry({
      actionType: mode,
      rawAmount,
      collectionId: selectedCollectionId,
      targetCollectionId:
        mode === 'transfer' ? targetCollectionId : undefined,
      category: finalCategory,
      note: note.trim(),
      isUtang: mode === 'deduct' ? isUtang : false,
      utangPersons: mode === 'deduct' ? utangPersons : [],
    });
  };

  const screenTitle =
    mode === 'add'
      ? 'Add Funds'
      : mode === 'transfer'
      ? 'Transfer Funds'
      : 'Deduct Funds';

  return (
    <section className="absolute inset-0 z-40 liquid-canvas flex flex-col justify-between px-6 pt-6 pb-7 overflow-y-auto no-scrollbar animate-slide-up">
      {/* Top Bar (PHP Only) */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Entry Screen"
          className="press-scale liquid-glass-pill w-9 h-9 flex items-center justify-center text-[var(--text-primary)]"
        >
          ✕
        </button>

        <h2 className="text-base font-bold tracking-tight">{screenTitle}</h2>

        <div className="w-9 h-9" />
      </div>

      {/* Collection Selector(s) */}
      {mode === 'transfer' ? (
        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5 px-1">
              From Collection (Deducts here)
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
                      if (col.id === targetCollectionId) {
                        const alt = collections.find((c) => c.id !== col.id);
                        if (alt) setTargetCollectionId(alt.id);
                      }
                    }}
                    className={`press-scale shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B] shadow-sm'
                        : 'liquid-glass text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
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

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5 px-1">
              To Collection (Adds here)
            </label>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {collections.map((col) => {
                const isSelected = col.id === targetCollectionId;
                const isDisabled = col.id === selectedCollectionId;
                return (
                  <button
                    key={col.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => setTargetCollectionId(col.id)}
                    className={`press-scale shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all ${
                      isDisabled
                        ? 'opacity-35 cursor-not-allowed liquid-glass'
                        : isSelected
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'liquid-glass text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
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
        </div>
      ) : (
        <div className="mt-4">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 px-1">
            {mode === 'deduct'
              ? 'Deduct From Collection'
              : 'Add To Collection'}
          </label>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {collections.map((col) => {
              const isSelected = col.id === selectedCollectionId;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setSelectedCollectionId(col.id)}
                  className={`press-scale shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B] shadow-sm'
                      : 'liquid-glass text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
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
      )}

      {/* Liquid Glass Big Amount Readout */}
      <div className="my-4 py-4 px-4 rounded-[30px] liquid-glass text-center">
        <div className="flex items-baseline justify-center gap-1 overflow-hidden">
          <span className="text-2xl font-bold text-[var(--text-muted)]">₱</span>
          <span className="text-[42px] leading-none font-extrabold tracking-tight tabular-nums">
            {displayAmount}
          </span>
        </div>
      </div>

      {/* Mode-Specific Options */}
      {mode === 'deduct' && (
        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Reason
            </span>
            <span className="text-xs font-semibold">
              {isUtang ? `${category} + Utang` : category}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {PRIMARY_CATEGORIES.map((cat) => {
              const isSelected = cat.id === category;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`press-scale flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl transition-all ${
                    isSelected
                      ? 'bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B] shadow-sm'
                      : 'liquid-glass text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-base leading-none mb-1">{cat.icon}</span>
                  <span className="text-[11px] font-semibold truncate max-w-full">
                    {cat.label}
                  </span>
                </button>
              );
            })}

            {/* Multi-Selectable Utang Pill */}
            <button
              type="button"
              onClick={() => setIsUtang(!isUtang)}
              className={`press-scale flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl transition-all ${
                isUtang
                  ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-400/40'
                  : 'liquid-glass text-[var(--text-primary)]'
              }`}
            >
              <span className="text-base leading-none mb-1">🤝</span>
              <span className="text-[11px] font-bold">Utang</span>
            </button>
          </div>

          {category === 'Others' && (
            <div className="mt-3">
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter custom reason..."
                className="w-full px-4 py-2.5 rounded-full text-sm liquid-glass focus:outline-none"
              />
            </div>
          )}

          {isUtang && (
            <div className="mt-3 p-3.5 rounded-3xl liquid-glass border border-amber-400/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  🤝 Utang Details
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  Who owes you?
                </span>
              </div>

              <div className="space-y-2">
                {utangPersons.map((person, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={person.name}
                      onChange={(e) => {
                        const next = [...utangPersons];
                        next[index].name = e.target.value;
                        setUtangPersons(next);
                      }}
                      placeholder="Name"
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-full text-xs liquid-glass focus:outline-none"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={person.amount}
                      onChange={(e) => {
                        const next = [...utangPersons];
                        next[index].amount = e.target.value;
                        setUtangPersons(next);
                      }}
                      placeholder="Amount"
                      className="w-28 shrink-0 px-3.5 py-2 rounded-full text-xs font-bold tabular-nums liquid-glass focus:outline-none"
                    />
                    {utangPersons.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setUtangPersons(
                            utangPersons.filter((_, i) => i !== index)
                          )
                        }
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)]"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setUtangPersons([...utangPersons, { name: '', amount: '' }])
                }
                className="press-scale w-full py-2 rounded-full text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-dashed border-amber-500/40"
              >
                + Add more persons
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'add' && (
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 px-1">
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
                  className={`press-scale py-2.5 px-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    isSelected
                      ? 'bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B] shadow-sm'
                      : 'liquid-glass text-[var(--text-primary)]'
                  }`}
                >
                  <span>{src.icon}</span>
                  <span className="truncate">{src.label}</span>
                </button>
              );
            })}
          </div>

          {addSource === 'Custom' && (
            <div className="mt-3">
              <input
                type="text"
                value={customSource}
                onChange={(e) => setCustomSource(e.target.value)}
                placeholder="Enter custom source..."
                className="w-full px-4 py-2.5 rounded-full text-sm liquid-glass focus:outline-none"
              />
            </div>
          )}
        </div>
      )}

      {/* Liquid Glass Numeric Keypad */}
      <div className="grid grid-cols-3 gap-2 my-3.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(
          (key) => (
            <button
              key={key}
              type="button"
              onClick={() => (key === '⌫' ? pressBackspace() : pressKey(key))}
              className="press-scale py-2.5 rounded-full text-lg font-semibold liquid-glass text-[var(--text-primary)]"
            >
              {key}
            </button>
          )
        )}
      </div>

      {/* Notes Label Outside + Input Box */}
      <div className="mb-4">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5 px-1">
          Notes (Optional)
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a note..."
          className="w-full px-4 py-2.5 rounded-full text-sm liquid-glass focus:outline-none"
        />
      </div>

      {/* Single Primary Confirm Button matching the chosen screen */}
      {mode === 'deduct' && (
        <button
          type="button"
          onClick={handleConfirm}
          className="press-scale w-full py-3.5 rounded-full font-bold text-base text-white bg-[#F43F5E] shadow-lg shadow-rose-500/25"
        >
          − Confirm Deduct
        </button>
      )}

      {mode === 'add' && (
        <button
          type="button"
          onClick={handleConfirm}
          className="press-scale w-full py-3.5 rounded-full font-bold text-base text-white bg-[#10B981] shadow-lg shadow-emerald-500/25"
        >
          + Confirm Add
        </button>
      )}

      {mode === 'transfer' && (
        <button
          type="button"
          onClick={handleConfirm}
          className="press-scale w-full py-3.5 rounded-full font-bold text-base text-white bg-blue-600 shadow-lg shadow-blue-500/25"
        >
          ⇄ Confirm Transfer
        </button>
      )}
    </section>
  );
}
