import {
  Bill,
  BillStatus,
  Consumer,
  ConsumerCategory,
  MeterReading,
  PaymentMethod,
  PaymentRecord,
  UserRole,
} from '../types/models';
import { formatBillingMonth } from './formatters';

export type AnalyticsGranularity = 'monthly' | 'quarterly' | 'yearly';

export type DateRangePreset =
  | 'all'
  | 'last-3m'
  | 'last-6m'
  | 'last-12m'
  | 'ytd'
  | 'custom';

export type CategoryFilter = 'All' | ConsumerCategory;

export interface PeriodAnalyticsPoint {
  periodKey: string;
  label: string;
  billed: number;
  collected: number;
  outstanding: number;
  consumptionKwh: number;
  billsCount: number;
  paidBillsCount: number;
  pendingBillsCount: number;
  overdueBillsCount: number;
  paymentsCount: number;
  avgBillAmount: number;
}

export interface PaymentMethodBreakdownItem {
  method: PaymentMethod;
  shortLabel: string;
  count: number;
  amount: number;
  sharePct: number;
}

export interface CategoryConsumptionItem {
  category: ConsumerCategory;
  consumerCount: number;
  activeConsumerCount: number;
  readingCount: number;
  unitsKwh: number;
  sharePct: number;
  billedAmount: number;
}

export interface ConsumerConsumptionRankItem {
  consumerId: string;
  consumerName: string;
  category: ConsumerCategory;
  status: Consumer['status'];
  readingsCount: number;
  totalUnitsKwh: number;
  avgUnitsKwh: number;
  latestMonth: string;
  sharePct: number;
}

export interface BillStatusDistributionItem {
  status: BillStatus;
  count: number;
  amount: number;
  sharePct: number;
}

export interface AdminAnalyticsSummary {
  totalConsumers: number;
  activeConsumers: number;
  inactiveConsumers: number;
  totalBillsCount: number;
  paidBillsCount: number;
  pendingBillsCount: number;
  overdueBillsCount: number;
  totalBilledAmount: number;
  totalCollectedRevenue: number;
  successfulPaymentsCount: number;
  outstandingAmount: number;
  pendingAmount: number;
  overdueAmount: number;
  averageBillAmount: number;
  collectionRatePct: number;
  totalConsumptionKwh: number;
  latestMonth: string;
  latestMonthLabel: string;
  latestMonthConsumptionKwh: number;
  latestMonthBilled: number;
  latestMonthCollected: number;
}

export interface ComputedAdminAnalytics {
  summary: AdminAnalyticsSummary;
  periodSeries: PeriodAnalyticsPoint[];
  billStatusDistribution: BillStatusDistributionItem[];
  paymentMethods: PaymentMethodBreakdownItem[];
  categoryBreakdown: CategoryConsumptionItem[];
  consumerConsumptionRanking: ConsumerConsumptionRankItem[];
  filteredConsumers: Consumer[];
  filteredReadings: MeterReading[];
  filteredBills: Bill[];
  filteredPayments: PaymentRecord[];
  availableMonths: string[];
}

const ALL_CATEGORIES: ConsumerCategory[] = ['Domestic', 'Commercial', 'Industrial'];

const PAYMENT_METHOD_SHORT_LABELS: Record<PaymentMethod, string> = {
  'UPI — SIMULATED': 'UPI',
  'Debit card — SIMULATED': 'Debit Card',
  'Credit card — SIMULATED': 'Credit Card',
  'Net banking — SIMULATED': 'Net Banking',
};

const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'UPI — SIMULATED',
  'Debit card — SIMULATED',
  'Credit card — SIMULATED',
  'Net banking — SIMULATED',
];

export function deduplicateConsumers(consumers: Consumer[]): Consumer[] {
  const seen = new Set<string>();
  const result: Consumer[] = [];
  for (const c of consumers) {
    const key = c.supabaseId || c.id;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(c);
  }
  return result;
}

export function deduplicateReadings(readings: MeterReading[]): MeterReading[] {
  const seen = new Set<string>();
  const result: MeterReading[] = [];
  for (const r of readings) {
    const key = r.supabaseId || r.id;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(r);
  }
  return result;
}

export function deduplicateBills(bills: Bill[]): Bill[] {
  const seen = new Set<string>();
  const result: Bill[] = [];
  for (const b of bills) {
    const key = b.supabaseId || b.billNumber || b.id;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(b);
  }
  return result;
}

export function deduplicatePayments(payments: PaymentRecord[]): PaymentRecord[] {
  const seen = new Set<string>();
  const result: PaymentRecord[] = [];
  for (const p of payments) {
    const key = p.supabaseId || p.transactionRef || p.id;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(p);
  }
  return result;
}

export function normalizeMonthKey(value?: string | null): string {
  if (!value) return '';
  const match = /^(\d{4}-\d{2})/.exec(value.trim());
  return match ? match[1] : '';
}

export function getPaymentMonthKey(payment: PaymentRecord): string {
  return (
    normalizeMonthKey(payment.billingMonth) ||
    normalizeMonthKey(payment.paymentDate)
  );
}

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1 + deltaMonths;
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getAvailableMonths(
  readings: MeterReading[],
  bills: Bill[],
  payments: PaymentRecord[]
): string[] {
  const months = new Set<string>();
  for (const r of readings) {
    const m = normalizeMonthKey(r.billingMonth) || normalizeMonthKey(r.readingDate);
    if (m) months.add(m);
  }
  for (const b of bills) {
    const m = normalizeMonthKey(b.billingMonth) || normalizeMonthKey(b.billDate);
    if (m) months.add(m);
  }
  for (const p of payments) {
    const m = getPaymentMonthKey(p);
    if (m) months.add(m);
  }
  return Array.from(months).sort();
}

export function resolveDateRangeBounds(
  preset: DateRangePreset,
  availableMonths: string[],
  customFrom?: string,
  customTo?: string
): { fromMonth: string | null; toMonth: string | null } {
  if (preset === 'all') {
    return { fromMonth: null, toMonth: null };
  }

  if (preset === 'custom') {
    const from = normalizeMonthKey(customFrom) || null;
    const to = normalizeMonthKey(customTo) || null;
    if (from && to && from > to) {
      return { fromMonth: to, toMonth: from };
    }
    return { fromMonth: from, toMonth: to };
  }

  const anchor =
    availableMonths[availableMonths.length - 1] ||
    new Date().toISOString().slice(0, 7);

  if (preset === 'last-3m') {
    return { fromMonth: shiftMonthKey(anchor, -2), toMonth: anchor };
  }
  if (preset === 'last-6m') {
    return { fromMonth: shiftMonthKey(anchor, -5), toMonth: anchor };
  }
  if (preset === 'last-12m') {
    return { fromMonth: shiftMonthKey(anchor, -11), toMonth: anchor };
  }
  if (preset === 'ytd') {
    const year = anchor.slice(0, 4);
    return { fromMonth: `${year}-01`, toMonth: `${year}-12` };
  }

  return { fromMonth: null, toMonth: null };
}

function isMonthInRange(
  monthKey: string,
  fromMonth: string | null,
  toMonth: string | null
): boolean {
  if (!fromMonth && !toMonth) return true;
  if (!monthKey) return false;
  if (fromMonth && monthKey < fromMonth) return false;
  if (toMonth && monthKey > toMonth) return false;
  return true;
}

export function toPeriodKey(
  monthKey: string,
  granularity: AnalyticsGranularity
): string {
  if (!monthKey) return '';
  if (granularity === 'yearly') {
    return monthKey.slice(0, 4);
  }
  if (granularity === 'quarterly') {
    const year = monthKey.slice(0, 4);
    const month = Number(monthKey.slice(5, 7));
    const quarter = Math.min(4, Math.max(1, Math.ceil(month / 3)));
    return `${year}-Q${quarter}`;
  }
  return monthKey;
}

export function formatPeriodLabel(
  periodKey: string,
  granularity: AnalyticsGranularity
): string {
  if (!periodKey) return '—';
  if (granularity === 'yearly') {
    return periodKey;
  }
  if (granularity === 'quarterly') {
    const [year, q] = periodKey.split('-');
    return q ? `${q} ${year}` : periodKey;
  }
  return formatBillingMonth(periodKey);
}

export function computeAdminAnalytics({
  consumers,
  readings,
  bills,
  payments,
  granularity = 'monthly',
  fromMonth = null,
  toMonth = null,
  categoryFilter = 'All',
}: {
  consumers: Consumer[];
  readings: MeterReading[];
  bills: Bill[];
  payments: PaymentRecord[];
  granularity?: AnalyticsGranularity;
  fromMonth?: string | null;
  toMonth?: string | null;
  categoryFilter?: CategoryFilter;
}): ComputedAdminAnalytics {
  const uniqueConsumers = deduplicateConsumers(consumers);
  const uniqueReadings = deduplicateReadings(readings);
  const uniqueBills = deduplicateBills(bills);
  const uniquePayments = deduplicatePayments(payments).filter(
    (p) => p.status === 'Success'
  );

  const availableMonths = getAvailableMonths(
    uniqueReadings,
    uniqueBills,
    uniquePayments
  );

  const consumerMap = new Map(uniqueConsumers.map((c) => [c.id, c]));
  const billMap = new Map(uniqueBills.map((b) => [b.id, b]));

  const filteredConsumers =
    categoryFilter === 'All'
      ? uniqueConsumers
      : uniqueConsumers.filter((c) => c.category === categoryFilter);

  const getConsumerCategory = (consumerId: string): ConsumerCategory | undefined =>
    consumerMap.get(consumerId)?.category;

  const filteredReadings = uniqueReadings.filter((r) => {
    const monthKey = normalizeMonthKey(r.billingMonth) || normalizeMonthKey(r.readingDate);
    if (!isMonthInRange(monthKey, fromMonth, toMonth)) return false;
    if (categoryFilter === 'All') return true;
    return getConsumerCategory(r.consumerId) === categoryFilter;
  });

  const filteredBills = uniqueBills.filter((b) => {
    const monthKey = normalizeMonthKey(b.billingMonth) || normalizeMonthKey(b.billDate);
    if (!isMonthInRange(monthKey, fromMonth, toMonth)) return false;
    if (categoryFilter === 'All') return true;
    return (b.category || getConsumerCategory(b.consumerId)) === categoryFilter;
  });

  const filteredPayments = uniquePayments.filter((p) => {
    const monthKey = getPaymentMonthKey(p);
    if (!isMonthInRange(monthKey, fromMonth, toMonth)) return false;
    if (categoryFilter === 'All') return true;
    const category =
      getConsumerCategory(p.consumerId) || billMap.get(p.billId)?.category;
    return category === categoryFilter;
  });

  const activeConsumers = filteredConsumers.filter((c) => c.status === 'Active').length;
  const inactiveConsumers = filteredConsumers.length - activeConsumers;

  const paidBills = filteredBills.filter((b) => b.status === 'Paid');
  const pendingBills = filteredBills.filter((b) => b.status === 'Pending');
  const overdueBills = filteredBills.filter((b) => b.status === 'Overdue');

  const totalBilledAmount = filteredBills.reduce((sum, b) => sum + b.totalAmount, 0);
  const totalCollectedRevenue = filteredPayments.reduce((sum, p) => sum + p.amount, 0);
  const pendingAmount = pendingBills.reduce((sum, b) => sum + b.totalAmount, 0);
  const overdueAmount = overdueBills.reduce((sum, b) => sum + b.totalAmount, 0);
  const outstandingAmount = pendingAmount + overdueAmount;
  const averageBillAmount =
    filteredBills.length > 0 ? totalBilledAmount / filteredBills.length : 0;
  const collectionRatePct =
    totalBilledAmount > 0
      ? Math.min(100, Math.round((totalCollectedRevenue / totalBilledAmount) * 1000) / 10)
      : 0;

  const totalConsumptionKwh = filteredReadings.reduce(
    (sum, r) => sum + Math.max(0, r.unitsConsumed),
    0
  );

  const filteredMonths = getAvailableMonths(
    filteredReadings,
    filteredBills,
    filteredPayments
  );
  const latestMonth = filteredMonths[filteredMonths.length - 1] || '';
  const latestMonthLabel = latestMonth ? formatBillingMonth(latestMonth) : 'No cycle data';

  const latestMonthConsumptionKwh = latestMonth
    ? filteredReadings
        .filter((r) => normalizeMonthKey(r.billingMonth) === latestMonth)
        .reduce((sum, r) => sum + Math.max(0, r.unitsConsumed), 0)
    : 0;
  const latestMonthBilled = latestMonth
    ? filteredBills
        .filter((b) => normalizeMonthKey(b.billingMonth) === latestMonth)
        .reduce((sum, b) => sum + b.totalAmount, 0)
    : 0;
  const latestMonthCollected = latestMonth
    ? filteredPayments
        .filter((p) => getPaymentMonthKey(p) === latestMonth)
        .reduce((sum, p) => sum + p.amount, 0)
    : 0;

  // Period Series (monthly | quarterly | yearly)
  const periodKeysSet = new Set<string>();
  for (const r of filteredReadings) {
    const key = toPeriodKey(
      normalizeMonthKey(r.billingMonth) || normalizeMonthKey(r.readingDate),
      granularity
    );
    if (key) periodKeysSet.add(key);
  }
  for (const b of filteredBills) {
    const key = toPeriodKey(
      normalizeMonthKey(b.billingMonth) || normalizeMonthKey(b.billDate),
      granularity
    );
    if (key) periodKeysSet.add(key);
  }
  for (const p of filteredPayments) {
    const key = toPeriodKey(getPaymentMonthKey(p), granularity);
    if (key) periodKeysSet.add(key);
  }

  const periodSeries: PeriodAnalyticsPoint[] = Array.from(periodKeysSet)
    .sort()
    .map((periodKey) => {
      const pBills = filteredBills.filter(
        (b) =>
          toPeriodKey(
            normalizeMonthKey(b.billingMonth) || normalizeMonthKey(b.billDate),
            granularity
          ) === periodKey
      );
      const pPayments = filteredPayments.filter(
        (p) => toPeriodKey(getPaymentMonthKey(p), granularity) === periodKey
      );
      const pReadings = filteredReadings.filter(
        (r) =>
          toPeriodKey(
            normalizeMonthKey(r.billingMonth) || normalizeMonthKey(r.readingDate),
            granularity
          ) === periodKey
      );

      const billed = pBills.reduce((sum, b) => sum + b.totalAmount, 0);
      const collected = pPayments.reduce((sum, p) => sum + p.amount, 0);
      const outstanding = pBills
        .filter((b) => b.status !== 'Paid')
        .reduce((sum, b) => sum + b.totalAmount, 0);
      const consumptionKwh = pReadings.reduce(
        (sum, r) => sum + Math.max(0, r.unitsConsumed),
        0
      );
      const paidBillsCount = pBills.filter((b) => b.status === 'Paid').length;
      const pendingBillsCount = pBills.filter((b) => b.status === 'Pending').length;
      const overdueBillsCount = pBills.filter((b) => b.status === 'Overdue').length;

      return {
        periodKey,
        label: formatPeriodLabel(periodKey, granularity),
        billed: Math.round(billed * 100) / 100,
        collected: Math.round(collected * 100) / 100,
        outstanding: Math.round(outstanding * 100) / 100,
        consumptionKwh,
        billsCount: pBills.length,
        paidBillsCount,
        pendingBillsCount,
        overdueBillsCount,
        paymentsCount: pPayments.length,
        avgBillAmount: pBills.length > 0 ? Math.round((billed / pBills.length) * 100) / 100 : 0,
      };
    });

  // Bill status distribution
  const totalBillsCount = filteredBills.length;
  const billStatusDistribution: BillStatusDistributionItem[] = (
    [
      { status: 'Paid' as const, items: paidBills },
      { status: 'Pending' as const, items: pendingBills },
      { status: 'Overdue' as const, items: overdueBills },
    ]
  ).map(({ status, items }) => ({
    status,
    count: items.length,
    amount: items.reduce((sum, b) => sum + b.totalAmount, 0),
    sharePct:
      totalBillsCount > 0
        ? Math.round((items.length / totalBillsCount) * 1000) / 10
        : 0,
  }));

  // Payment method breakdown
  const paymentMethods: PaymentMethodBreakdownItem[] = ALL_PAYMENT_METHODS.map(
    (method) => {
      const matching = filteredPayments.filter((p) => p.method === method);
      const amount = matching.reduce((sum, p) => sum + p.amount, 0);
      return {
        method,
        shortLabel: PAYMENT_METHOD_SHORT_LABELS[method],
        count: matching.length,
        amount,
        sharePct:
          totalCollectedRevenue > 0
            ? Math.round((amount / totalCollectedRevenue) * 1000) / 10
            : 0,
      };
    }
  );

  // Category consumption & connection breakdown
  const categoryBreakdown: CategoryConsumptionItem[] = ALL_CATEGORIES.map((category) => {
    const catConsumers = uniqueConsumers.filter((c) => c.category === category);
    const activeCount = catConsumers.filter((c) => c.status === 'Active').length;
    const catReadings = filteredReadings.filter(
      (r) => getConsumerCategory(r.consumerId) === category
    );
    const catBills = filteredBills.filter(
      (b) => (b.category || getConsumerCategory(b.consumerId)) === category
    );
    const unitsKwh = catReadings.reduce(
      (sum, r) => sum + Math.max(0, r.unitsConsumed),
      0
    );
    const billedAmount = catBills.reduce((sum, b) => sum + b.totalAmount, 0);

    return {
      category,
      consumerCount: catConsumers.length,
      activeConsumerCount: activeCount,
      readingCount: catReadings.length,
      unitsKwh,
      sharePct:
        totalConsumptionKwh > 0
          ? Math.round((unitsKwh / totalConsumptionKwh) * 1000) / 10
          : 0,
      billedAmount,
    };
  });

  // Consumer consumption comparisons (derived strictly from persisted meter readings)
  const readingBuckets = new Map<string, MeterReading[]>();
  for (const r of filteredReadings) {
    const list = readingBuckets.get(r.consumerId) || [];
    list.push(r);
    readingBuckets.set(r.consumerId, list);
  }

  const consumerConsumptionRanking: ConsumerConsumptionRankItem[] = Array.from(
    readingBuckets.entries()
  )
    .map(([consumerId, list]) => {
      const consumer = consumerMap.get(consumerId);
      const totalUnitsKwh = list.reduce(
        (sum, r) => sum + Math.max(0, r.unitsConsumed),
        0
      );
      const latest = [...list].sort((a, b) =>
        b.billingMonth.localeCompare(a.billingMonth)
      )[0];
      return {
        consumerId,
        consumerName: consumer?.fullName || consumerId,
        category: consumer?.category || 'Domestic',
        status: consumer?.status || 'Active',
        readingsCount: list.length,
        totalUnitsKwh,
        avgUnitsKwh: list.length > 0 ? Math.round(totalUnitsKwh / list.length) : 0,
        latestMonth: latest?.billingMonth || '',
        sharePct:
          totalConsumptionKwh > 0
            ? Math.round((totalUnitsKwh / totalConsumptionKwh) * 1000) / 10
            : 0,
      };
    })
    .sort((a, b) => b.totalUnitsKwh - a.totalUnitsKwh);

  return {
    summary: {
      totalConsumers: filteredConsumers.length,
      activeConsumers,
      inactiveConsumers,
      totalBillsCount,
      paidBillsCount: paidBills.length,
      pendingBillsCount: pendingBills.length,
      overdueBillsCount: overdueBills.length,
      totalBilledAmount,
      totalCollectedRevenue,
      successfulPaymentsCount: filteredPayments.length,
      outstandingAmount,
      pendingAmount,
      overdueAmount,
      averageBillAmount,
      collectionRatePct,
      totalConsumptionKwh,
      latestMonth,
      latestMonthLabel,
      latestMonthConsumptionKwh,
      latestMonthBilled,
      latestMonthCollected,
    },
    periodSeries,
    billStatusDistribution,
    paymentMethods,
    categoryBreakdown,
    consumerConsumptionRanking,
    filteredConsumers,
    filteredReadings,
    filteredBills,
    filteredPayments,
    availableMonths,
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportAdminCsvReport({
  role,
  filename,
  headers,
  rows,
}: {
  role?: UserRole | null;
  filename: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
}): { ok: boolean; error?: string } {
  if (role !== 'admin') {
    return {
      ok: false,
      error: 'Only authenticated Admin accounts can export utility-wide CSV reports.',
    };
  }

  const csvLines = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')),
  ];
  const csvContent = csvLines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { ok: true };
}
