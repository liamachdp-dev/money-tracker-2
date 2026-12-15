import { formatMoney, getCategoryColor } from './finance';

export const INCOME_PALETTE = ['#10B981', '#06B6D4', '#14B8A6', '#34D399'];
export const EXPENSE_PALETTE = ['#F97316', '#3B82F6', '#8B5CF6', '#F43F5E', '#EC4899', '#F59E0B'];

export function describeDonutArc(cx, cy, outerR, innerR, startAngleDeg, endAngleDeg) {
  const sweep = endAngleDeg - startAngleDeg;
  if (sweep >= 359.99) {
    return [
      `M ${cx} ${cy - outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy + outerR}`,
      `A ${outerR} ${outerR} 0 1 1 ${cx} ${cy - outerR}`,
      `M ${cx} ${cy - innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy + innerR}`,
      `A ${innerR} ${innerR} 0 1 0 ${cx} ${cy - innerR}`,
      'Z',
    ].join(' ');
  }

  const rad = (deg) => ((deg - 90) * Math.PI) / 180;
  const x1Outer = cx + outerR * Math.cos(rad(startAngleDeg));
  const y1Outer = cy + outerR * Math.sin(rad(startAngleDeg));
  const x2Outer = cx + outerR * Math.cos(rad(endAngleDeg));
  const y2Outer = cy + outerR * Math.sin(rad(endAngleDeg));

  const x2Inner = cx + innerR * Math.cos(rad(endAngleDeg));
  const y2Inner = cy + innerR * Math.sin(rad(endAngleDeg));
  const x1Inner = cx + innerR * Math.cos(rad(startAngleDeg));
  const y1Inner = cy + innerR * Math.sin(rad(startAngleDeg));

  const largeArcFlag = sweep > 180 ? 1 : 0;

  return [
    `M ${x1Outer.toFixed(2)} ${y1Outer.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${x2Outer.toFixed(2)} ${y2Outer.toFixed(2)}`,
    `L ${x2Inner.toFixed(2)} ${y2Inner.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${x1Inner.toFixed(2)} ${y1Inner.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function formatCompactMoney(amount) {
  const num = Math.abs(Number(amount) || 0);
  if (num >= 100000) return `₱${(num / 1000).toFixed(0)}k`;
  return formatMoney(num);
}

// Get current year, month (1-12), day (1-31) in Philippine Time (Asia/Manila, UTC+8)
export function getManilaYMD(dateInput = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(dateInput));

  return {
    year: Number(parts.find((p) => p.type === 'year')?.value),
    month: Number(parts.find((p) => p.type === 'month')?.value),
    day: Number(parts.find((p) => p.type === 'day')?.value),
  };
}

// Sunday – Saturday week bounds anchored to Philippine Time (Asia/Manila, UTC+8)
export function getManilaSundayWeekBounds(weekOffset = 0) {
  const { year, month, day } = getManilaYMD(new Date());
  const noonUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayOfWeek = noonUtc.getUTCDay(); // 0 = Sunday ... 6 = Saturday

  const sundayUtc = new Date(
    Date.UTC(year, month - 1, day - dayOfWeek + weekOffset * 7, 12, 0, 0)
  );
  const saturdayUtc = new Date(
    Date.UTC(
      sundayUtc.getUTCFullYear(),
      sundayUtc.getUTCMonth(),
      sundayUtc.getUTCDate() + 6,
      12,
      0,
      0
    )
  );

  const startMs = Date.UTC(
    sundayUtc.getUTCFullYear(),
    sundayUtc.getUTCMonth(),
    sundayUtc.getUTCDate(),
    -8,
    0,
    0,
    0
  );
  const endMs = Date.UTC(
    saturdayUtc.getUTCFullYear(),
    saturdayUtc.getUTCMonth(),
    saturdayUtc.getUTCDate(),
    15,
    59,
    59,
    999
  );

  const startLabel = sundayUtc.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });
  const endLabel = saturdayUtc.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });

  return {
    sundayUtc,
    start: new Date(startMs),
    end: new Date(endMs),
    rangeLabel: `${startLabel} – ${endLabel} (Sun–Sat)`,
  };
}

export function buildCashflowStats(transactions = [], utangs = [], bounds) {
  const matching = transactions.filter((tx) => {
    if (tx.type !== 'add' && tx.type !== 'deduct') return false;
    const d = new Date(tx.date);
    return d >= bounds.start && d <= bounds.end;
  });

  const matchingUtangs = utangs.filter((u) => {
    const d = new Date(u.date);
    return d >= bounds.start && d <= bounds.end;
  });

  let incomeCents = 0;
  let expenseCents = 0;
  const map = new Map();

  matching.forEach((tx) => {
    const cents = Math.round((Number(tx.amount) || 0) * 100);
    if (cents <= 0) return;

    if (tx.type === 'add') {
      incomeCents += cents;
    } else {
      expenseCents += cents;
    }

    const rawName = (tx.category || 'Others').trim();
    const lowerName = rawName.toLowerCase();
    let name = rawName;
    if (tx.type === 'add' && lowerName.startsWith('utang paid')) {
      name = 'Utang (Paid)';
    } else if (tx.type === 'deduct' && lowerName.startsWith('utang')) {
      name = 'Utang (Made)';
    }

    const key = `${tx.type}:${name}`;
    if (!map.has(key)) {
      map.set(key, { key, type: tx.type, name, cents: 0 });
    }
    map.get(key).cents += cents;
  });

  matchingUtangs.forEach((u) => {
    const uCents = Math.round((Number(u.amount) || 0) * 100);
    if (uCents <= 0) return;

    const reasonName = (u.reason || 'Others').trim();
    const parentKey = `deduct:${reasonName}`;
    if (map.has(parentKey)) {
      const parent = map.get(parentKey);
      const reducible = Math.min(parent.cents, uCents);
      parent.cents -= reducible;
      if (parent.cents <= 0) {
        map.delete(parentKey);
      }
      const unallocated = uCents - reducible;
      if (unallocated > 0) {
        expenseCents += unallocated;
      }
    } else {
      expenseCents += uCents;
    }

    const utangMadeKey = 'deduct:Utang (Made)';
    if (!map.has(utangMadeKey)) {
      map.set(utangMadeKey, {
        key: utangMadeKey,
        type: 'deduct',
        name: 'Utang (Made)',
        cents: 0,
      });
    }
    map.get(utangMadeKey).cents += uCents;
  });

  const combinedCents = incomeCents + expenseCents;
  let incIdx = 0;
  let expIdx = 0;

  const slices = Array.from(map.values())
    .sort((a, b) => b.cents - a.cents)
    .map((item) => {
      const mappedColor = getCategoryColor(item.name);
      const color =
        mappedColor ||
        (item.type === 'add'
          ? INCOME_PALETTE[incIdx++ % INCOME_PALETTE.length]
          : EXPENSE_PALETTE[expIdx++ % EXPENSE_PALETTE.length]);
      return {
        ...item,
        amount: item.cents / 100,
        color,
        percentage: combinedCents > 0 ? (item.cents / combinedCents) * 100 : 0,
      };
    });

  return {
    totalIncome: incomeCents / 100,
    totalExpense: expenseCents / 100,
    net: (incomeCents - expenseCents) / 100,
    combinedVolume: combinedCents / 100,
    combinedCents,
    slices,
  };
}