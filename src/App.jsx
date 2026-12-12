import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, ensureSignedIn, USER_DOC_ID } from './firebase';
import {
  SWATCH_COLORS,
  formatMoney,
  getCategoryEmoji,
  getReferenceWeekBounds,
} from './utils/finance';
import LoginScreen from './components/LoginScreen';
import UtangSection from './components/UtangSection';
import StatisticsSection from './components/StatisticsSection';
import EntryModal from './components/EntryModal';

const DEFAULT_COLLECTIONS = [
  { id: 'col_cash', name: 'Cash', color: '#10B981', balance: 0 },
  { id: 'col_gcash', name: 'GCash', color: '#007DFE', balance: 0 },
  { id: 'col_maya', name: 'Maya', color: '#00B259', balance: 0 },
];

export default function App() {
  const [totpVerified, setTotpVerified] = useState(
    () => sessionStorage.getItem('liam_totp_verified') === 'true'
  );
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('liam_theme');
    return saved
      ? saved === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Financial State (Synced with Firestore + Offline IndexedDB Cache)
  const [collections, setCollections] = useState(DEFAULT_COLLECTIONS);
  const [transactions, setTransactions] = useState([]);
  const [utangs, setUtangs] = useState([]);

  // UI Navigation & Modal State
  const [showAllCollections, setShowAllCollections] = useState(false);
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0);
  const [showAllTransactions, setShowAllTransactions] = useState(false);

  // '+' Action Menu & Dedicated Entry Screen State
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryMode, setEntryMode] = useState('deduct'); // 'add' | 'deduct' | 'transfer'
  const [entryInitialColId, setEntryInitialColId] = useState('col_cash');

  const [newColModalOpen, setNewColModalOpen] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColBalance, setNewColBalance] = useState('');
  const [newColColor, setNewColColor] = useState(SWATCH_COLORS[3]);

  const [selectedTx, setSelectedTx] = useState(null);
  const [selectedUtang, setSelectedUtang] = useState(null);
  const [resolveTargetColId, setResolveTargetColId] = useState('col_cash');
  const [toast, setToast] = useState(null);

  // Sync light/dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('liam_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Track online/offline status automatically
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Silent background Firebase auth once 6-digit Authenticator code is verified
  useEffect(() => {
    if (!totpVerified) return;
    ensureSignedIn()
      .then(() => setFirebaseReady(true))
      .catch((err) => {
        console.warn('Offline/Background auth notice:', err);
        setFirebaseReady(true);
      });
  }, [totpVerified]);

  // Real-Time Firestore Listener (with offline cache support)
  useEffect(() => {
    if (!totpVerified || !firebaseReady) return;
    const userDocRef = doc(db, 'users', USER_DOC_ID);

    const unsubscribe = onSnapshot(
      userDocRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (Array.isArray(data.collections) && data.collections.length > 0) {
            setCollections(data.collections);
          }
          if (Array.isArray(data.transactions)) {
            setTransactions(data.transactions);
          }
          if (Array.isArray(data.utangs)) {
            setUtangs(data.utangs);
          }
        } else {
          setDoc(userDocRef, {
            collections: DEFAULT_COLLECTIONS,
            transactions: [],
            utangs: [],
          }).catch(() => {});
        }
      },
      (error) => {
        console.warn('Firestore snapshot notice:', error);
      }
    );

    return () => unsubscribe();
  }, [totpVerified, firebaseReady]);

  const showToast = (text, color = 'emerald') => {
    setToast({ text, color });
    setTimeout(() => setToast(null), 2400);
  };

  // Persist changes to Firestore (queues locally if offline)
  const persistState = async (nextCollections, nextTransactions, nextUtangs) => {
    setCollections(nextCollections);
    setTransactions(nextTransactions);
    setUtangs(nextUtangs);

    try {
      const userDocRef = doc(db, 'users', USER_DOC_ID);
      await setDoc(
        userDocRef,
        {
          collections: nextCollections,
          transactions: nextTransactions,
          utangs: nextUtangs,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Queued offline write:', err);
    }
  };

  // Open specific screen from '+' popup menu
  const openActionScreen = (mode, colId = null) => {
    setActionMenuOpen(false);
    setEntryMode(mode);
    setEntryInitialColId(colId || collections[0]?.id || 'col_cash');
    setEntryModalOpen(true);
  };

  // Total Net Worth in PHP
  const totalNetWorthPHP = useMemo(() => {
    return collections.reduce((sum, col) => sum + (Number(col.balance) || 0), 0);
  }, [collections]);

  // Collections visible in 2x2 mode vs Expanded mode
  const displayedCollections = useMemo(() => {
    if (showAllCollections) return collections;
    return collections.slice(0, 3);
  }, [collections, showAllCollections]);

  const hiddenCollectionsCount = Math.max(0, collections.length - 3);

  // Time-aware Greeting (Separate Icon & Label for Proper Spacing)
  const greetingInfo = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return { icon: '☀️', label: 'Good Morning, Liam' };
    if (h < 18) return { icon: '🌤️', label: 'Good Afternoon, Liam' };
    return { icon: '🌙', label: 'Good Evening, Liam' };
  }, []);

  // Recent Transactions filtered by Week & sorted newest first
  const weekBounds = useMemo(
    () => getReferenceWeekBounds(currentWeekOffset),
    [currentWeekOffset]
  );

  const groupedDays = useMemo(() => {
    const weekTxs = transactions
      .filter((tx) => {
        const d = new Date(tx.date);
        return d >= weekBounds.start && d <= weekBounds.end;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const dayMap = new Map();
    weekTxs.forEach((tx) => {
      const d = new Date(tx.date);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(d.getDate()).padStart(2, '0')}`;
      if (!dayMap.has(dayKey)) {
        dayMap.set(dayKey, {
          dayKey,
          label: d.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'long',
            day: 'numeric',
          }),
          items: [],
        });
      }
      dayMap.get(dayKey).items.push(tx);
    });

    return Array.from(dayMap.values()).sort((a, b) =>
      b.dayKey.localeCompare(a.dayKey)
    );
  }, [transactions, weekBounds]);

  const totalWeekTxCount = useMemo(
    () => groupedDays.reduce((sum, g) => sum + g.items.length, 0),
    [groupedDays]
  );

  // Handle Add / Deduct / Transfer Submission (Strict Math Verification)
  const handleEntrySubmit = async ({
    actionType,
    rawAmount,
    collectionId,
    targetCollectionId,
    category,
    note,
    isUtang,
    utangPersons,
  }) => {
    const sourceCol = collections.find((c) => c.id === collectionId);
    if (!sourceCol) return;

    const amount = Math.abs(Number(rawAmount.toFixed(2)));
    if (amount <= 0) return;

    const entryDate = new Date().toISOString();

    // 1. TRANSFER MODE: ALWAYS DEDUCT FROM SOURCE (FROM) AND ADD TO TARGET (TO)
    if (actionType === 'transfer') {
      const targetCol = collections.find((c) => c.id === targetCollectionId);
      if (!targetCol || targetCol.id === sourceCol.id) {
        showToast('Select two different collections to transfer', 'rose');
        return;
      }

      const nextCollections = collections.map((col) => {
        const currentBal = Number(col.balance) || 0;
        if (col.id === sourceCol.id) {
          return {
            ...col,
            balance: Number((currentBal - amount).toFixed(2)),
          };
        }
        if (col.id === targetCol.id) {
          return {
            ...col,
            balance: Number((currentBal + amount).toFixed(2)),
          };
        }
        return col;
      });

      const newTx = {
        id: `tx_${Date.now()}`,
        type: 'transfer',
        amount,
        collectionId: sourceCol.id,
        targetCollectionId: targetCol.id,
        category: 'Transfer',
        note,
        date: entryDate,
      };

      const nextTransactions = [newTx, ...transactions];
      setCurrentWeekOffset(0);
      setEntryModalOpen(false);
      await persistState(nextCollections, nextTransactions, utangs);

      const msg = `Transferred ${formatMoney(amount)} (${sourceCol.name} → ${targetCol.name})`;
      showToast(
        isOnline ? `${msg} • Synced` : `${msg} • Saved offline`,
        isOnline ? 'emerald' : 'amber'
      );
      return;
    }

    // 2. DEDUCT MODE: ALWAYS SUBTRACT FROM SELECTED COLLECTION
    if (actionType === 'deduct') {
      let nextUtangs = [...utangs];
      let savedUtangCount = 0;

      if (isUtang) {
        const validPersons = utangPersons
          .map((p) => ({ name: p.name.trim(), amount: parseFloat(p.amount) }))
          .filter((p) => p.name && p.amount > 0);

        if (validPersons.length === 0) {
          showToast('Enter at least one person name & amount for Utang', 'rose');
          return;
        }

        const newUtangRecords = validPersons.map((p, i) => ({
          id: `utg_${Date.now()}_${i}`,
          name: p.name,
          date: entryDate,
          reason: category,
          note,
          amount: Number(p.amount.toFixed(2)),
        }));

        nextUtangs = [...newUtangRecords, ...nextUtangs];
        savedUtangCount = validPersons.length;
      }

      const nextCollections = collections.map((col) => {
        if (col.id !== collectionId) return col;
        const currentBal = Number(col.balance) || 0;
        return {
          ...col,
          balance: Number((currentBal - amount).toFixed(2)),
        };
      });

      const newTx = {
        id: `tx_${Date.now()}`,
        type: 'deduct',
        amount,
        collectionId,
        category,
        note,
        date: entryDate,
      };

      const nextTransactions = [newTx, ...transactions];
      setCurrentWeekOffset(0);
      setEntryModalOpen(false);
      await persistState(nextCollections, nextTransactions, nextUtangs);

      let msg = `Deducted ${formatMoney(amount)} from ${sourceCol.name}`;
      if (savedUtangCount > 0) msg += ` + ${savedUtangCount} utang`;
      showToast(
        isOnline ? `${msg} • Synced` : `${msg} • Saved offline`,
        isOnline ? 'emerald' : 'amber'
      );
      return;
    }

    // 3. ADD MODE: ALWAYS ADD TO SELECTED COLLECTION
    if (actionType === 'add') {
      const nextCollections = collections.map((col) => {
        if (col.id !== collectionId) return col;
        const currentBal = Number(col.balance) || 0;
        return {
          ...col,
          balance: Number((currentBal + amount).toFixed(2)),
        };
      });

      const newTx = {
        id: `tx_${Date.now()}`,
        type: 'add',
        amount,
        collectionId,
        category,
        note,
        date: entryDate,
      };

      const nextTransactions = [newTx, ...transactions];
      setCurrentWeekOffset(0);
      setEntryModalOpen(false);
      await persistState(nextCollections, nextTransactions, utangs);

      const msg = `Added ${formatMoney(amount)} to ${sourceCol.name}`;
      showToast(
        isOnline ? `${msg} • Synced` : `${msg} • Saved offline`,
        isOnline ? 'emerald' : 'amber'
      );
    }
  };

  // Create New Collection (PHP Only)
  const handleCreateCollection = async () => {
    const trimmed = newColName.trim();
    if (!trimmed) {
      showToast('Please enter a collection name', 'rose');
      return;
    }

    const newCol = {
      id: `col_${Date.now()}`,
      name: trimmed,
      color: newColColor,
      balance: Number((parseFloat(newColBalance) || 0).toFixed(2)),
    };

    const nextCollections = [...collections, newCol];
    setNewColModalOpen(false);
    setNewColName('');
    setNewColBalance('');
    await persistState(nextCollections, transactions, utangs);
    showToast(`Added "${trimmed}" collection`, 'emerald');
  };

  // Delete Transaction & Revert Balance
  const handleDeleteTransaction = async (tx) => {
    const amount = Math.abs(Number(tx.amount) || 0);
    const nextCollections = collections.map((col) => {
      const currentBal = Number(col.balance) || 0;
      if (tx.type === 'transfer') {
        if (col.id === tx.collectionId) {
          return {
            ...col,
            balance: Number((currentBal + amount).toFixed(2)),
          };
        }
        if (col.id === tx.targetCollectionId) {
          return {
            ...col,
            balance: Number((currentBal - amount).toFixed(2)),
          };
        }
        return col;
      }

      if (col.id !== tx.collectionId) return col;
      const reverted =
        tx.type === 'deduct' ? currentBal + amount : currentBal - amount;
      return { ...col, balance: Number(reverted.toFixed(2)) };
    });

    const nextTransactions = transactions.filter((t) => t.id !== tx.id);
    setSelectedTx(null);
    await persistState(nextCollections, nextTransactions, utangs);
    showToast('Entry deleted & balance restored', 'emerald');
  };

  // Open Utang Resolve Modal & Default Destination Collection
  const handleOpenUtangModal = (utang) => {
    setSelectedUtang(utang);
    setResolveTargetColId(collections[0]?.id || 'col_cash');
  };

  // Resolve Utang -> Add Payment to Selected Collection + Record Repayment
  const handleSettleUtang = async (utang, destinationColId) => {
    const targetCol = collections.find((c) => c.id === destinationColId);
    if (!targetCol) return;

    const amount = Math.abs(Number((Number(utang.amount) || 0).toFixed(2)));

    const nextCollections = collections.map((col) => {
      if (col.id !== destinationColId) return col;
      const currentBal = Number(col.balance) || 0;
      return {
        ...col,
        balance: Number((currentBal + amount).toFixed(2)),
      };
    });

    const repaymentNote = utang.note
      ? `Paid by ${utang.name} • ${utang.note}`
      : `Paid by ${utang.name}`;

    const repaymentTx = {
      id: `tx_${Date.now()}`,
      type: 'add',
      amount,
      collectionId: destinationColId,
      category: 'Utang',
      note: repaymentNote,
      date: new Date().toISOString(),
    };

    const nextTransactions = [repaymentTx, ...transactions];
    const nextUtangs = utangs.filter((u) => u.id !== utang.id);

    setCurrentWeekOffset(0);
    setSelectedUtang(null);
    await persistState(nextCollections, nextTransactions, nextUtangs);
    showToast(`+${formatMoney(amount)} added to ${targetCol.name}`, 'emerald');
  };

  const handleTotpSuccess = () => {
    sessionStorage.setItem('liam_totp_verified', 'true');
    setTotpVerified(true);
  };

  const handleLockApp = () => {
    sessionStorage.removeItem('liam_totp_verified');
    setTotpVerified(false);
  };

  if (!totpVerified) {
    return <LoginScreen onTotpSuccess={handleTotpSuccess} />;
  }

  let renderedCount = 0;

  return (
    <div className="min-h-[100dvh] bg-slate-200/80 dark:bg-black text-[var(--text-primary)] flex items-center justify-center sm:py-6">
      <div className="relative w-full sm:w-[460px] h-[100dvh] sm:h-[860px] liquid-canvas sm:rounded-[44px] sm:border sm:border-white/60 dark:sm:border-zinc-800 sm:shadow-2xl overflow-hidden flex flex-col">
        {/* Liquid Glass Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50">
            <div className="liquid-glass-strong px-4 py-2 rounded-full text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2 whitespace-nowrap">
              <span
                className={`w-2 h-2 rounded-full ${
                  toast.color === 'rose'
                    ? 'bg-rose-400'
                    : toast.color === 'amber'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
              />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Main Scrollable Dashboard */}
        <main className="flex-1 overflow-y-auto no-scrollbar px-6 pt-7 pb-36 flex flex-col gap-9">
          {/* 1. Header with Properly Spaced Greeting Pill */}
          <header className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="liquid-glass-pill inline-flex items-center gap-2.5 px-4 py-2 max-w-full">
                <span className="text-sm leading-none shrink-0">
                  {greetingInfo.icon}
                </span>
                <h1 className="text-[13px] font-bold tracking-tight truncate">
                  {greetingInfo.label}
                </h1>
              </div>
              {!isOnline && (
                <p className="text-[11px] text-[var(--text-muted)] mt-1.5 px-1.5">
                  Offline • Saved locally
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="liquid-glass-pill flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOnline ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>{isOnline ? 'Synced' : 'Offline'}</span>
              </div>

              <button
                onClick={() => setDarkMode(!darkMode)}
                aria-label="Toggle Theme"
                className="press-scale liquid-glass-pill w-9 h-9 flex items-center justify-center text-sm"
              >
                {darkMode ? '☀️' : '🌙'}
              </button>

              <button
                onClick={handleLockApp}
                title="Lock App"
                aria-label="Lock App"
                className="press-scale liquid-glass-pill w-9 h-9 flex items-center justify-center text-xs"
              >
                🔒
              </button>
            </div>
          </header>

          {/* 2. Hero Net Worth */}
          <section className="py-2 text-center">
            <div className="text-[42px] leading-tight font-extrabold tracking-tight tabular-nums">
              {formatMoney(totalNetWorthPHP)}
            </div>
            <div className="mt-2 inline-flex items-center px-3.5 py-1 liquid-glass-pill text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              Total Net Worth
            </div>
          </section>

          {/* 3. Collections: 2x2 Liquid Glass Pills Grid + "Show More" Pill Button */}
          <section>
            <div className="flex items-center justify-between mb-3.5 px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Collections
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {collections.length}{' '}
                {collections.length === 1 ? 'wallet' : 'wallets'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {displayedCollections.map((col) => (
                <button
                  key={col.id}
                  onClick={() => {
                    setEntryInitialColId(col.id);
                    setActionMenuOpen(true);
                  }}
                  className="press-scale liquid-glass rounded-[28px] px-4 py-4 text-left flex flex-col justify-between min-h-[100px] relative overflow-hidden"
                >
                  <div className="flex items-center gap-2 min-w-0 w-full">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{
                        backgroundColor: col.color,
                        boxShadow: `0 0 10px ${col.color}66`,
                      }}
                    />
                    <span className="text-xs font-semibold text-[var(--text-muted)] truncate">
                      {col.name}
                    </span>
                  </div>

                  <div className="text-lg font-extrabold tracking-tight tabular-nums mt-3 truncate">
                    {formatMoney(col.balance)}
                  </div>
                </button>
              ))}

              {/* Add More Liquid Glass Pill Card */}
              <button
                onClick={() => setNewColModalOpen(true)}
                className="press-scale liquid-glass rounded-[28px] px-4 py-4 border border-dashed border-slate-400/50 dark:border-zinc-500/50 flex flex-col items-center justify-center gap-1.5 min-h-[100px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <span className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/10 flex items-center justify-center text-lg font-bold">
                  +
                </span>
                <span className="text-xs font-semibold">Add More</span>
              </button>
            </div>

            {collections.length >= 3 && (
              <div className="mt-3.5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllCollections(!showAllCollections)}
                  className="press-scale liquid-glass-pill px-5 py-2 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5"
                >
                  <span>
                    {showAllCollections
                      ? 'Show Less'
                      : hiddenCollectionsCount > 0
                      ? `Show More (+${hiddenCollectionsCount})`
                      : 'Show More'}
                  </span>
                  <svg
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showAllCollections ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>
              </div>
            )}
          </section>

          {/* 4. Recent Transactions */}
          <section className="flex flex-col">
            <div className="flex items-center justify-between mb-3.5 px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Recent Transactions
              </span>
            </div>

            <div className="liquid-glass-pill flex items-center justify-between px-2.5 py-2 mb-5">
              <button
                onClick={() => {
                  setCurrentWeekOffset(currentWeekOffset - 1);
                  setShowAllTransactions(false);
                }}
                className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-white/50 dark:hover:bg-white/10"
              >
                ‹
              </button>
              <div className="text-sm font-bold tracking-tight">
                {weekBounds.rangeLabel}
              </div>
              <button
                onClick={() => {
                  setCurrentWeekOffset(currentWeekOffset + 1);
                  setShowAllTransactions(false);
                }}
                className="press-scale w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-white/50 dark:hover:bg-white/10"
              >
                ›
              </button>
            </div>

            {groupedDays.length === 0 ? (
              <div className="liquid-glass rounded-3xl py-10 text-center text-xs text-[var(--text-muted)]">
                No transactions recorded for {weekBounds.rangeLabel}.
              </div>
            ) : (
              <div className="relative">
                <div className="space-y-5">
                  {groupedDays.map((group) => {
                    if (!showAllTransactions && renderedCount >= 5) return null;
                    const visibleItems = showAllTransactions
                      ? group.items
                      : group.items.slice(0, 5 - renderedCount);
                    renderedCount += visibleItems.length;

                    return (
                      <div key={group.dayKey}>
                        <div className="text-xs font-semibold text-[var(--text-muted)] mb-2.5 px-1">
                          {group.label}
                        </div>
                        <div className="space-y-2.5">
                          {visibleItems.map((tx) => {
                            const col = collections.find(
                              (c) => c.id === tx.collectionId
                            );
                            const targetCol =
                              tx.type === 'transfer'
                                ? collections.find(
                                    (c) => c.id === tx.targetCollectionId
                                  )
                                : null;
                            const isDeduct = tx.type === 'deduct';
                            const isTransfer = tx.type === 'transfer';
                            const emoji = getCategoryEmoji(tx.category, tx.type);

                            const subText = isTransfer
                              ? `${col ? col.name : 'Wallet'} → ${
                                  targetCol ? targetCol.name : 'Wallet'
                                }${tx.note ? ` • ${tx.note}` : ''}`
                              : `${col ? col.name : 'Wallet'}${
                                  tx.note ? ` • ${tx.note}` : ''
                                }`;

                            return (
                              <div
                                key={tx.id}
                                onClick={() => setSelectedTx(tx)}
                                className="press-scale liquid-glass rounded-full flex items-center justify-between gap-3 px-4 py-3 cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 bg-white/60 dark:bg-white/10"
                                    style={{
                                      boxShadow: `inset 0 0 0 1.5px ${
                                        isTransfer
                                          ? '#3B82F688'
                                          : col
                                          ? `${col.color}88`
                                          : '#64748B55'
                                      }`,
                                    }}
                                  >
                                    {emoji}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold truncate">
                                      {tx.category}
                                    </div>
                                    <div className="text-xs text-[var(--text-muted)] truncate">
                                      {subText}
                                    </div>
                                  </div>
                                </div>
                                <div
                                  className={`text-sm font-bold tabular-nums shrink-0 ${
                                    isTransfer
                                      ? 'text-blue-600 dark:text-blue-400'
                                      : isDeduct
                                      ? 'text-[#F43F5E]'
                                      : 'text-[#10B981]'
                                  }`}
                                >
                                  {isTransfer ? '⇄ ' : isDeduct ? '-' : '+'}
                                  {formatMoney(tx.amount)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!showAllTransactions && totalWeekTxCount > 5 && (
                  <div className="relative -mt-20 pt-16 pb-2 flex justify-center tx-fade-mask">
                    <button
                      onClick={() => setShowAllTransactions(true)}
                      className="press-scale liquid-glass-pill px-5 py-2 text-xs font-semibold"
                    >
                      Show All ({totalWeekTxCount})
                    </button>
                  </div>
                )}

                {showAllTransactions && totalWeekTxCount > 5 && (
                  <div className="pt-3 flex justify-center">
                    <button
                      onClick={() => setShowAllTransactions(false)}
                      className="press-scale liquid-glass-pill px-5 py-2 text-xs font-semibold"
                    >
                      Show Less
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 5. Utangs Section */}
          <UtangSection
            utangs={utangs}
            onSelectUtang={handleOpenUtangModal}
          />

          {/* 6. Statistics Section */}
          <StatisticsSection transactions={transactions} />
        </main>

        {/* Quick Action Popup Overlay when '+' is clicked */}
        {actionMenuOpen && (
          <div
            onClick={() => setActionMenuOpen(false)}
            className="absolute inset-0 z-30 bg-black/35 backdrop-blur-xs flex flex-col justify-end items-center pb-28 px-6 animate-slide-up"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] liquid-glass-strong rounded-[32px] p-3 flex flex-col gap-2.5 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => openActionScreen('deduct', entryInitialColId)}
                className="press-scale w-full py-3.5 px-4 rounded-full bg-[#F43F5E] text-white font-bold text-sm flex items-center justify-between shadow-md shadow-rose-500/20"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-base">
                    −
                  </span>
                  <span>Deduct</span>
                </span>
                <span className="text-xs opacity-85">Expense / Utang</span>
              </button>

              <button
                type="button"
                onClick={() => openActionScreen('add', entryInitialColId)}
                className="press-scale w-full py-3.5 px-4 rounded-full bg-[#10B981] text-white font-bold text-sm flex items-center justify-between shadow-md shadow-emerald-500/20"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-base">
                    +
                  </span>
                  <span>Add</span>
                </span>
                <span className="text-xs opacity-85">Baon / Tito Gani</span>
              </button>

              <button
                type="button"
                onClick={() => openActionScreen('transfer', entryInitialColId)}
                className="press-scale w-full py-3.5 px-4 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-between shadow-md shadow-blue-500/20"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-base">
                    ⇄
                  </span>
                  <span>Transfer</span>
                </span>
                <span className="text-xs opacity-85">Between Wallets</span>
              </button>
            </div>
          </div>
        )}

        {/* Liquid Glass Floating Bottom '+' Dock */}
        <div className="pointer-events-none absolute bottom-0 inset-x-0 z-30 pb-5 pt-6 flex items-center justify-center bg-gradient-to-t from-[var(--bg-page)] via-[var(--bg-page)]/85 to-transparent">
          <div className="pointer-events-auto liquid-glass-pill p-1.5 shadow-xl">
            <button
              onClick={() => {
                setEntryInitialColId(collections[0]?.id || 'col_cash');
                setActionMenuOpen((prev) => !prev);
              }}
              aria-label="Open Actions Menu"
              className="press-scale w-14 h-14 rounded-full bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B] shadow-md flex items-center justify-center text-2xl font-bold transition-transform duration-200"
              style={{
                transform: actionMenuOpen ? 'rotate(45deg)' : 'rotate(0deg)',
              }}
            >
              +
            </button>
          </div>
        </div>

        {/* Dedicated Single-Mode Entry Screen (Add, Deduct, or Transfer) */}
        <EntryModal
          isOpen={entryModalOpen}
          mode={entryMode}
          onClose={() => setEntryModalOpen(false)}
          collections={collections}
          initialCollectionId={entryInitialColId}
          onSubmitEntry={handleEntrySubmit}
        />

        {/* Modal: New Collection (PHP Only) */}
        {newColModalOpen && (
          <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-strong rounded-t-3xl p-6 animate-slide-up">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold">New Collection</h3>
                <button
                  onClick={() => setNewColModalOpen(false)}
                  className="liquid-glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Collection Name
                  </label>
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="e.g., BPI Savings, GoTyme"
                    className="w-full px-4 py-3 rounded-full text-sm liquid-glass focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Circle Color
                  </label>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {SWATCH_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewColColor(hex)}
                        className={`w-7 h-7 rounded-full ${
                          newColColor === hex
                            ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white'
                            : 'opacity-75'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Initial Balance (₱)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newColBalance}
                    onChange={(e) => setNewColBalance(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-4 py-3 rounded-full text-sm font-bold tabular-nums liquid-glass focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleCreateCollection}
                  className="press-scale w-full py-3.5 rounded-full font-bold text-sm bg-[#0F172A] dark:bg-[#FAFAFA] text-white dark:text-[#09090B]"
                >
                  Create Collection
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Transaction Detail */}
        {selectedTx && (
          <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-strong rounded-t-3xl p-6 animate-slide-up">
              <div className="flex items-center justify-between mb-3">
                <span className="liquid-glass-pill px-3 py-1 text-xs font-semibold flex items-center gap-1.5">
                  <span>{getCategoryEmoji(selectedTx.category, selectedTx.type)}</span>
                  <span>{selectedTx.category}</span>
                </span>
                <button
                  onClick={() => setSelectedTx(null)}
                  className="liquid-glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>
              <div className="text-3xl font-extrabold tabular-nums mb-1">
                {selectedTx.type === 'transfer'
                  ? '⇄ '
                  : selectedTx.type === 'deduct'
                  ? '-'
                  : '+'}
                {formatMoney(selectedTx.amount)}
              </div>
              {selectedTx.type === 'transfer' && (
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">
                  {collections.find((c) => c.id === selectedTx.collectionId)?.name || 'Wallet'} →{' '}
                  {collections.find((c) => c.id === selectedTx.targetCollectionId)?.name || 'Wallet'}
                </div>
              )}
              <div className="text-xs text-[var(--text-muted)] mb-5">
                {new Date(selectedTx.date).toLocaleString('en-US', {
                  weekday: 'short',
                  month: 'long',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </div>

              {selectedTx.note && selectedTx.note.trim() !== '' && (
                <div className="liquid-glass text-sm p-3.5 rounded-2xl mb-5">
                  {selectedTx.note}
                </div>
              )}

              <button
                onClick={() => handleDeleteTransaction(selectedTx)}
                className="press-scale w-full py-3 rounded-full font-bold text-sm text-white bg-[#F43F5E]"
              >
                Delete Entry & Revert Balance
              </button>
            </div>
          </div>
        )}

        {/* Modal: Resolve Utang */}
        {selectedUtang && (
          <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-strong rounded-t-3xl p-6 animate-slide-up">
              <div className="flex items-center justify-between mb-3">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  🤝 Utang Record
                </span>
                <button
                  onClick={() => setSelectedUtang(null)}
                  className="liquid-glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>
              <div className="text-xl font-extrabold">{selectedUtang.name}</div>
              <div className="text-3xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400 my-1">
                {formatMoney(selectedUtang.amount)}
              </div>
              <div className="text-xs text-[var(--text-muted)] mb-4">
                {getCategoryEmoji(selectedUtang.reason)} {selectedUtang.reason} •{' '}
                {new Date(selectedUtang.date).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </div>

              {selectedUtang.note && selectedUtang.note.trim() !== '' && (
                <div className="liquid-glass text-sm p-3.5 rounded-2xl mb-4">
                  {selectedUtang.note}
                </div>
              )}

              <div className="mb-5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 px-1">
                  Where did the payment go?
                </label>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {collections.map((col) => {
                    const isSelected = col.id === resolveTargetColId;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setResolveTargetColId(col.id)}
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

              <button
                onClick={() =>
                  handleSettleUtang(selectedUtang, resolveTargetColId)
                }
                className="press-scale w-full py-3.5 rounded-full font-bold text-sm text-white bg-[#10B981] shadow-lg shadow-emerald-500/25"
              >
                Resolve Utang & Add to{' '}
                {collections.find((c) => c.id === resolveTargetColId)?.name ||
                  'Wallet'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
