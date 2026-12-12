export const SWATCH_COLORS = [
  '#10B981',
  '#007DFE',
  '#00B259',
  '#8B5CF6',
  '#F59E0B',
  '#EC4899',
  '#06B6D4',
  '#F43F5E',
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
  Transfer: '#3B82F6',
};

export const PRIMARY_CATEGORIES = [
  { id: 'Food', label: 'Food', icon: '🍔' },
  { id: 'Transpo', label: 'Transpo', icon: '🚌' },
  { id: 'School', label: 'School', icon: '📚' },
  { id: 'Others', label: 'Others', icon: '📝' },
];

export const ADD_SOURCES = [
  { id: 'Baon', label: 'Baon', icon: '🎒' },
  { id: 'Tito Gani', label: 'Tito Gani', icon: '💵' },
  { id: 'Custom', label: 'Custom', icon: '📝' },
];

export function getCategoryEmoji(category, type = 'deduct') {
  if (type === 'transfer' || category === 'Transfer') return '🔁';
  const normalized = (category || '').trim().toLowerCase();
  if (normalized === 'food') return '🍔';
  if (normalized === 'transpo') return '🚌';
  if (normalized === 'school') return '📚';
  if (normalized === 'baon') return '🎒';
  if (normalized === 'tito gani') return '💵';
  if (normalized === 'income' || normalized === 'allowance') return '💰';
  if (normalized === 'utang') return '🤝';
  return '📝';
}

export function formatMoney(amount) {
  const num = Number(amount) || 0;
  const formatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `₱${formatted}`;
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
