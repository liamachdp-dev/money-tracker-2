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
  Food: '#F97316',
  Transpo: '#3B82F6',
  School: '#8B5CF6',
  Others: '#A855F7',
  Baon: '#10B981',
  'Tito Gani': '#06B6D4',
  Income: '#10B981',
  Allowance: '#06B6D4',
};

export const PRIMARY_CATEGORIES = [
  { id: 'Food', label: 'Food', icon: '🍔' },
  { id: 'Transpo', label: 'Transpo', icon: '🚌' },
  { id: 'School', label: 'School', icon: '📚' },
  { id: 'Others', label: 'Others', icon: '📝' },
];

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