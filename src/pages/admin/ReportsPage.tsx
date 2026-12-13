import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BillStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { Bill, BillStatus } from '../../types/models';
import {
  AnalyticsGranularity,
  CategoryFilter,
  DateRangePreset,
  computeAdminAnalytics,
  exportAdminCsvReport,
  resolveDateRangeBounds,
} from '../../utils/adminAnalytics';
import {
  formatBillingMonth,
  formatDateShort,
  formatDateTime,
  formatINR,
  formatINRDecimals,
  formatNumber,
} from '../../utils/formatters';

interface ReportsPageProps {
  onPreviewBill: (bill: Bill) => void;
}

const CAT_COLORS = ['#101C2C', '#3B82F6', '#A3E635'];

export function ReportsPage({ onPreviewBill }: ReportsPageProps) {
  const {
    session,
    consumers,
    readings,
    bills,
    payments,
    readingsLoading,
    billsLoading,
    paymentsLoading,
    notify,
    refreshMeterReadings,
    refreshPayments,
  } = useVolterraStore();

  const [granularity, setGranularity] = useState<AnalyticsGranularity>('monthly');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [billTab, setBillTab] = useState<BillStatus>('Paid');

  const isAdmin = session?.role === 'admin';
  const isSupabaseAdmin =
    session?.authSource === 'supabase' && session?.role === 'admin';
  const isSyncing = isSupabaseAdmin && (readingsLoading || billsLoading || paymentsLoading);

  const syncReportsData = useCallback(async () => {
    if (!isSupabaseAdmin) return;
    await refreshMeterReadings();
    await refreshPayments();
  }, [isSupabaseAdmin, refreshMeterReadings, refreshPayments]);

  useEffect(() => {
    if (isSupabaseAdmin) {
      void syncReportsData();
    }
  }, [isSupabaseAdmin, syncReportsData]);

  const baseAnalytics = useMemo(
    () =>
      computeAdminAnalytics({
        consumers,
        readings,
        bills,
        payments,
        granularity: 'monthly',
      }),
    [consumers, readings, bills, payments]
  );

  const rangeBounds = useMemo(
    () =>
      resolveDateRangeBounds(
        datePreset,
        baseAnalytics.availableMonths,
        customFrom,
        customTo
      ),
    [datePreset, baseAnalytics.availableMonths, customFrom, customTo]
  );

  const analytics = useMemo(
    () =>
      computeAdminAnalytics({
        consumers,
        readings,
        bills,
        payments,
        granularity,
        fromMonth: rangeBounds.fromMonth,
        toMonth: rangeBounds.toMonth,
        categoryFilter,
      }),
    [
      consumers,
      readings,
      bills,
      payments,
      granularity,
      rangeBounds.fromMonth,
      rangeBounds.toMonth,
      categoryFilter,
    ]
  );

  const {
    summary,
    periodSeries,
    paymentMethods,
    categoryBreakdown,
    consumerConsumptionRanking,
    filteredBills,
    filteredPayments,
  } = analytics;

  const consumerMap = useMemo(
    () => new Map(consumers.map((c) => [c.id, c])),
    [consumers]
  );

  const paidBills = useMemo(
    () => filteredBills.filter((b) => b.status === 'Paid'),
    [filteredBills]
  );
  const pendingBills = useMemo(
    () => filteredBills.filter((b) => b.status === 'Pending'),
    [filteredBills]
  );
  const overdueBills = useMemo(
    () => filteredBills.filter((b) => b.status === 'Overdue'),
    [filteredBills]
  );

  const tabBills =
    billTab === 'Paid'
      ? paidBills
      : billTab === 'Pending'
      ? pendingBills
      : overdueBills;

  const sortedFilteredPayments = useMemo(
    () =>
      [...filteredPayments].sort((a, b) =>
        b.paymentDate.localeCompare(a.paymentDate)
      ),
    [filteredPayments]
  );

  const activeRangeLabel = useMemo(() => {
    if (!rangeBounds.fromMonth && !rangeBounds.toMonth) {
      return 'All billing cycles';
    }
    const startLabel = rangeBounds.fromMonth
      ? formatBillingMonth(rangeBounds.fromMonth)
      : 'Start';
    const endLabel = rangeBounds.toMonth
      ? formatBillingMonth(rangeBounds.toMonth)
      : 'Latest';
    return `${startLabel} – ${endLabel}`;
  }, [rangeBounds.fromMonth, rangeBounds.toMonth]);

  const hasActiveFilters =
    datePreset !== 'all' || categoryFilter !== 'All' || granularity !== 'monthly';

  const resetFilters = () => {
    setGranularity('monthly');
    setDatePreset('all');
    setCustomFrom('');
    setCustomTo('');
    setCategoryFilter('All');
  };

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-[#EF4444] mx-auto" />
        <h2 className="text-base font-semibold text-[#172B3A]">
          Administrator Access Required
        </h2>
        <p className="text-xs text-[#718096]">
          Utility-wide analytics and CSV report exports are restricted to authorized Board Admin accounts.
        </p>
      </div>
    );
  }

  const runCsvExport = (
    filename: string,
    headers: string[],
    rows: Array<Array<string | number | null | undefined>>,
    reportLabel: string
  ) => {
    if (rows.length === 0) {
      notify({
        type: 'warning',
        title: 'Nothing to Export',
        description: `No ${reportLabel.toLowerCase()} records match the current filters.`,
      });
      return;
    }

    const result = exportAdminCsvReport({
      role: session?.role,
      filename,
      headers,
      rows,
    });

    if (!result.ok) {
      notify({
        type: 'error',
        title: 'Export Blocked',
        description: result.error || 'Insufficient permissions for CSV export.',
      });
      return;
    }

    notify({
      type: 'success',
      title: `${reportLabel} Exported`,
      description: `Downloaded ${rows.length} row${rows.length === 1 ? '' : 's'} as ${filename}.`,
    });
  };

  const handleExportBillsCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    runCsvExport(
      `volterra-bills-${granularity}-${today}.csv`,
      [
        'Bill Number',
        'Consumer ID',
        'Consumer Name',
        'Category',
        'Billing Month',
        'Previous Reading (kWh)',
        'Current Reading (kWh)',
        'Units (kWh)',
        'Energy Charge (INR)',
        'Fixed Charge (INR)',
        'Tax (INR)',
        'Late Fee (INR)',
        'Total Amount (INR)',
        'Status',
        'Bill Date',
        'Due Date',
      ],
      filteredBills.map((b) => [
        b.billNumber,
        b.consumerId,
        consumerMap.get(b.consumerId)?.fullName || '',
        b.category,
        b.billingMonth,
        b.previousReading,
        b.currentReading,
        b.unitsConsumed,
        b.energyCharge,
        b.fixedCharge,
        b.taxAmount,
        b.lateFee,
        b.totalAmount,
        b.status,
        b.billDate,
        b.dueDate,
      ]),
      'Bills Report'
    );
  };

  const handleExportPaymentsCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    runCsvExport(
      `volterra-payments-${granularity}-${today}.csv`,
      [
        'Transaction Ref',
        'Consumer ID',
        'Consumer Name',
        'Bill Number',
        'Billing Month',
        'Payment Method',
        'Status',
        'Payment Timestamp',
        'Amount (INR)',
      ],
      sortedFilteredPayments.map((p) => [
        p.transactionRef,
        p.consumerId,
        p.consumerName,
        p.billNumber,
        p.billingMonth,
        p.method,
        p.status,
        p.paymentDate,
        p.amount,
      ]),
      'Payments Report'
    );
  };

  const handleExportPeriodSummaryCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    runCsvExport(
      `volterra-analytics-${granularity}-${today}.csv`,
      [
        'Period Key',
        'Period Label',
        'Bills Generated',
        'Paid Bills',
        'Pending Bills',
        'Overdue Bills',
        'Total Billed (INR)',
        'Collected Revenue (INR)',
        'Outstanding (INR)',
        'Average Bill (INR)',
        'Consumption (kWh)',
        'Successful Payments',
      ],
      periodSeries.map((row) => [
        row.periodKey,
        row.label,
        row.billsCount,
        row.paidBillsCount,
        row.pendingBillsCount,
        row.overdueBillsCount,
        row.billed,
        row.collected,
        row.outstanding,
        row.avgBillAmount,
        row.consumptionKwh,
        row.paymentsCount,
      ]),
      'Period Analytics Summary'
    );
  };

  const handleExportConsumptionCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    runCsvExport(
      `volterra-consumption-comparison-${today}.csv`,
      [
        'Consumer ID',
        'Consumer Name',
        'Category',
        'Connection Status',
        'Readings Count',
        'Total Consumption (kWh)',
        'Avg per Cycle (kWh)',
        'Consumption Share (%)',
        'Latest Cycle',
      ],
      consumerConsumptionRanking.map((item) => [
        item.consumerId,
        item.consumerName,
        item.category,
        item.status,
        item.readingsCount,
        item.totalUnitsKwh,
        item.avgUnitsKwh,
        item.sharePct,
        item.latestMonth,
      ]),
      'Consumption Comparison'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-[#172B3A]">
              Utility Analytics &amp; Reports
            </h2>
            {isSyncing && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white border border-[#E5EAF0] text-[#718096]">
                <Loader2 className="w-3 h-3 animate-spin text-[#101C2C]" />
                Syncing Supabase records...
              </span>
            )}
          </div>
          <p className="text-sm text-[#718096] mt-0.5">
            {activeRangeLabel} · {categoryFilter === 'All' ? 'All tariff categories' : `${categoryFilter} connections`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSupabaseAdmin && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncReportsData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          )}
          <button
            type="button"
            onClick={handleExportPeriodSummaryCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#101C2C]" />
            Export Summary CSV
          </button>
          <button
            type="button"
            onClick={handleExportPaymentsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#16A34A]" />
            Export Payments CSV
          </button>
          <button
            type="button"
            onClick={handleExportBillsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#A3E635]" />
            Export Bills CSV
          </button>
        </div>
      </div>

      {/* Filter Bar: Period Granularity + Date Range + Category */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Granularity Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#718096] mr-1">
              <Calendar className="w-3.5 h-3.5" />
              Period View:
            </span>
            <div className="inline-flex items-center gap-1 p-1 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
              {(
                [
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'quarterly', label: 'Quarterly' },
                  { id: 'yearly', label: 'Yearly' },
                ] as const
              ).map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => setGranularity(view.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    granularity === view.id
                      ? 'bg-[#101C2C] text-white'
                      : 'text-[#718096] hover:text-[#172B3A]'
                  }`}
                >
                  {view.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date Range Presets + Category Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#718096]" />
              <label htmlFor="report-date-preset" className="text-xs text-[#718096]">
                Date Range:
              </label>
              <select
                id="report-date-preset"
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value as DateRangePreset)}
                className="px-2.5 py-1.5 text-xs bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:border-[#101C2C]"
              >
                <option value="all">All Time</option>
                <option value="last-3m">Last 3 Months</option>
                <option value="last-6m">Last 6 Months</option>
                <option value="last-12m">Last 12 Months</option>
                <option value="ytd">Year to Date</option>
                <option value="custom">Custom Months</option>
              </select>
            </div>

            {datePreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  aria-label="From billing month"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-white border border-[#E5EAF0] rounded-lg text-[#172B3A]"
                />
                <span className="text-xs text-[#718096]">to</span>
                <input
                  type="month"
                  aria-label="To billing month"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-white border border-[#E5EAF0] rounded-lg text-[#172B3A]"
                />
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <label htmlFor="report-category" className="text-xs text-[#718096]">
                Category:
              </label>
              <select
                id="report-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
                className="px-2.5 py-1.5 text-xs bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:border-[#101C2C]"
              >
                <option value="All">All Categories</option>
                <option value="Domestic">Domestic</option>
                <option value="Commercial">Commercial</option>
                <option value="Industrial">Industrial</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#718096] hover:text-[#172B3A] bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filtered Financial & Energy KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Collected Revenue</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#16A34A] mt-1">
            {formatINRDecimals(summary.totalCollectedRevenue)}
          </p>
          <p className="text-xs font-mono-tabular text-[#718096] mt-1">
            {summary.successfulPaymentsCount} successful payment
            {summary.successfulPaymentsCount === 1 ? '' : 's'} · {summary.collectionRatePct}% collected
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Total Billed vs Average</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-1">
            {formatINRDecimals(summary.totalBilledAmount)}
          </p>
          <p className="text-xs font-mono-tabular text-[#718096] mt-1">
            Avg bill: {formatINRDecimals(summary.averageBillAmount)} ({summary.totalBillsCount} bills)
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Outstanding Receivable</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-1">
            {formatINRDecimals(summary.outstandingAmount)}
          </p>
          <p className="text-xs font-mono-tabular text-[#718096] mt-1">
            {summary.pendingBillsCount + summary.overdueBillsCount} unpaid invoices
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Total Electricity Consumed</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-1">
            {formatNumber(summary.totalConsumptionKwh)}{' '}
            <span className="text-xs font-normal text-[#718096]">kWh</span>
          </p>
          <p className="text-xs text-[#718096] mt-1">
            Across {analytics.filteredReadings.length} meter reading
            {analytics.filteredReadings.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Preserved Status Summary Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Paid Bills</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#16A34A] mt-1">
            {paidBills.length}
          </p>
          <p className="text-xs font-mono-tabular text-[#718096] mt-1">
            {formatINRDecimals(paidBills.reduce((s, b) => s + b.totalAmount, 0))} settled
          </p>
        </div>
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Pending Bills</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#F59E0B] mt-1">
            {pendingBills.length}
          </p>
          <p className="text-xs font-mono-tabular text-[#718096] mt-1">
            {formatINRDecimals(pendingBills.reduce((s, b) => s + b.totalAmount, 0))} within due window
          </p>
        </div>
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Overdue Bills</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#EF4444] mt-1">
            {overdueBills.length}
          </p>
          <p className="text-xs font-mono-tabular text-[#718096] mt-1">
            {formatINRDecimals(overdueBills.reduce((s, b) => s + b.totalAmount, 0))} overdue receivable
          </p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            {granularity === 'yearly'
              ? 'Yearly Revenue Chart'
              : granularity === 'quarterly'
              ? 'Quarterly Revenue Chart'
              : 'Monthly Revenue Chart'}
          </h3>
          <p className="text-xs text-[#718096] mb-4">Collected vs Total Billed (₹)</p>
          {periodSeries.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#718096' }}
                    tickFormatter={(v) =>
                      v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                    }
                  />
                  <Tooltip formatter={(val) => formatINRDecimals(Number(val))} />
                  <Bar dataKey="billed" name="Total Billed" fill="#1B2A3B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name="Collected Revenue" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0]">
              No revenue records in the selected range.
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            {granularity === 'yearly'
              ? 'Yearly Consumption Chart'
              : granularity === 'quarterly'
              ? 'Quarterly Consumption Chart'
              : 'Monthly Consumption Chart'}
          </h3>
          <p className="text-xs text-[#718096] mb-4">Total units metered (kWh)</p>
          {periodSeries.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={periodSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
                  <Tooltip formatter={(val) => `${formatNumber(Number(val))} kWh`} />
                  <Line
                    type="monotone"
                    dataKey="consumptionKwh"
                    name="Consumption (kWh)"
                    stroke="#101C2C"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#A3E635', stroke: '#101C2C', strokeWidth: 1.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0]">
              No meter readings in the selected range.
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            Category Consumption Breakdown
          </h3>
          <p className="text-xs text-[#718096] mb-2">
            Domestic vs Commercial vs Industrial (kWh)
          </p>
          {summary.totalConsumptionKwh > 0 || summary.totalConsumers > 0 ? (
            <>
              <div className="h-44 flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={
                        summary.totalConsumptionKwh > 0
                          ? categoryBreakdown.map((c) => ({
                              name: c.category,
                              value: c.unitsKwh,
                            }))
                          : categoryBreakdown.map((c) => ({
                              name: c.category,
                              value: c.consumerCount,
                            }))
                      }
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.map((_, i) => (
                        <Cell key={i} fill={CAT_COLORS[i]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) =>
                        summary.totalConsumptionKwh > 0
                          ? `${formatNumber(Number(val))} kWh`
                          : `${val} consumers`
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5EAF0] text-xs">
                {categoryBreakdown.map((d, idx) => (
                  <div key={d.category}>
                    <div className="flex items-center gap-1.5 text-[#718096]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CAT_COLORS[idx] }}
                      />
                      <span className="truncate">{d.category}</span>
                    </div>
                    <p className="font-semibold font-mono-tabular text-[#172B3A] pl-4 mt-0.5">
                      {formatNumber(d.unitsKwh)} kWh
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[#718096] pl-4">
                      {d.consumerCount} conn. ({d.sharePct}%)
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#718096]">
              No category data available.
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: Bill Generation Trend & Payment Method Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            Bill Generation &amp; Settlement Trend
          </h3>
          <p className="text-xs text-[#718096] mb-4">
            Paid, Pending, and Overdue bills generated per {granularity.replace('ly', '')}
          </p>
          {periodSeries.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#718096' }} />
                  <Tooltip />
                  <Bar dataKey="paidBillsCount" name="Paid" stackId="s" fill="#16A34A" />
                  <Bar dataKey="pendingBillsCount" name="Pending" stackId="s" fill="#F59E0B" />
                  <Bar
                    dataKey="overdueBillsCount"
                    name="Overdue"
                    stackId="s"
                    fill="#EF4444"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0]">
              No generated bills in the selected range.
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Payment Method Breakdown
            </h3>
            <p className="text-xs text-[#718096] mb-4">
              Simulated collection channels ({summary.successfulPaymentsCount} successful payments)
            </p>
            <div className="space-y-3.5">
              {paymentMethods.map((pm) => (
                <div key={pm.method} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-[#172B3A]">
                      {pm.shortLabel}{' '}
                      <span className="text-[#718096] font-normal">
                        ({pm.count} txn{pm.count === 1 ? '' : 's'})
                      </span>
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#172B3A]">
                      {formatINRDecimals(pm.amount)} · {pm.sharePct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F4F7F8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#101C2C]"
                      style={{ width: `${Math.min(100, pm.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E5EAF0] flex items-center justify-between text-xs">
            <span className="text-[#718096]">Total Collected vs Billed</span>
            <span className="font-mono-tabular font-semibold text-[#172B3A]">
              {formatINR(summary.totalCollectedRevenue)} / {formatINR(summary.totalBilledAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Consumer Consumption Comparison Table */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Consumer Consumption Comparison ({consumerConsumptionRanking.length} accounts)
            </h3>
            <p className="text-xs text-[#718096]">
              Ranked by persisted meter_readings kWh within selected period
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportConsumptionCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F4F7F8] border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-white transition-colors self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Export Consumption CSV
          </button>
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs min-w-[680px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-[#718096] sticky top-0">
              <tr>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Consumer ID</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Name</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Category</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Readings</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Total kWh</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Avg / Cycle</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {consumerConsumptionRanking.map((row) => (
                <tr key={row.consumerId} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#101C2C]">
                    {row.consumerId}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-[#172B3A]">
                    {row.consumerName}
                  </td>
                  <td className="py-2.5 px-4 text-[#718096]">{row.category}</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular">
                    {row.readingsCount}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-[#101C2C]">
                    {formatNumber(row.totalUnitsKwh)} kWh
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-[#718096]">
                    {formatNumber(row.avgUnitsKwh)} kWh
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-[#718096]">
                    {row.sharePct}%
                  </td>
                </tr>
              ))}
              {consumerConsumptionRanking.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#718096]">
                    No meter readings recorded for the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Paid / Pending / Overdue Bills Breakdown (Preserved) */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Bills by Settlement Status
            </h3>
            <p className="text-xs text-[#718096]">
              Inspect Paid, Pending, and Overdue accounts in the active range
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
            {(['Paid', 'Pending', 'Overdue'] as BillStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setBillTab(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  billTab === status
                    ? 'bg-white text-[#101C2C] shadow-xs'
                    : 'text-[#718096] hover:text-[#172B3A]'
                }`}
              >
                {status} (
                {status === 'Paid'
                  ? paidBills.length
                  : status === 'Pending'
                  ? pendingBills.length
                  : overdueBills.length}
                )
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs min-w-[760px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-[#718096] sticky top-0">
              <tr>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Bill No.</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Consumer</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Month</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Units</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Due Date</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Status</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Total</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {tabBills.map((bill) => (
                <tr key={bill.id} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#101C2C] whitespace-nowrap">
                    {bill.billNumber}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    {consumerMap.get(bill.consumerId)?.fullName || bill.consumerId}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">{formatBillingMonth(bill.billingMonth)}</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular whitespace-nowrap">
                    {formatNumber(bill.unitsConsumed)} kWh
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[#718096] whitespace-nowrap">
                    {formatDateShort(bill.dueDate)}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <BillStatusLabel status={bill.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap">
                    {formatINRDecimals(bill.totalAmount)}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onPreviewBill(bill)}
                      className="font-semibold text-[#101C2C] hover:underline whitespace-nowrap"
                    >
                      Preview
                    </button>
                  </td>
                </tr>
              ))}
              {tabBills.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-[#718096]">
                    No bills in {billTab} status for the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment History Table (Preserved) */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Payment History ({sortedFilteredPayments.length} transactions)
            </h3>
            <p className="text-xs text-[#718096]">
              Complete simulated settlement log for active range
            </p>
          </div>
        </div>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs min-w-[720px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-[#718096] sticky top-0">
              <tr>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Reference</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Consumer</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Bill No.</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Channel</th>
                <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Timestamp</th>
                <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {sortedFilteredPayments.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#101C2C]">
                    {p.transactionRef}
                  </td>
                  <td className="py-2.5 px-4">{p.consumerName}</td>
                  <td className="py-2.5 px-4 font-mono-tabular">{p.billNumber}</td>
                  <td className="py-2.5 px-4 text-[#718096]">{p.method}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[#718096]">
                    {formatDateTime(p.paymentDate)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-[#16A34A]">
                    {formatINRDecimals(p.amount)}
                  </td>
                </tr>
              ))}
              {sortedFilteredPayments.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#718096]">
                    No simulated payment records match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
