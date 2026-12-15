export const CURRENCIES = {
  PHP: { symbol: '₱', rateToPHP: 1.0, label: 'PHP ₱' },
};

export const SWATCH_COLORS = [
  '#EF4444', // Red
  '#F97316', // Orange
  '#EAB308', // Yellow
  '#10B981', // Green
  '#3B82F6', // Blue
  '#6366F1', // Indigo
  '#8B5CF6', // Violet
];

export const CATEGORY_COLORS = {
  Food: '#F97316', // Orange
  Transpo: '#3B82F6', // Blue
  School: '#EAB308', // Golden Yellow
  Others: '#94A3B8', // Gray
  'Utang (Made)': '#FDE047', // Bright Yellow
  'Utang (Paid)': '#86EFAC', // Light Green
  Allowance: '#22C55E', // Bright Green
  Baon: '#22C55E', // Bright Green
  'Tito Gani': '#1D4ED8', // Dark Blue
  Income: '#10B981',
};

export function getCategoryColor(name = '') {
  const normalized = String(name || '').trim().toLowerCase();
  if (!normalized) return null;
  const matchedKey = Object.keys(CATEGORY_COLORS).find(
    (k) => k.toLowerCase() === normalized
  );
  return matchedKey ? CATEGORY_COLORS[matchedKey] : null;
}

export const PRIMARY_CATEGORIES = [
  { id: 'Food', label: 'Food', icon: '🍔' },
  { id: 'Transpo', label: 'Transpo', icon: '🚌' },
  { id: 'School', label: 'School', icon: '📚' },
  { id: 'Others', label: 'Others', icon: '📝' },
];

export const AUTH_SESSION_KEY = 'liam_totp_session_v1';
export const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

export function getValidTwoDaySession() {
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

export function clearTwoDaySession() {
  localStorage.removeItem(AUTH_SESSION_KEY);
  sessionStorage.removeItem('liam_totp_unlocked');
}

export function extractLastEmoji(value) {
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

export function hsvToHex(h, s, v) {
  const f = (n, k = (n + h / 60) % 6) =>
    v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  const toHex = (val) =>
    Math.round(val * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(5))}${toHex(f(3))}${toHex(f(1))}`.toUpperCase();
}

export function hexToHsv(hex) {
  const clean = String(hex || '').replace('#', '');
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

export function formatMoney(amount, currencyCode = 'PHP') {
  const curr = CURRENCIES[currencyCode] || CURRENCIES.PHP;
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  const formatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${curr.symbol}${formatted}`;
}

export function getReferenceWeekBounds(weekOffset = 0) {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - now.getDay() + weekOffset * 7,
    0,
    0,
    0,
    0
  );
  const end = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 6,
    23,
    59,
    59,
    999
  );
  const startLabel = start.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
  const endLabel = end.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
  return { start, end, rangeLabel: `${startLabel} – ${endLabel}` };
}

export function getReferenceMonthBounds(monthOffset = 0) {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth() + monthOffset,
    1,
    0,
    0,
    0,
    0
  );
  const end = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );
  const rangeLabel = start.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  return { start, end, rangeLabel };
}

export function getManilaDateInfo(dateInput = new Date()) {
  const d = new Date(dateInput);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'long',
  }).formatToParts(d);

  const getPart = (type) => parts.find((p) => p.type === type)?.value || '';
  const year = Number(getPart('year'));
  const month = Number(getPart('month'));
  const day = Number(getPart('day'));
  const weekday = getPart('weekday');

  const manilaMidnight = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayOfWeek = manilaMidnight.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const sundayAnchor = new Date(
    Date.UTC(year, month - 1, day - dayOfWeek, 12, 0, 0)
  );
  const saturdayAnchor = new Date(
    Date.UTC(year, month - 1, day - dayOfWeek + 6, 12, 0, 0)
  );

  const weekStartKey = `${sundayAnchor.getUTCFullYear()}-${String(
    sundayAnchor.getUTCMonth() + 1
  ).padStart(2, '0')}-${String(sundayAnchor.getUTCDate()).padStart(2, '0')}`;

  const weekRangeLabel = `${sundayAnchor.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  })} – ${saturdayAnchor.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  })}`;

  const fullDayLabel = d
    .toLocaleDateString('en-US', {
      timeZone: 'Asia/Manila',
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    })
    .toUpperCase();

  return {
    weekday,
    fullDayLabel,
    weekStartKey,
    weekRangeLabel,
  };
}