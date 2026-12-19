import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  ALLOWED_EMAIL,
  AUTHENTICATOR_SECRET,
  USER_DOC_ID,
  db,
  ensureSignedIn,
} from './firebase';
import {
  AUTH_SESSION_KEY,
  TWO_DAYS_MS,
  clearTwoDaySession,
  formatMoney,
  getManilaDateInfo,
  getReferenceMonthBounds,
  getValidTwoDaySession,
} from './utils/finance';
import LoginScreen from './components/LoginScreen';
import Navbar from './components/Navbar';
import EntryModal from './components/EntryModal';
import CollectionModals from './components/CollectionModal';
import DetailModals from './components/DetailModals';
import StatisticsSection from './components/StatisticsSection';
import HomePage from './pages/HomePage';
import SchoolPage from './pages/SchoolPage';
import ChallengesPage from './pages/ChallengesPage';

const DEFAULT_COLLECTIONS = [
  { id: 'col_school', name: 'School', emoji: '🎓', color: '#FFFFFF', balance: 0 },
  { id: 'col_cash', name: 'Cash', emoji: '💵', color: '#10B981', balance: 0 },
  { id: 'col_gcash', name: 'GCash', emoji: '📱', color: '#007DFE', balance: 0 },
  { id: 'col_maya', name: 'Maya', emoji: '💳', color: '#00B259', balance: 0 },
];

const ensureSchoolCollection = (list) => {
  const arr = Array.isArray(list) ? [...list] : [];
  const hasSchool = arr.some(
    (c) => c.id === 'col_school' || c.name?.trim().toLowerCase() === 'school'
  );
  if (!hasSchool) {
    arr.unshift({
      id: 'col_school',
      name: 'School',
      emoji: '🎓',
      color: '#FFFFFF',
      balance: 0,
    });
  }
  return arr;
};

const DEFAULT_CHALLENGES = [
  {
    id: 'chl_coins',
    title: 'Coin Jar Saver',
    subtitle: 'Collect spare coin change into your Coins wallet',
    target: 500,
    type: 'coins_wallet',
  },
  {
    id: 'chl_monthly_save',
    title: 'Positive Monthly Cashflow',
    subtitle: 'End the month with at least ₱1,000 net saved',
    target: 1000,
    type: 'monthly_net',
  },
];

export default function App() {
  const [isUnlocked, setIsUnlocked] = useState(() =>
    Boolean(navigator.onLine && getValidTwoDaySession())
  );
  const [authError, setAuthError] = useState('');
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('liam_theme');
    return saved ? saved === 'dark' : true;
  });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [collections, setCollections] = useState(DEFAULT_COLLECTIONS);
  const [transactions, setTransactions] = useState([]);
  const [utangs, setUtangs] = useState([]);
  const [challenges, setChallenges] = useState(DEFAULT_CHALLENGES);
  const [schoolWeekStart, setSchoolWeekStart] = useState(
    () => getManilaDateInfo(new Date()).weekStartKey
  );
  const [dataLoaded, setDataLoaded] = useState(false);

  // Navigation & UI states
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'school' | 'challenges' | 'statistics'
  const [weekOffset, setWeekOffset] = useState(0);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const [currentMonthKey, setCurrentMonthKey] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${now.getMonth()}`;
  });
  const [entryModal, setEntryModal] = useState({
    isOpen: false,
    mode: 'deduct',
    collectionId: 'col_cash',
  });

  // Modals
  const [newColModalOpen, setNewColModalOpen] = useState(false);
  const [editingCol, setEditingCol] = useState(null);
  const [selectedTx, setSelectedTx] = useState(null);
  const [resolvingUtang, setResolvingUtang] = useState(null);
  const [toast, setToast] = useState(null);

  const isRemoteSyncRef = useRef(false);

  const showToast = (text, tone = 'emerald') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 2600);
  };

  // Open Add / Deduct / Transfer modal automatically from iPhone Widget deep links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (action === 'add' || action === 'deduct' || action === 'transfer') {
      setActiveTab('home');
      setEntryModal({
        isOpen: true,
        mode: action,
        collectionId:
          collections.find((c) => c.id !== 'col_school')?.id || 'col_cash',
      });
      // Clean the URL so refreshing doesn't re-open the modal
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Theme sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('liam_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Online / offline listeners
  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      setAuthError('');
    };
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Enforce 2-day session expiry reset
  useEffect(() => {
    if (!isUnlocked) return;
    const checkSessionValidity = () => {
      if (!getValidTwoDaySession()) {
        clearTwoDaySession();
        setIsUnlocked(false);
        setAuthError('2-day session expired. Verify again with a valid connection.');
      }
    };
    checkSessionValidity();
    const interval = setInterval(checkSessionValidity, 30000);
    window.addEventListener('focus', checkSessionValidity);
    document.addEventListener('visibilitychange', checkSessionValidity);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkSessionValidity);
      document.removeEventListener('visibilitychange', checkSessionValidity);
    };
  }, [isUnlocked]);

  // Automatically refresh monthly tracker when a new calendar month begins
  useEffect(() => {
    const syncCalendarMonth = () => {
      const now = new Date();
      const nextKey = `${now.getFullYear()}-${now.getMonth()}`;
      setCurrentMonthKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const interval = setInterval(syncCalendarMonth, 30000);
    window.addEventListener('focus', syncCalendarMonth);
    document.addEventListener('visibilitychange', syncCalendarMonth);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncCalendarMonth);
      document.removeEventListener('visibilitychange', syncCalendarMonth);
    };
  }, []);

  // Firestore real-time + offline persistence listener
  useEffect(() => {
    if (!isUnlocked) return;
    let unsubscribe = () => {};

    (async () => {
      try {
        await ensureSignedIn();
        const userDocRef = doc(db, 'users', USER_DOC_ID);
        unsubscribe = onSnapshot(
          userDocRef,
          (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              isRemoteSyncRef.current = true;
              if (Array.isArray(data.collections) && data.collections.length > 0) {
                setCollections(ensureSchoolCollection(data.collections));
              }
              if (Array.isArray(data.transactions)) {
                setTransactions(data.transactions);
              }
              if (Array.isArray(data.utangs)) {
                setUtangs(data.utangs);
              }
              if (Array.isArray(data.challenges) && data.challenges.length > 0) {
                setChallenges(data.challenges);
              }
              if (typeof data.schoolWeekStart === 'string' && data.schoolWeekStart) {
                setSchoolWeekStart(data.schoolWeekStart);
              }
              setTimeout(() => {
                isRemoteSyncRef.current = false;
              }, 50);
            } else {
              const initWeekKey = getManilaDateInfo(new Date()).weekStartKey;
              setDoc(
                userDocRef,
                {
                  collections: DEFAULT_COLLECTIONS,
                  transactions: [],
                  utangs: [],
                  challenges: DEFAULT_CHALLENGES,
                  schoolWeekStart: initWeekKey,
                },
                { merge: true }
              );
            }
            setDataLoaded(true);
          },
          (err) => {
            console.warn('Firestore snapshot warning:', err);
            setDataLoaded(true);
          }
        );
      } catch (err) {
        console.warn('Auth/Firestore init warning:', err);
        if (!navigator.onLine) {
          clearTwoDaySession();
          setIsUnlocked(false);
          setAuthError('Valid internet connection required to verify session.');
        }
        setDataLoaded(true);
      }
    })();

    return () => unsubscribe();
  }, [isUnlocked]);

  const persistData = async (
    nextCols,
    nextTxs,
    nextUtangs,
    nextChallenges = challenges,
    nextSchoolWeekStart = schoolWeekStart
  ) => {
    try {
      const userDocRef = doc(db, 'users', USER_DOC_ID);
      await setDoc(
        userDocRef,
        {
          collections: nextCols,
          transactions: nextTxs,
          utangs: nextUtangs,
          challenges: nextChallenges,
          schoolWeekStart: nextSchoolWeekStart,
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Firestore write queued offline:', err);
    }
  };

  const handleRestartSchoolWeek = ({
    outstandingToCash = 0,
    newBudget = 0,
    nextWeekStartKey,
  }) => {
    const nowIso = new Date().toISOString();
    const cleanLeftover = Math.max(0, Number(outstandingToCash) || 0);
    const cleanBudget = Math.max(0, Number(newBudget) || 0);

    const cashCol =
      collections.find((c) => c.id === 'col_cash') ||
      collections.find((c) => c.name?.trim().toLowerCase() === 'cash');

    let nextCols = ensureSchoolCollection(collections).map((c) => {
      if (c.id === 'col_school' || c.name?.trim().toLowerCase() === 'school') {
        return { ...c, balance: cleanBudget };
      }
      if (cashCol && c.id === cashCol.id && cleanLeftover > 0) {
        return {
          ...c,
          balance: Number(
            ((Number(c.balance) || 0) + cleanLeftover).toFixed(2)
          ),
        };
      }
      return c;
    });

    const addedTxs = [];
    if (cleanLeftover > 0 && cashCol) {
      addedTxs.push({
        id: `tx_${Date.now()}_school_cash`,
        type: 'transfer',
        scope: 'school',
        amount: cleanLeftover,
        collectionId: 'col_school',
        targetCollectionId: cashCol.id,
        category: `School Leftover (School → ${cashCol.name})`,
        note: 'Weekly school reset',
        date: nowIso,
      });
    }
    if (cleanBudget > 0) {
      addedTxs.push({
        id: `tx_${Date.now()}_school_budget`,
        type: 'add',
        scope: 'school',
        amount: cleanBudget,
        collectionId: 'col_school',
        category: 'Weekly School Budget',
        note: '',
        date: nowIso,
      });
    }

    const nextTxs = [...addedTxs, ...transactions];
    const resolvedWeekKey =
      nextWeekStartKey || getManilaDateInfo(new Date()).weekStartKey;

    setCollections(nextCols);
    setTransactions(nextTxs);
    setSchoolWeekStart(resolvedWeekKey);
    persistData(nextCols, nextTxs, utangs, challenges, resolvedWeekKey);
    showToast(
      cleanLeftover > 0
        ? `Transferred ${formatMoney(cleanLeftover)} to Cash • Budget set to ${formatMoney(cleanBudget)}`
        : `School budget set to ${formatMoney(cleanBudget)}`,
      'emerald'
    );
  };

  const netWorth = useMemo(
    () =>
      collections.reduce((sum, col) => sum + (Number(col.balance) || 0), 0),
    [collections]
  );

  const monthlyNet = useMemo(() => {
    const { start, end } = getReferenceMonthBounds(0);
    const netCents = transactions.reduce((sum, tx) => {
      if (tx.type !== 'add' && tx.type !== 'deduct') return sum;
      const d = new Date(tx.date);
      if (d < start || d > end) return sum;
      const cents = Math.round((Number(tx.amount) || 0) * 100);
      return tx.type === 'add' ? sum + cents : sum - cents;
    }, 0);
    return netCents / 100;
  }, [transactions, currentMonthKey]);

  const greetingData = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return { emoji: '☀️', text: 'Good Morning, Liam' };
    if (hr < 18) return { emoji: '🌤️', text: 'Good Afternoon, Liam' };
    return { emoji: '🌙', text: 'Good Evening, Liam' };
  }, []);

  // Handlers
  const handleCreateChallenge = (newGoal) => {
    const nextChallenges = [...challenges, newGoal];
    setChallenges(nextChallenges);
    persistData(collections, transactions, utangs, nextChallenges);
    showToast(`Added "${newGoal.title}"`, 'emerald');
  };

  const handleDeleteChallenge = (id) => {
    const nextChallenges = challenges.filter((c) => c.id !== id);
    setChallenges(nextChallenges);
    persistData(collections, transactions, utangs, nextChallenges);
    showToast('Challenge removed', 'emerald');
  };

  const handleReorderCollections = (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const fromIdx = collections.findIndex((c) => c.id === sourceId);
    const toIdx = collections.findIndex((c) => c.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const nextCols = [...collections];
    const [moved] = nextCols.splice(fromIdx, 1);
    nextCols.splice(toIdx, 0, moved);
    setCollections(nextCols);
    persistData(nextCols, transactions, utangs);
  };

  const handleCreateCollection = (newCol) => {
    const nextCols = [...collections, newCol];
    setCollections(nextCols);
    persistData(nextCols, transactions, utangs);
    showToast(`Created "${newCol.name}"`, 'emerald');
  };

  const handleUpdateCollection = (updatedCol) => {
    const nextCols = collections.map((c) =>
      c.id === updatedCol.id ? updatedCol : c
    );
    setCollections(nextCols);
    persistData(nextCols, transactions, utangs);
    showToast(`Updated "${updatedCol.name}"`, 'emerald');
  };

  const handleSubmitEntry = (entry) => {
    const {
      actionType,
      amount,
      amountPaid,
      coinChange = 0,
      collectionId,
      targetCollectionId,
      category,
      note,
      isUtang,
      utangPersons,
      isSchoolContext = false,
    } = entry;

    const cleanAmount = Number(amount) || 0;
    if (cleanAmount <= 0) return;

    const txScope =
      isSchoolContext ||
      collectionId === 'col_school' ||
      targetCollectionId === 'col_school'
        ? 'school'
        : 'home';

    const nowIso = new Date().toISOString();
    let nextCols = [...collections];
    let nextTxs = [...transactions];
    let nextUtangs = [...utangs];

    if (actionType === 'add') {
      nextCols = nextCols.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              balance: Number(((Number(c.balance) || 0) + cleanAmount).toFixed(2)),
            }
          : c
      );
      nextTxs = [
        {
          id: `tx_${Date.now()}`,
          type: 'add',
          scope: txScope,
          amount: cleanAmount,
          collectionId,
          category: category || 'Baon',
          note: note || '',
          date: nowIso,
        },
        ...nextTxs,
      ];
      showToast(`Added ${formatMoney(cleanAmount)}`, 'emerald');
    } else if (actionType === 'deduct') {
      const cleanPaid = Math.max(
        cleanAmount,
        Number(amountPaid) || cleanAmount
      );
      const totalChange = Number((cleanPaid - cleanAmount).toFixed(2));
      const cleanCoinChange = Math.min(
        totalChange,
        Math.max(0, Number(coinChange) || 0)
      );
      const cleanBillChange = Number(
        (totalChange - cleanCoinChange).toFixed(2)
      );

      // 1. Deduct full paid amount (e.g. ₱200) and return non-coin change (e.g. ₱30) to original collection
      nextCols = nextCols.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              balance: Number(
                ((Number(c.balance) || 0) - cleanPaid + cleanBillChange).toFixed(2)
              ),
            }
          : c
      );

      // 2. Add coin portion of change (e.g. ₱20) into the Coins collection
      let coinsCol = nextCols.find(
        (c) => c.name?.trim().toLowerCase() === 'coins'
      );
      if (cleanCoinChange > 0) {
        if (coinsCol) {
          nextCols = nextCols.map((c) =>
            c.id === coinsCol.id
              ? {
                  ...c,
                  balance: Number(
                    ((Number(c.balance) || 0) + cleanCoinChange).toFixed(2)
                  ),
                }
              : c
          );
        } else {
          coinsCol = {
            id: `col_coins_${Date.now()}`,
            name: 'Coins',
            emoji: '🪙',
            color: '#EAB308',
            balance: cleanCoinChange,
          };
          nextCols = [...nextCols, coinsCol];
        }
      }

      const sourceColName =
        collections.find((c) => c.id === collectionId)?.name || 'Wallet';
      const newDeductTxs = [];

      if (cleanCoinChange > 0 && coinsCol) {
        newDeductTxs.push({
          id: `tx_${Date.now()}_coins`,
          type: 'transfer',
          scope: txScope,
          amount: cleanCoinChange,
          collectionId,
          targetCollectionId: coinsCol.id,
          category: `Coin Change (${sourceColName} → ${coinsCol.name})`,
          note: note || '',
          date: nowIso,
        });
      }

      newDeductTxs.push({
        id: `tx_${Date.now()}`,
        type: 'deduct',
        scope: txScope,
        amount: cleanAmount,
        amountPaid: cleanPaid,
        coinChange: cleanCoinChange,
        billChange: cleanBillChange,
        collectionId,
        category: category || 'Food',
        note: note || '',
        date: nowIso,
      });

      nextTxs = [...newDeductTxs, ...nextTxs];

      if (isUtang && Array.isArray(utangPersons) && utangPersons.length > 0) {
        const createdUtangs = utangPersons.map((p, idx) => ({
          id: `utg_${Date.now()}_${idx}`,
          name: p.name,
          date: nowIso,
          reason: category || 'Food',
          note: note || '',
          amount: Number(Number(p.amount).toFixed(2)),
        }));
        nextUtangs = [...createdUtangs, ...nextUtangs];
      }

      showToast(
        cleanCoinChange > 0
          ? `Deducted ${formatMoney(cleanAmount)} • ${formatMoney(cleanCoinChange)} to Coins`
          : `Deducted ${formatMoney(cleanAmount)}`,
        'rose'
      );
    } else if (actionType === 'transfer') {
      nextCols = nextCols.map((c) => {
        if (c.id === collectionId) {
          return {
            ...c,
            balance: Number(((Number(c.balance) || 0) - cleanAmount).toFixed(2)),
          };
        }
        if (c.id === targetCollectionId) {
          return {
            ...c,
            balance: Number(((Number(c.balance) || 0) + cleanAmount).toFixed(2)),
          };
        }
        return c;
      });

      const fromName =
        collections.find((c) => c.id === collectionId)?.name || 'Wallet';
      const toName =
        collections.find((c) => c.id === targetCollectionId)?.name || 'Wallet';

      nextTxs = [
        {
          id: `tx_${Date.now()}`,
          type: 'transfer',
          scope: txScope,
          amount: cleanAmount,
          collectionId,
          targetCollectionId,
          category: `Transfer (${fromName} → ${toName})`,
          note: note || '',
          date: nowIso,
        },
        ...nextTxs,
      ];
      showToast(`Transferred ${formatMoney(cleanAmount)}`, 'emerald');
    }

    setCollections(nextCols);
    setTransactions(nextTxs);
    setUtangs(nextUtangs);
    setWeekOffset(0);
    setEntryModal((prev) => ({ ...prev, isOpen: false }));
    persistData(nextCols, nextTxs, nextUtangs);
  };

  const handleDeleteTransaction = (tx) => {
    let nextCols = [...collections];
    const amt = Number(tx.amount) || 0;

    if (tx.type === 'add') {
      nextCols = nextCols.map((c) =>
        c.id === tx.collectionId
          ? { ...c, balance: Number(((Number(c.balance) || 0) - amt).toFixed(2)) }
          : c
      );
    } else if (tx.type === 'deduct') {
      nextCols = nextCols.map((c) =>
        c.id === tx.collectionId
          ? { ...c, balance: Number(((Number(c.balance) || 0) + amt).toFixed(2)) }
          : c
      );
    } else if (tx.type === 'transfer') {
      nextCols = nextCols.map((c) => {
        if (c.id === tx.collectionId) {
          return {
            ...c,
            balance: Number(((Number(c.balance) || 0) + amt).toFixed(2)),
          };
        }
        if (c.id === tx.targetCollectionId) {
          return {
            ...c,
            balance: Number(((Number(c.balance) || 0) - amt).toFixed(2)),
          };
        }
        return c;
      });
    }

    const nextTxs = transactions.filter((t) => t.id !== tx.id);
    setCollections(nextCols);
    setTransactions(nextTxs);
    setSelectedTx(null);
    persistData(nextCols, nextTxs, utangs);
    showToast('Entry deleted & balance restored', 'emerald');
  };

  const handleConfirmResolveUtang = (utangItem, targetColId) => {
    const paidAmt = Number(utangItem.amount) || 0;
    const targetCol =
      collections.find((c) => c.id === targetColId) || collections[0];

    const nextCols = collections.map((c) =>
      c.id === targetCol.id
        ? { ...c, balance: Number(((Number(c.balance) || 0) + paidAmt).toFixed(2)) }
        : c
    );
    const nextUtangs = utangs.filter((u) => u.id !== utangItem.id);
    const nextTxs = [
      {
        id: `tx_${Date.now()}`,
        type: 'add',
        amount: paidAmt,
        collectionId: targetCol.id,
        category: `Utang Paid (${utangItem.name})`,
        note: utangItem.note || '',
        date: new Date().toISOString(),
      },
      ...transactions,
    ];

    setCollections(nextCols);
    setUtangs(nextUtangs);
    setTransactions(nextTxs);
    setResolvingUtang(null);
    persistData(nextCols, nextTxs, nextUtangs);
    showToast(`Added ${formatMoney(paidAmt)} to ${targetCol.name}`, 'emerald');
  };

  if (!isUnlocked) {
    return (
      <div className="relative min-h-[100dvh] w-full">
        {(!isOnline || authError) && (
          <div
            style={{ top: 'max(env(safe-area-inset-top, 0px), 1.25rem)' }}
            className="fixed left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-sm px-4 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 backdrop-blur-md text-center text-xs font-bold text-rose-300 shadow-lg"
          >
            {!isOnline
              ? 'No internet connection. Connect online to verify and start a 2-day session.'
              : authError}
          </div>
        )}
        <LoginScreen
          allowedEmail={ALLOWED_EMAIL}
          secret={AUTHENTICATOR_SECRET}
          onUnlock={async () => {
            if (!navigator.onLine) {
              clearTwoDaySession();
              setAuthError('Valid internet connection required to log in.');
              return;
            }
            try {
              await ensureSignedIn();
              const now = Date.now();
              localStorage.setItem(
                AUTH_SESSION_KEY,
                JSON.stringify({
                  unlockedAt: now,
                  expiresAt: now + TWO_DAYS_MS,
                })
              );
              setAuthError('');
              setIsUnlocked(true);
              showToast('Unlocked • Valid for 2 days', 'emerald');
            } catch {
              clearTwoDaySession();
              setAuthError('Unable to verify connection. Please check your internet.');
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-slate-200 dark:bg-black sm:py-6">
      <div className="ambient-canvas relative w-full sm:w-[460px] h-[100dvh] sm:h-[860px] sm:rounded-[44px] sm:border sm:border-white/15 sm:shadow-2xl flex flex-col">
        <div className="ambient-blotch-mid" />

        {/* Toast Notification */}
        {toast && (
          <div
            style={{
              top: 'calc(max(env(safe-area-inset-top, 0px), 3.25rem) + 4rem)',
            }}
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-50"
          >
            <div className="liquid-glass-pill px-4 py-2 text-xs font-bold flex items-center gap-2 shadow-xl">
              <span
                className={`w-2 h-2 rounded-full ${
                  toast.tone === 'rose' ? 'bg-rose-500' : 'bg-emerald-400'
                }`}
              />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Main Scrollable Dashboard */}
        <main
          style={{
            paddingTop:
              'calc(max(env(safe-area-inset-top, 0px), 3.25rem) + 0.75rem)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6.5rem)',
          }}
          className="relative z-10 flex-1 overflow-y-auto no-scrollbar px-5 flex flex-col gap-8"
        >
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-2.5">
            <div className="liquid-glass-pill h-10 px-4 flex items-center gap-2.5 min-w-0">
              <span className="text-sm leading-none shrink-0">
                {greetingData.emoji}
              </span>
              <h1 className="text-[13.5px] font-bold tracking-tight truncate text-[var(--text-primary)]">
                {greetingData.text}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                title={isOnline ? 'Online • Synced' : 'Offline'}
                aria-label={isOnline ? 'Online' : 'Offline'}
                className="liquid-glass-pill w-10 h-10 flex items-center justify-center"
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    isOnline
                      ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                      : 'bg-[#F43F5E] shadow-[0_0_8px_rgba(244,63,94,0.75)]'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                aria-label="Toggle Theme"
                className="press-scale liquid-glass-pill w-10 h-10 flex items-center justify-center text-sm"
              >
                {isDark ? '☀️' : '🌙'}
              </button>

              <button
                type="button"
                onClick={() => {
                  clearTwoDaySession();
                  setIsUnlocked(false);
                }}
                aria-label="Lock App"
                className="press-scale liquid-glass-pill w-10 h-10 flex items-center justify-center text-sm"
              >
                🔒
              </button>
            </div>
          </header>

          {/* 1. HOME PAGE */}
          {activeTab === 'home' && (
            <HomePage
              netWorth={netWorth}
              monthlyNet={monthlyNet}
              collections={collections}
              utangs={utangs}
              transactions={transactions}
              dataLoaded={dataLoaded}
              weekOffset={weekOffset}
              setWeekOffset={setWeekOffset}
              onReorderCollections={handleReorderCollections}
              onOpenEditCollection={setEditingCol}
              onOpenNewCollection={() => setNewColModalOpen(true)}
              onOpenEntry={(mode, collectionId) =>
                setEntryModal({ isOpen: true, mode, collectionId })
              }
              onSelectTx={setSelectedTx}
              onSelectUtang={setResolvingUtang}
            />
          )}

          {/* 2. SCHOOL PAGE */}
          {activeTab === 'school' && (
            <SchoolPage
              collections={collections}
              transactions={transactions}
              schoolWeekStart={schoolWeekStart}
              onRestartSchoolWeek={handleRestartSchoolWeek}
              onOpenEntry={(mode, collectionId) =>
                setEntryModal({ isOpen: true, mode, collectionId })
              }
              onSelectTx={setSelectedTx}
              onToast={showToast}
            />
          )}

          {/* 3. CHALLENGES PAGE */}
          {activeTab === 'challenges' && (
            <ChallengesPage
              challenges={challenges}
              collections={collections}
              monthlyNet={monthlyNet}
              netWorth={netWorth}
              onCreateChallenge={handleCreateChallenge}
              onDeleteChallenge={handleDeleteChallenge}
              onToast={showToast}
            />
          )}

          {/* 4. STATISTICS PAGE */}
          {activeTab === 'statistics' && (
            <StatisticsSection
              transactions={transactions}
              utangs={utangs}
              currentNetWorth={netWorth}
            />
          )}
        </main>

        {/* Bottom Navigation Bar + Floating "+" Menu */}
        <Navbar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          fabMenuOpen={fabMenuOpen}
          onToggleFabMenu={() => setFabMenuOpen((v) => !v)}
          onCloseFabMenu={() => setFabMenuOpen(false)}
          onOpenEntryMode={(mode) =>
            setEntryModal({
              isOpen: true,
              mode,
              collectionId:
                activeTab === 'school'
                  ? 'col_school'
                  : collections.find((c) => c.id !== 'col_school')?.id ||
                    'col_cash',
            })
          }
        />

        {/* Add / Deduct / Transfer Modal */}
        <EntryModal
          isOpen={entryModal.isOpen}
          mode={entryModal.mode}
          onClose={() => setEntryModal((prev) => ({ ...prev, isOpen: false }))}
          collections={collections}
          initialCollectionId={entryModal.collectionId}
          isSchoolContext={activeTab === 'school'}
          onSubmitEntry={handleSubmitEntry}
          onToast={showToast}
        />

        {/* New & Edit Collection Modals */}
        <CollectionModals
          newColModalOpen={newColModalOpen}
          onCloseNewCol={() => setNewColModalOpen(false)}
          onCreateCollection={handleCreateCollection}
          editingCol={editingCol}
          onCloseEditCol={() => setEditingCol(null)}
          onUpdateCollection={handleUpdateCollection}
          onToast={showToast}
        />

        {/* Transaction Detail & Resolve Utang Modals */}
        <DetailModals
          selectedTx={selectedTx}
          onCloseTx={() => setSelectedTx(null)}
          onDeleteTx={handleDeleteTransaction}
          resolvingUtang={resolvingUtang}
          onCloseUtang={() => setResolvingUtang(null)}
          onConfirmResolveUtang={handleConfirmResolveUtang}
          collections={collections}
        />
      </div>
    </div>
  );
}