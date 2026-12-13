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
  SWATCH_COLORS,
  formatMoney,
  getReferenceMonthBounds,
  getReferenceWeekBounds,
} from './utils/finance';
import LoginScreen from './components/LoginScreen';
import EntryModal from './components/EntryModal';
import UtangSection from './components/UtangSection';
import StatisticsSection from './components/StatisticsSection';

const DEFAULT_COLLECTIONS = [
  { id: 'col_cash', name: 'Cash', emoji: '💵', color: '#10B981', balance: 0 },
  { id: 'col_gcash', name: 'GCash', emoji: '📱', color: '#007DFE', balance: 0 },
  { id: 'col_maya', name: 'Maya', emoji: '💳', color: '#00B259', balance: 0 },
];

const AUTH_SESSION_KEY = 'liam_totp_session_v1';
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

function getValidTwoDaySession() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const now = Date.now();
    if (
      typeof parsed?.unlockedAt === 'number' &&
      typeof parsed?.expiresAt === 'number' &&
      parsed.expiresAt > parsed.unlockedAt &&
      parsed.expiresAt - parsed.unlockedAt <= TWO_DAYS_MS &&
      now < parsed.expiresAt
    ) {
      return parsed;
    }
    localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    localStorage.removeItem(AUTH_SESSION_KEY);
  }
  return null;
}

function clearTwoDaySession() {
  localStorage.removeItem(AUTH_SESSION_KEY);
  sessionStorage.removeItem('liam_totp_unlocked');
}

function extractLastEmoji(value) {
  const str = String(value || '');
  const segments =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? Array.from(new Intl.Segmenter().segment(str), (s) => s.segment)
      : Array.from(str);
  const emojis = segments.filter((seg) => /\p{Extended_Pictographic}/u.test(seg));
  return emojis.length > 0 ? emojis[emojis.length - 1] : '';
}

export function getCollectionEmoji(col) {
  if (col?.emoji) return col.emoji;
  const key = String(col?.name || '').toLowerCase();
  if (key.includes('cash')) return '💵';
  if (key.includes('gcash')) return '📱';
  if (key.includes('maya')) return '💳';
  if (key.includes('bank') || key.includes('bpi') || key.includes('bdo')) return '🏦';
  if (key.includes('save') || key.includes('savings')) return '🐷';
  return '👛';
}

export function getCategoryEmoji(category = '', type = 'deduct') {
  if (type === 'transfer') return '🔁';
  const key = String(category || '').toLowerCase();
  if (key.includes('food')) return '🍔';
  if (key.includes('transpo')) return '🚌';
  if (key.includes('school')) return '📚';
  if (key.includes('baon')) return '🎒';
  if (key.includes('tito gani')) return '💵';
  if (key.includes('utang')) return '🤝';
  if (type === 'add' || key.includes('income') || key.includes('allowance')) return '💰';
  return '📝';
}

function hsvToHex(h, s, v) {
  const f = (n, k = (n + h / 60) % 6) =>
    v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  const toHex = (val) =>
    Math.round(val * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(5))}${toHex(f(3))}${toHex(f(1))}`.toUpperCase();
}

function hexToHsv(hex) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { h: 160, s: 0.9, v: 0.72 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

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
  const [dataLoaded, setDataLoaded] = useState(false);

  // UI states
  const [showAllCollections, setShowAllCollections] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [showAllTx, setShowAllTx] = useState(false);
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
  const [newColName, setNewColName] = useState('');
  const [newColEmoji, setNewColEmoji] = useState('💵');
  const [newColBalance, setNewColBalance] = useState('');
  const [newColColor, setNewColColor] = useState(SWATCH_COLORS[3]);
  const [hsvColor, setHsvColor] = useState(() => hexToHsv(SWATCH_COLORS[3]));
  const [showCustomSpectrum, setShowCustomSpectrum] = useState(false);

  const [activeCollectionMenuId, setActiveCollectionMenuId] = useState(null);
  const [draggedColId, setDraggedColId] = useState(null);
  const [dragOverColId, setDragOverColId] = useState(null);
  const [editingCol, setEditingCol] = useState(null);
  const [editColName, setEditColName] = useState('');
  const [editColEmoji, setEditColEmoji] = useState('💵');
  const [editColColor, setEditColColor] = useState(SWATCH_COLORS[3]);
  const [editHsvColor, setEditHsvColor] = useState(() => hexToHsv(SWATCH_COLORS[3]));
  const [showEditCustomSpectrum, setShowEditCustomSpectrum] = useState(false);

  const satBoxRef = useRef(null);
  const hueBarRef = useRef(null);
  const [draggingPicker, setDraggingPicker] = useState(null); // 'sat' | 'hue' | 'edit-sat' | 'edit-hue' | null

  const [selectedTx, setSelectedTx] = useState(null);
  const [resolvingUtang, setResolvingUtang] = useState(null);
  const [resolveTargetColId, setResolveTargetColId] = useState('col_cash');
  const [toast, setToast] = useState(null);

  const isRemoteSyncRef = useRef(false);

  const showToast = (text, tone = 'emerald') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 2600);
  };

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

  // Enforce 2-day session expiry reset & require valid connection on session restore
  useEffect(() => {
    if (!isUnlocked) return;

    const checkSessionValidity = () => {
      const session = getValidTwoDaySession();
      if (!session) {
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
                setCollections(data.collections);
              }
              if (Array.isArray(data.transactions)) {
                setTransactions(data.transactions);
              }
              if (Array.isArray(data.utangs)) {
                setUtangs(data.utangs);
              }
              setTimeout(() => {
                isRemoteSyncRef.current = false;
              }, 50);
            } else {
              setDoc(
                userDocRef,
                {
                  collections: DEFAULT_COLLECTIONS,
                  transactions: [],
                  utangs: [],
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

  const persistData = async (nextCols, nextTxs, nextUtangs) => {
    try {
      const userDocRef = doc(db, 'users', USER_DOC_ID);
      await setDoc(
        userDocRef,
        {
          collections: nextCols,
          transactions: nextTxs,
          utangs: nextUtangs,
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Firestore write queued offline:', err);
    }
  };

  // Exact Net Worth = sum of all collection balances
  const netWorth = useMemo(
    () =>
      collections.reduce((sum, col) => sum + (Number(col.balance) || 0), 0),
    [collections]
  );

  // Current month net cashflow (adds minus deducts in the current calendar month)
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

  // Greeting based on current hour
  const greetingData = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return { emoji: '☀️', text: 'Good Morning, Liam' };
    if (hr < 18) return { emoji: '🌤️', text: 'Good Afternoon, Liam' };
    return { emoji: '🌙', text: 'Good Evening, Liam' };
  }, []);

  // Collections 2x2 logic: show first 3 + "Add More" tile when collapsed
  const visibleCollections = showAllCollections
    ? collections
    : collections.slice(0, 3);

  // Filtered weekly transactions
  const weekBounds = useMemo(
    () => getReferenceWeekBounds(weekOffset),
    [weekOffset]
  );

  const weeklyTransactions = useMemo(() => {
    return [...transactions]
      .filter((tx) => {
        const d = new Date(tx.date);
        return d >= weekBounds.start && d <= weekBounds.end;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, weekBounds]);

  const displayedTransactions = showAllTx
    ? weeklyTransactions
    : weeklyTransactions.slice(0, 4);

  // Group displayed transactions by day header
  const groupedTransactions = useMemo(() => {
    const groups = [];
    const map = new Map();
    displayedTransactions.forEach((tx) => {
      const d = new Date(tx.date);
      const dayKey = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).toUpperCase();
      if (!map.has(dayKey)) {
        const group = { dayKey, items: [] };
        map.set(dayKey, group);
        groups.push(group);
      }
      map.get(dayKey).items.push(tx);
    });
    return groups;
  }, [displayedTransactions]);

  // Handle Add / Deduct / Transfer submission
  const handleSubmitEntry = (entry) => {
    const {
      actionType,
      amount,
      collectionId,
      targetCollectionId,
      category,
      note,
      isUtang,
      utangPersons,
    } = entry;

    const cleanAmount = Number(amount) || 0;
    if (cleanAmount <= 0) return;

    const nowIso = new Date().toISOString();
    let nextCols = [...collections];
    let nextTxs = [...transactions];
    let nextUtangs = [...utangs];

    if (actionType === 'add') {
      nextCols = nextCols.map((c) =>
        c.id === collectionId
          ? { ...c, balance: Number(((Number(c.balance) || 0) + cleanAmount).toFixed(2)) }
          : c
      );

      nextTxs = [
        {
          id: `tx_${Date.now()}`,
          type: 'add',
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
      nextCols = nextCols.map((c) =>
        c.id === collectionId
          ? { ...c, balance: Number(((Number(c.balance) || 0) - cleanAmount).toFixed(2)) }
          : c
      );

      nextTxs = [
        {
          id: `tx_${Date.now()}`,
          type: 'deduct',
          amount: cleanAmount,
          collectionId,
          category: category || 'Food',
          note: note || '',
          date: nowIso,
        },
        ...nextTxs,
      ];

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

      showToast(`Deducted ${formatMoney(cleanAmount)}`, 'rose');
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

  // Delete transaction & revert balance cleanly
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

  // Resolve Utang -> adds payment to selected collection & logs income
  const handleConfirmResolveUtang = () => {
    if (!resolvingUtang) return;
    const paidAmt = Number(resolvingUtang.amount) || 0;
    const targetCol = collections.find((c) => c.id === resolveTargetColId) || collections[0];

    const nextCols = collections.map((c) =>
      c.id === targetCol.id
        ? { ...c, balance: Number(((Number(c.balance) || 0) + paidAmt).toFixed(2)) }
        : c
    );

    const nextUtangs = utangs.filter((u) => u.id !== resolvingUtang.id);
    const nextTxs = [
      {
        id: `tx_${Date.now()}`,
        type: 'add',
        amount: paidAmt,
        collectionId: targetCol.id,
        category: `Utang Paid (${resolvingUtang.name})`,
        note: resolvingUtang.note || '',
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

  const handleSaveNewCollection = () => {
    const trimmed = newColName.trim();
    if (!trimmed) {
      showToast('Enter a collection name', 'rose');
      return;
    }
    const initBal = parseFloat(newColBalance) || 0;
    const chosenEmoji = newColEmoji.trim() || '👛';
    const nextCols = [
      ...collections,
      {
        id: `col_${Date.now()}`,
        name: trimmed,
        emoji: chosenEmoji,
        color: /^#[0-9A-Fa-f]{6}$/.test(newColColor) ? newColColor : SWATCH_COLORS[3],
        balance: Number(initBal.toFixed(2)),
      },
    ];
    setCollections(nextCols);
    setNewColModalOpen(false);
    setNewColName('');
    setNewColEmoji('💵');
    setNewColBalance('');
    setNewColColor(SWATCH_COLORS[3]);
    setHsvColor(hexToHsv(SWATCH_COLORS[3]));
    setShowCustomSpectrum(false);
    persistData(nextCols, transactions, utangs);
    showToast(`Created "${trimmed}"`, 'emerald');
  };

  const openEditCollectionModal = (col) => {
    const startColor = /^#[0-9A-Fa-f]{6}$/.test(col.color) ? col.color : SWATCH_COLORS[3];
    setEditingCol(col);
    setEditColName(col.name || '');
    setEditColEmoji(getCollectionEmoji(col));
    setEditColColor(startColor);
    setEditHsvColor(hexToHsv(startColor));
    setShowEditCustomSpectrum(false);
    setActiveCollectionMenuId(null);
  };

  const reorderCollections = (sourceId, targetId) => {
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

  const handleSaveEditCollection = () => {
    if (!editingCol) return;
    const trimmed = editColName.trim();
    if (!trimmed) {
      showToast('Enter a collection name', 'rose');
      return;
    }
    const chosenEmoji = editColEmoji.trim() || '👛';
    const nextCols = collections.map((c) =>
      c.id === editingCol.id
        ? {
            ...c,
            name: trimmed,
            emoji: chosenEmoji,
            color: /^#[0-9A-Fa-f]{6}$/.test(editColColor) ? editColColor : SWATCH_COLORS[3],
          }
        : c
    );
    setCollections(nextCols);
    setEditingCol(null);
    persistData(nextCols, transactions, utangs);
    showToast(`Updated "${trimmed}"`, 'emerald');
  };

  const updateSatValFromEvent = (clientX, clientY, isEdit = false) => {
    if (!satBoxRef.current) return;
    const rect = satBoxRef.current.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    if (isEdit) {
      setEditHsvColor((prev) => {
        const next = { ...prev, s, v };
        setEditColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    } else {
      setHsvColor((prev) => {
        const next = { ...prev, s, v };
        setNewColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    }
  };

  const updateHueFromEvent = (clientX, isEdit = false) => {
    if (!hueBarRef.current) return;
    const rect = hueBarRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const h = ratio * 360;
    if (isEdit) {
      setEditHsvColor((prev) => {
        const next = { ...prev, h };
        setEditColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    } else {
      setHsvColor((prev) => {
        const next = { ...prev, h };
        setNewColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    }
  };

  useEffect(() => {
    if (!draggingPicker) return;
    const handleMove = (e) => {
      const pt = e.touches ? e.touches[0] : e;
      if (draggingPicker === 'sat') {
        updateSatValFromEvent(pt.clientX, pt.clientY, false);
      } else if (draggingPicker === 'hue') {
        updateHueFromEvent(pt.clientX, false);
      } else if (draggingPicker === 'edit-sat') {
        updateSatValFromEvent(pt.clientX, pt.clientY, true);
      } else if (draggingPicker === 'edit-hue') {
        updateHueFromEvent(pt.clientX, true);
      }
    };
    const handleUp = () => setDraggingPicker(null);

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [draggingPicker]);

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
            style={{ top: 'calc(max(env(safe-area-inset-top, 0px), 3.25rem) + 4rem)' }}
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
            paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 3.25rem) + 0.75rem)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 9rem)',
          }}
          className="relative z-10 flex-1 overflow-y-auto no-scrollbar px-5 flex flex-col gap-8"
        >
          {/* Top Bar (Uniform h-10 Pills) */}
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

            {/* Monthly Expenditure / Gain Indicator (Auto-resets every new month) */}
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
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {collections.length} wallets
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {visibleCollections.map((col) => {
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
                      const sourceId = draggedColId || e.dataTransfer.getData('text/plain');
                      reorderCollections(sourceId, col.id);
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
                      if (draggedColId && dragOverColId && draggedColId !== dragOverColId) {
                        reorderCollections(draggedColId, dragOverColId);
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
                    {/* Left Emoji Circle (tapping again closes actions) */}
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

                    {/* Right Side: Either 4 Circular Action Buttons OR Name + Balance */}
                    {isMenuOpen ? (
                      <div className="flex-1 min-w-0 flex items-center justify-between gap-1 animate-slide-up">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditCollectionModal(col);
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
                            setEntryModal({
                              isOpen: true,
                              mode: 'add',
                              collectionId: col.id,
                            });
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
                            setEntryModal({
                              isOpen: true,
                              mode: 'deduct',
                              collectionId: col.id,
                            });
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
                            setEntryModal({
                              isOpen: true,
                              mode: 'transfer',
                              collectionId: col.id,
                            });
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

              {/* "+ Add More" Pill Tile */}
              <button
                type="button"
                onClick={() => {
                  setActiveCollectionMenuId(null);
                  setNewColModalOpen(true);
                }}
                className="press-scale liquid-glass-pill px-3.5 py-3 flex items-center justify-center gap-2 min-h-[68px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <span className="text-lg font-bold leading-none">+</span>
                <span className="text-xs font-bold">Add More</span>
              </button>
            </div>

            {collections.length > 3 && (
              <div className="mt-3.5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllCollections((v) => !v)}
                  className="press-scale liquid-glass-pill px-5 py-2 text-xs font-bold text-[var(--text-primary)]"
                >
                  {showAllCollections ? 'Show Less' : 'Show More'}
                </button>
              </div>
            )}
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
                            onClick={() => setSelectedTx(tx)}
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
              </div>
            )}
          </section>

          {/* Utangs Section */}
          <UtangSection
            utangs={utangs}
            onSelectUtang={(u) => {
              setResolvingUtang(u);
              setResolveTargetColId(collections[0]?.id || 'col_cash');
            }}
          />

          {/* Statistics Section */}
          <StatisticsSection
            transactions={transactions}
            utangs={utangs}
            currentNetWorth={netWorth}
          />
        </main>

        {/* Floating Bottom "+" Button + Popup Menu */}
        {fabMenuOpen && (
          <div
            onClick={() => setFabMenuOpen(false)}
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 7rem)' }}
            className="absolute inset-0 z-20 bg-black/45 backdrop-blur-xs flex flex-col items-center justify-end px-6 animate-slide-up"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-col gap-2.5 w-56"
            >
              <button
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setEntryModal({
                    isOpen: true,
                    mode: 'add',
                    collectionId: collections[0]?.id || 'col_cash',
                  });
                }}
                className="press-scale liquid-glass-pill py-3.5 px-5 flex items-center justify-center gap-2.5 font-extrabold text-sm text-[#10B981]"
              >
                <span className="text-lg leading-none">+</span>
                <span>Add</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setEntryModal({
                    isOpen: true,
                    mode: 'deduct',
                    collectionId: collections[0]?.id || 'col_cash',
                  });
                }}
                className="press-scale liquid-glass-pill py-3.5 px-5 flex items-center justify-center gap-2.5 font-extrabold text-sm text-[#F43F5E]"
              >
                <span className="text-lg leading-none">−</span>
                <span>Deduct</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setEntryModal({
                    isOpen: true,
                    mode: 'transfer',
                    collectionId: collections[0]?.id || 'col_cash',
                  });
                }}
                className="press-scale liquid-glass-pill py-3.5 px-5 flex items-center justify-center gap-2.5 font-extrabold text-sm text-sky-400"
              >
                <span className="text-base leading-none">🔁</span>
                <span>Transfer</span>
              </button>
            </div>
          </div>
        )}

        <div
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.25rem)' }}
          className="pointer-events-none absolute bottom-0 inset-x-0 z-20 pt-6 flex justify-center bg-gradient-to-t from-[var(--bg-page)] via-[var(--bg-page)]/85 to-transparent"
        >
          <div className="pointer-events-auto liquid-glass-pill p-1.5">
            <button
              type="button"
              onClick={() => setFabMenuOpen((v) => !v)}
              aria-label="Open Actions"
              className={`press-scale w-14 h-14 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#09090B] shadow-lg flex items-center justify-center transition-transform ${
                fabMenuOpen ? 'rotate-45' : ''
              }`}
            >
              <span className="text-2xl font-bold leading-none">+</span>
            </button>
          </div>
        </div>

        {/* Fullscreen Add / Deduct / Transfer Modal */}
        <EntryModal
          isOpen={entryModal.isOpen}
          mode={entryModal.mode}
          onClose={() => setEntryModal((prev) => ({ ...prev, isOpen: false }))}
          collections={collections}
          initialCollectionId={entryModal.collectionId}
          onSubmitEntry={handleSubmitEntry}
          onToast={showToast}
        />

        {/* New Collection Modal */}
        {newColModalOpen && (
          <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4 max-h-[90dvh] overflow-y-auto no-scrollbar">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-sm shrink-0"
                    style={{ borderColor: newColColor }}
                  >
                    {newColEmoji.trim() || '👛'}
                  </div>
                  <h3 className="text-base font-extrabold">New Collection</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setNewColModalOpen(false)}
                  className="text-sm text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
                    Collection Name
                  </label>
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="e.g., BPI Savings, GoTyme"
                    className="w-full h-11 px-4 rounded-full text-sm liquid-glass-pill focus:outline-none"
                  />
                </div>

                <div className="w-[74px] shrink-0">
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 text-center">
                    Emoji
                  </label>
                  <input
                    type="text"
                    value={newColEmoji}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw.trim()) {
                        setNewColEmoji('');
                        return;
                      }
                      const onlyEmoji = extractLastEmoji(raw);
                      if (onlyEmoji) {
                        setNewColEmoji(onlyEmoji);
                      }
                    }}
                    placeholder="👛"
                    aria-label="Collection Emoji"
                    className="w-full h-11 px-2 rounded-full text-center text-xl liquid-glass-pill focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    Color Dot
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCustomSpectrum((v) => !v)}
                    className="text-[11px] font-bold text-emerald-400 hover:underline"
                  >
                    {showCustomSpectrum ? 'Hide Custom Spectrum' : 'Custom Spectrum'}
                  </button>
                </div>

                {/* ROYGBIV Presets + Rainbow Custom Trigger */}
                <div className="flex items-center justify-between gap-2">
                  {SWATCH_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setNewColColor(hex);
                        setHsvColor(hexToHsv(hex));
                      }}
                      className={`w-7 h-7 rounded-full transition-transform shrink-0 ${
                        newColColor.toUpperCase() === hex
                          ? 'scale-115 ring-2 ring-white'
                          : 'opacity-85'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowCustomSpectrum((v) => !v)}
                    aria-label="Open Custom Color Picker"
                    className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold text-white shadow-xs transition-transform ${
                      showCustomSpectrum ? 'scale-115 ring-2 ring-white' : ''
                    }`}
                    style={{
                      background:
                        'conic-gradient(#EF4444, #F97316, #EAB308, #10B981, #3B82F6, #6366F1, #8B5CF6, #EF4444)',
                    }}
                  >
                    +
                  </button>
                </div>

                {/* Visual 2D Saturation/Brightness Box + Rainbow Hue Slider */}
                {showCustomSpectrum && (
                  <div className="p-3 rounded-2xl liquid-glass-card border border-white/15 space-y-3">
                    {/* 2D Saturation & Brightness Gradient */}
                    <div
                      ref={satBoxRef}
                      onMouseDown={(e) => {
                        setDraggingPicker('sat');
                        updateSatValFromEvent(e.clientX, e.clientY);
                      }}
                      onTouchStart={(e) => {
                        const pt = e.touches[0];
                        setDraggingPicker('sat');
                        updateSatValFromEvent(pt.clientX, pt.clientY);
                      }}
                      className="relative w-full h-32 rounded-xl overflow-hidden cursor-crosshair select-none touch-none"
                      style={{
                        backgroundColor: `hsl(${hsvColor.h}, 100%, 50%)`,
                        backgroundImage:
                          'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                      }}
                    >
                      <div
                        className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.8)]"
                        style={{
                          left: `${hsvColor.s * 100}%`,
                          top: `${(1 - hsvColor.v) * 100}%`,
                          backgroundColor: newColColor,
                        }}
                      />
                    </div>

                    {/* Rainbow Hue Slider */}
                    <div
                      ref={hueBarRef}
                      onMouseDown={(e) => {
                        setDraggingPicker('hue');
                        updateHueFromEvent(e.clientX);
                      }}
                      onTouchStart={(e) => {
                        const pt = e.touches[0];
                        setDraggingPicker('hue');
                        updateHueFromEvent(pt.clientX);
                      }}
                      className="relative w-full h-3.5 rounded-full cursor-pointer select-none touch-none"
                      style={{
                        background:
                          'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
                      }}
                    >
                      <div
                        className="pointer-events-none absolute top-1/2 w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-slate-900 shadow-md"
                        style={{
                          left: `${(hsvColor.h / 360) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
                  Initial Balance (PHP)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={newColBalance}
                  onChange={(e) => setNewColBalance(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-2.5 rounded-full text-sm liquid-glass-pill focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveNewCollection}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm bg-[#10B981] text-white"
              >
                Create Collection
              </button>
            </div>
          </div>
        )}

        {/* Edit Collection Modal */}
        {editingCol && (
          <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4 max-h-[90dvh] overflow-y-auto no-scrollbar">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-sm shrink-0"
                    style={{ borderColor: editColColor }}
                  >
                    {editColEmoji.trim() || '👛'}
                  </div>
                  <h3 className="text-base font-extrabold">Edit Collection</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCol(null)}
                  className="text-sm text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
                    Collection Name
                  </label>
                  <input
                    type="text"
                    value={editColName}
                    onChange={(e) => setEditColName(e.target.value)}
                    placeholder="Collection name"
                    className="w-full h-11 px-4 rounded-full text-sm liquid-glass-pill focus:outline-none"
                  />
                </div>

                <div className="w-[74px] shrink-0">
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 text-center">
                    Emoji
                  </label>
                  <input
                    type="text"
                    value={editColEmoji}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw.trim()) {
                        setEditColEmoji('');
                        return;
                      }
                      const onlyEmoji = extractLastEmoji(raw);
                      if (onlyEmoji) {
                        setEditColEmoji(onlyEmoji);
                      }
                    }}
                    placeholder="👛"
                    aria-label="Edit Collection Emoji"
                    className="w-full h-11 px-2 rounded-full text-center text-xl liquid-glass-pill focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[var(--text-muted)]">
                    Color Dot
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowEditCustomSpectrum((v) => !v)}
                    className="text-[11px] font-bold text-emerald-400 hover:underline"
                  >
                    {showEditCustomSpectrum ? 'Hide Custom Spectrum' : 'Custom Spectrum'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {SWATCH_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setEditColColor(hex);
                        setEditHsvColor(hexToHsv(hex));
                      }}
                      className={`w-7 h-7 rounded-full transition-transform shrink-0 ${
                        editColColor.toUpperCase() === hex
                          ? 'scale-115 ring-2 ring-white'
                          : 'opacity-85'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowEditCustomSpectrum((v) => !v)}
                    aria-label="Open Custom Color Picker"
                    className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold text-white shadow-xs transition-transform ${
                      showEditCustomSpectrum ? 'scale-115 ring-2 ring-white' : ''
                    }`}
                    style={{
                      background:
                        'conic-gradient(#EF4444, #F97316, #EAB308, #10B981, #3B82F6, #6366F1, #8B5CF6, #EF4444)',
                    }}
                  >
                    +
                  </button>
                </div>

                {showEditCustomSpectrum && (
                  <div className="p-3 rounded-2xl liquid-glass-card border border-white/15 space-y-3">
                    <div
                      ref={satBoxRef}
                      onMouseDown={(e) => {
                        setDraggingPicker('edit-sat');
                        updateSatValFromEvent(e.clientX, e.clientY, true);
                      }}
                      onTouchStart={(e) => {
                        const pt = e.touches[0];
                        setDraggingPicker('edit-sat');
                        updateSatValFromEvent(pt.clientX, pt.clientY, true);
                      }}
                      className="relative w-full h-32 rounded-xl overflow-hidden cursor-crosshair select-none touch-none"
                      style={{
                        backgroundColor: `hsl(${editHsvColor.h}, 100%, 50%)`,
                        backgroundImage:
                          'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                      }}
                    >
                      <div
                        className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.8)]"
                        style={{
                          left: `${editHsvColor.s * 100}%`,
                          top: `${(1 - editHsvColor.v) * 100}%`,
                          backgroundColor: editColColor,
                        }}
                      />
                    </div>

                    <div
                      ref={hueBarRef}
                      onMouseDown={(e) => {
                        setDraggingPicker('edit-hue');
                        updateHueFromEvent(e.clientX, true);
                      }}
                      onTouchStart={(e) => {
                        const pt = e.touches[0];
                        setDraggingPicker('edit-hue');
                        updateHueFromEvent(pt.clientX, true);
                      }}
                      className="relative w-full h-3.5 rounded-full cursor-pointer select-none touch-none"
                      style={{
                        background:
                          'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
                      }}
                    >
                      <div
                        className="pointer-events-none absolute top-1/2 w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-slate-900 shadow-md"
                        style={{
                          left: `${(editHsvColor.h / 360) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleSaveEditCollection}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm bg-[#10B981] text-white"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}

        {/* Transaction Detail Modal */}
        {selectedTx && (
          <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4">
              <div className="flex items-center justify-between">
                <span className="liquid-glass-pill px-3 py-1 text-xs font-bold">
                  {getCategoryEmoji(selectedTx.category, selectedTx.type)}{' '}
                  {selectedTx.category}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="text-sm text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>

              <div className="text-3xl font-extrabold tabular-nums">
                {selectedTx.type === 'add'
                  ? '+'
                  : selectedTx.type === 'transfer'
                  ? ''
                  : '−'}
                {formatMoney(selectedTx.amount)}
              </div>

              <div className="text-xs text-[var(--text-muted)]">
                {collections.find((c) => c.id === selectedTx.collectionId)?.name ||
                  'Wallet'}{' '}
                •{' '}
                {new Date(selectedTx.date).toLocaleString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </div>

              {selectedTx.note && (
                <div className="liquid-glass-pill px-4 py-2.5 text-sm">
                  {selectedTx.note}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleDeleteTransaction(selectedTx)}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#F43F5E]"
              >
                Delete Entry &amp; Revert Balance
              </button>
            </div>
          </div>
        )}

        {/* Resolve Utang Modal (Asks where payment went & credits that collection) */}
        {resolvingUtang && (
          <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
            <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4">
              <div className="flex items-center justify-between">
                <span className="liquid-glass-pill px-3 py-1 text-xs font-bold text-amber-400">
                  🤝 Resolve Utang
                </span>
                <button
                  type="button"
                  onClick={() => setResolvingUtang(null)}
                  className="text-sm text-[var(--text-muted)]"
                >
                  ✕
                </button>
              </div>

              <div>
                <div className="text-lg font-extrabold">{resolvingUtang.name}</div>
                <div className="text-3xl font-extrabold tabular-nums text-amber-400 mt-0.5">
                  {formatMoney(resolvingUtang.amount)}
                </div>
                {resolvingUtang.note && (
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {resolvingUtang.note}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Where did the payment go?
                </label>
                <div className="flex flex-wrap gap-2">
                  {collections.map((col) => {
                    const isSelected = col.id === resolveTargetColId;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setResolveTargetColId(col.id)}
                        className={`press-scale flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold ${
                          isSelected
                            ? 'bg-[#10B981] text-white'
                            : 'liquid-glass-pill text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: col.color }}
                        />
                        <span>{col.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmResolveUtang}
                className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#10B981]"
              >
                Resolve &amp; Add to Collection
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}