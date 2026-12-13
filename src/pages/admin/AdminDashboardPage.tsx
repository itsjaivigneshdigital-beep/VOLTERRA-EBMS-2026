import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Gauge,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NotificationsPanel } from '../../components/NotificationsPanel';
import { BillStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { AdminRoute } from '../../layouts/PortalLayout';
import { Bill } from '../../types/models';
import {
  AnalyticsGranularity,
  computeAdminAnalytics,
  deduplicateBills,
  deduplicatePayments,
  deduplicateReadings,
} from '../../utils/adminAnalytics';
import {
  formatBillingMonth,
  formatDateShort,
  formatINR,
  formatINRDecimals,
  formatNumber,
} from '../../utils/formatters';
import { getAdminNotificationSummary } from '../../utils/notificationsEngine';

interface AdminDashboardPageProps {
  onNavigate: (route: AdminRoute) => void;
  onPreviewBill: (bill: Bill) => void;
}

const CATEGORY_COLORS = ['#101C2C', '#3B82F6', '#A3E635'];

const STATUS_BAR_STYLES: Record<'Paid' | 'Pending' | 'Overdue', string> = {
  Paid: 'bg-[#16A34A]',
  Pending: 'bg-[#F59E0B]',
  Overdue: 'bg-[#EF4444]',
};

export function AdminDashboardPage({
  onNavigate,
  onPreviewBill,
}: AdminDashboardPageProps) {
  const {
    session,
    consumers,
    readings,
    bills,
    payments,
    readingsLoading,
    billsLoading,
    paymentsLoading,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    refreshMeterReadings,
    refreshPayments,
  } = useVolterraStore();

  const [trendGranularity, setTrendGranularity] =
    useState<AnalyticsGranularity>('monthly');

  const isSupabaseAdmin =
    session?.authSource === 'supabase' && session?.role === 'admin';
  const isSyncing = isSupabaseAdmin && (readingsLoading || billsLoading || paymentsLoading);

  const syncAllAdminData = useCallback(async () => {
    if (!isSupabaseAdmin) return;
    await refreshMeterReadings();
    await refreshPayments();
  }, [isSupabaseAdmin, refreshMeterReadings, refreshPayments]);

  useEffect(() => {
    if (isSupabaseAdmin) {
      void syncAllAdminData();
    }
  }, [isSupabaseAdmin, syncAllAdminData]);

  const analytics = useMemo(
    () =>
      computeAdminAnalytics({
        consumers,
        readings,
        bills,
        payments,
        granularity: trendGranularity,
      }),
    [consumers, readings, bills, payments, trendGranularity]
  );

  const adminNotificationSummary = useMemo(
    () => getAdminNotificationSummary(bills, payments),
    [bills, payments]
  );

  const { summary, periodSeries, billStatusDistribution, paymentMethods, categoryBreakdown, consumerConsumptionRanking } =
    analytics;

  const consumerMap = useMemo(
    () => new Map(analytics.filteredConsumers.map((c) => [c.id, c])),
    [analytics.filteredConsumers]
  );

  const recentPayments = useMemo(
    () =>
      [...deduplicatePayments(payments)]
        .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
        .slice(0, 5),
    [payments]
  );

  const recentReadings = useMemo(
    () =>
      [...deduplicateReadings(readings)]
        .sort((a, b) => b.readingDate.localeCompare(a.readingDate))
        .slice(0, 5),
    [readings]
  );

  const unpaidBills = useMemo(
    () =>
      deduplicateBills(bills)
        .filter((b) => b.status === 'Pending' || b.status === 'Overdue')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 6),
    [bills]
  );

  const topConsumerMaxKwh = consumerConsumptionRanking[0]?.totalUnitsKwh || 0;

  return (
    <div className="space-y-6">
      {/* Header + Quick Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-[#172B3A]">
              Utility Operations Overview
            </h2>
            {isSyncing && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white border border-[#E5EAF0] text-[#718096]">
                <Loader2 className="w-3 h-3 animate-spin text-[#101C2C]" />
                Syncing live data...
              </span>
            )}
          </div>
          <p className="text-sm text-[#718096] mt-0.5">
            Latest billing cycle: {summary.latestMonthLabel} · {summary.activeConsumers} active connections monitored
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSupabaseAdmin && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncAllAdminData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('consumers')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Consumer
          </button>
          <button
            type="button"
            onClick={() => onNavigate('readings')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
          >
            <Gauge className="w-3.5 h-3.5" />
            Record Reading
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Reports &amp; CSV
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bills')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-[#A3E635]" />
            Generate Bills
          </button>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Total Consumers</span>
            <Users className="w-4 h-4 text-[#718096]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {formatNumber(summary.totalConsumers)}
          </p>
          <p className="text-xs text-[#16A34A] mt-1 font-medium">
            {summary.activeConsumers} active · {summary.inactiveConsumers} inactive
          </p>
          <p className="text-[11px] text-[#718096] mt-1">
            {categoryBreakdown
              .map((c) => `${c.category.slice(0, 3)}: ${c.consumerCount}`)
              .join(' · ')}
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Total Bills Generated</span>
            <FileText className="w-4 h-4 text-[#718096]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {formatNumber(summary.totalBillsCount)}
          </p>
          <p className="text-xs mt-1 font-medium">
            <span className="text-[#16A34A]">{summary.paidBillsCount} paid</span>
            {' · '}
            <span className="text-[#D97706]">{summary.pendingBillsCount} pending</span>
            {' · '}
            <span className="text-[#EF4444]">{summary.overdueBillsCount} overdue</span>
          </p>
          <p className="text-[11px] text-[#718096] mt-1 font-mono-tabular">
            Total billed: {formatINRDecimals(summary.totalBilledAmount)}
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Total Simulated Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {formatINRDecimals(summary.totalCollectedRevenue)}
          </p>
          <p className="text-xs text-[#16A34A] mt-1 font-medium">
            {summary.successfulPaymentsCount} successful payment
            {summary.successfulPaymentsCount === 1 ? '' : 's'}
          </p>
          <p className="text-[11px] text-[#718096] mt-1 font-mono-tabular">
            Collection rate: {summary.collectionRatePct}% of billed
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Outstanding Bill Amount</span>
            <Clock className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {formatINRDecimals(summary.outstandingAmount)}
          </p>
          <p className="text-xs mt-1 font-medium">
            <span className="text-[#D97706]">
              {formatINR(summary.pendingAmount)} pending
            </span>
            {' · '}
            <span className="text-[#EF4444]">
              {formatINR(summary.overdueAmount)} overdue
            </span>
          </p>
          <p className="text-[11px] text-[#718096] mt-1">
            {summary.pendingBillsCount + summary.overdueBillsCount} unpaid invoices
          </p>
        </div>
      </div>

      {/* Secondary Operational & Analytics KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl px-5 py-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#718096]">
              Monthly Consumption ({summary.latestMonthLabel})
            </p>
            <p className="text-lg font-bold font-mono-tabular text-[#172B3A] mt-1">
              {formatNumber(summary.latestMonthConsumptionKwh)}{' '}
              <span className="text-xs font-normal text-[#718096]">kWh</span>
            </p>
            <p className="text-[11px] text-[#718096] font-mono-tabular">
              Cumulative metered: {formatNumber(summary.totalConsumptionKwh)} kWh
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 text-[#101C2C]" />
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl px-5 py-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#718096]">Average Bill Amount</p>
            <p className="text-lg font-bold font-mono-tabular text-[#172B3A] mt-1">
              {formatINRDecimals(summary.averageBillAmount)}
            </p>
            <p className="text-[11px] text-[#718096]">
              Across {summary.totalBillsCount} generated bill
              {summary.totalBillsCount === 1 ? '' : 's'}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-[#101C2C]" />
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl px-5 py-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#718096]">
              Latest Cycle Collection ({summary.latestMonthLabel})
            </p>
            <p className="text-lg font-bold font-mono-tabular text-[#16A34A] mt-1">
              {formatINRDecimals(summary.latestMonthCollected)}
            </p>
            <p className="text-[11px] text-[#718096] font-mono-tabular">
              Billed this cycle: {formatINRDecimals(summary.latestMonthBilled)}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl px-5 py-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#718096]">Connection Types</p>
            <p className="text-sm font-semibold text-[#172B3A] mt-1 font-mono-tabular">
              {categoryBreakdown
                .map((c) => `${c.category.slice(0, 3)} ${c.activeConsumerCount}/${c.consumerCount}`)
                .join(' · ')}
            </p>
            <p className="text-[11px] text-[#718096] mt-0.5">
              Active / total meters by tariff slab
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4 text-[#101C2C]" />
          </div>
        </div>
      </div>

      {/* Operations Alerts & Notification Summary (Phase 5 Preserved) */}
      <NotificationsPanel
        role="admin"
        notifications={notifications}
        unreadCount={unreadNotificationCount}
        summary={adminNotificationSummary}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        onViewBill={(billId) => {
          const matched = bills.find((b) => b.id === billId);
          if (matched) onPreviewBill(matched);
        }}
        onNavigateSection={(target) => onNavigate(target)}
      />

      {/* Revenue, Consumption & Billing Analytics Header + Granularity Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h3 className="text-base font-bold text-[#172B3A]">
            Revenue, Consumption &amp; Billing Analytics
          </h3>
          <p className="text-xs text-[#718096]">
            Derived from persisted consumers, meter readings, bills, and simulated payments
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E5EAF0] rounded-lg self-start sm:self-auto">
          {(
            [
              { id: 'monthly', label: 'Monthly View' },
              { id: 'yearly', label: 'Yearly View' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTrendGranularity(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                trendGranularity === opt.id
                  ? 'bg-[#101C2C] text-white'
                  : 'text-[#718096] hover:text-[#172B3A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Charts Row: Revenue + Consumption + Billing & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Chart (Billed vs Collected) */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-semibold text-[#172B3A]">
                {trendGranularity === 'yearly' ? 'Yearly Revenue Trend' : 'Monthly Revenue Trend'}
              </h4>
              <p className="text-xs text-[#718096]">Total billed vs collected (₹)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#172B3A] hover:underline inline-flex items-center gap-1"
            >
              Reports <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          {periodSeries.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#718096' }}
                    axisLine={{ stroke: '#E5EAF0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#718096' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                    }
                  />
                  <Tooltip
                    formatter={(value) => formatINRDecimals(Number(value))}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5EAF0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="billed" name="Total Billed" fill="#101C2C" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name="Collected" fill="#A3E635" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0]">
              No billing or payment records available yet.
            </div>
          )}
        </div>

        {/* Consumption Trend Chart */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-[#172B3A]">
              {trendGranularity === 'yearly'
                ? 'Yearly Consumption Trend'
                : 'Monthly Consumption Trend'}
            </h4>
            <p className="text-xs text-[#718096]">Persisted meter readings load (kWh)</p>
          </div>
          {periodSeries.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="kwhFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#101C2C" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#101C2C" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#718096' }}
                    axisLine={{ stroke: '#E5EAF0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#718096' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => `${formatNumber(Number(value))} kWh`}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5EAF0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="consumptionKwh"
                    name="Consumption (kWh)"
                    stroke="#101C2C"
                    strokeWidth={2}
                    fill="url(#kwhFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0]">
              No meter readings recorded yet.
            </div>
          )}
        </div>

        {/* Billing Status & Payment Method Breakdown */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-5">
          <div>
            <h4 className="text-sm font-semibold text-[#172B3A]">
              Billing Status Distribution
            </h4>
            <p className="text-xs text-[#718096] mb-3">
              Paid vs Pending vs Overdue breakdown
            </p>
            <div className="space-y-2.5">
              {billStatusDistribution.map((item) => (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#172B3A]">
                      {item.status} ({item.count})
                    </span>
                    <span className="font-mono-tabular text-[#718096]">
                      {formatINRDecimals(item.amount)} · {item.sharePct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F4F7F8] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${STATUS_BAR_STYLES[item.status]}`}
                      style={{ width: `${Math.min(100, item.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5EAF0]">
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-xs font-semibold text-[#172B3A]">
                Payment Method Breakdown
              </h4>
              <span className="text-[11px] font-mono-tabular text-[#718096]">
                {summary.successfulPaymentsCount} txns
              </span>
            </div>
            <div className="space-y-2">
              {paymentMethods.map((pm) => (
                <div
                  key={pm.method}
                  className="flex items-center justify-between text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#101C2C] shrink-0" />
                    <span className="text-[#172B3A] truncate">{pm.shortLabel}</span>
                    <span className="text-[11px] font-mono-tabular text-[#718096]">
                      ({pm.count})
                    </span>
                  </div>
                  <span className="font-mono-tabular font-medium text-[#172B3A] shrink-0">
                    {formatINRDecimals(pm.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Category Consumption + Consumer Comparison + Monthly Bill Generation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Category Consumption & Connection Breakdown */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col">
          <div className="mb-2">
            <h4 className="text-sm font-semibold text-[#172B3A]">
              Category Consumption &amp; Mix
            </h4>
            <p className="text-xs text-[#718096]">
              Domestic, Commercial &amp; Industrial kWh share
            </p>
          </div>
          {summary.totalConsumptionKwh > 0 || summary.totalConsumers > 0 ? (
            <>
              <div className="h-44">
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
                      outerRadius={66}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) =>
                        summary.totalConsumptionKwh > 0
                          ? `${formatNumber(Number(val))} kWh`
                          : `${val} consumers`
                      }
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E5EAF0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 pt-3 border-t border-[#E5EAF0] text-xs mt-auto">
                {categoryBreakdown.map((entry, idx) => (
                  <div
                    key={entry.category}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS[idx] }}
                      />
                      <span className="font-medium text-[#172B3A]">
                        {entry.category}
                      </span>
                      <span className="text-[11px] text-[#718096]">
                        ({entry.consumerCount} conn.)
                      </span>
                    </div>
                    <span className="font-mono-tabular font-semibold text-[#172B3A] shrink-0">
                      {formatNumber(entry.unitsKwh)} kWh ({entry.sharePct}%)
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#718096] py-10">
              No consumer or meter reading data available.
            </div>
          )}
        </div>

        {/* Consumer Consumption Comparisons */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-semibold text-[#172B3A]">
                Consumer Consumption Comparison
              </h4>
              <p className="text-xs text-[#718096]">
                Top metered consumers by total kWh
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#172B3A] hover:underline"
            >
              Full comparison
            </button>
          </div>

          {consumerConsumptionRanking.length > 0 ? (
            <div className="space-y-3 flex-1">
              {consumerConsumptionRanking.slice(0, 6).map((item) => {
                const widthPct =
                  topConsumerMaxKwh > 0
                    ? Math.max(8, Math.round((item.totalUnitsKwh / topConsumerMaxKwh) * 100))
                    : 0;
                return (
                  <div key={item.consumerId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-[#172B3A] truncate block">
                          {item.consumerName}
                        </span>
                        <span className="text-[11px] text-[#718096] font-mono-tabular">
                          {item.consumerId} · {item.category} · {item.readingsCount} reading
                          {item.readingsCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#101C2C] shrink-0">
                        {formatNumber(item.totalUnitsKwh)} kWh
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#F4F7F8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#101C2C]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0] p-6 text-center">
              No persisted meter readings available to compare consumer usage.
            </div>
          )}
        </div>

        {/* Monthly Bill Generation Trends */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-semibold text-[#172B3A]">
                {trendGranularity === 'yearly'
                  ? 'Yearly Bill Generation'
                  : 'Monthly Bill Generation'}
              </h4>
              <p className="text-xs text-[#718096]">
                Generated bill counts by status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="text-xs font-medium text-[#172B3A] hover:underline"
            >
              Manage bills
            </button>
          </div>
          {periodSeries.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#718096' }}
                    axisLine={{ stroke: '#E5EAF0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#718096' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5EAF0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="paidBillsCount"
                    name="Paid Bills"
                    stackId="bills"
                    fill="#16A34A"
                  />
                  <Bar
                    dataKey="pendingBillsCount"
                    name="Pending Bills"
                    stackId="bills"
                    fill="#F59E0B"
                  />
                  <Bar
                    dataKey="overdueBillsCount"
                    name="Overdue Bills"
                    stackId="bills"
                    fill="#EF4444"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-[#718096] bg-[#F4F7F8]/50 rounded-lg border border-dashed border-[#E5EAF0]">
              No generated bills available yet.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Operational Tables Row (Preserved) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending & Overdue Bills */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Pending &amp; Overdue Bills
              </h3>
              <p className="text-xs text-[#718096]">
                Awaiting consumer settlement
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="text-xs font-medium text-[#172B3A] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[500px]">
              <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-xs text-[#718096]">
                <tr>
                  <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Consumer</th>
                  <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Due Date</th>
                  <th className="py-2.5 px-4 text-left font-medium whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Amount</th>
                  <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0]">
                {unpaidBills.map((bill) => {
                  const consumer = consumerMap.get(bill.consumerId);
                  return (
                    <tr key={bill.id} className="hover:bg-[#F4F7F8]/60">
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-[#172B3A] text-xs">
                          {consumer?.fullName || bill.consumerId}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-[#718096]">
                          {bill.billNumber}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-mono-tabular text-[#718096]">
                        {formatDateShort(bill.dueDate)}
                      </td>
                      <td className="py-2.5 px-4">
                        <BillStatusLabel status={bill.status} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold font-mono-tabular text-xs text-[#172B3A]">
                        {formatINRDecimals(bill.totalAmount)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onPreviewBill(bill)}
                          className="text-xs font-medium text-[#101C2C] hover:underline"
                        >
                          Preview
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {unpaidBills.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs text-[#718096]">
                      All generated bills have been settled.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Payments & Meter Readings Split */}
        <div className="space-y-6">
          {/* Recent Payments */}
          <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#172B3A]">Recent Payments</h3>
                <p className="text-xs text-[#718096]">Simulated settlement ledger</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('payments')}
                className="text-xs font-medium text-[#172B3A] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-[#E5EAF0]">
              {recentPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#F4F7F8]/60"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#172B3A] truncate">
                      {payment.consumerName}
                    </p>
                    <p className="text-[11px] text-[#718096] truncate">
                      {payment.method} · {formatDateShort(payment.paymentDate)}
                    </p>
                  </div>
                  <p className="text-xs font-semibold font-mono-tabular text-[#16A34A] shrink-0">
                    +{formatINRDecimals(payment.amount)}
                  </p>
                </div>
              ))}
              {recentPayments.length === 0 && (
                <div className="px-5 py-6 text-center text-xs text-[#718096]">
                  No simulated payments recorded yet.
                </div>
              )}
            </div>
          </div>

          {/* Recent Meter Readings */}
          <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#172B3A]">
                  Recent Meter Readings
                </h3>
                <p className="text-xs text-[#718096]">Latest kWh logs</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('readings')}
                className="text-xs font-medium text-[#172B3A] hover:underline"
              >
                Log reading
              </button>
            </div>
            <div className="divide-y divide-[#E5EAF0]">
              {recentReadings.map((reading) => {
                const consumer = consumerMap.get(reading.consumerId);
                return (
                  <div
                    key={reading.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#F4F7F8]/60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#172B3A] truncate">
                        {consumer?.fullName || reading.consumerId}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[#718096]">
                        {formatNumber(reading.previousReading)} → {formatNumber(reading.currentReading)} kWh ·{' '}
                        {formatBillingMonth(reading.billingMonth)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold font-mono-tabular text-[#172B3A] shrink-0">
                      {formatNumber(reading.unitsConsumed)} units
                    </span>
                  </div>
                );
              })}
              {recentReadings.length === 0 && (
                <div className="px-5 py-6 text-center text-xs text-[#718096]">
                  No meter readings logged yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Overdue Alert Banner (only if overdue bills exist) */}
      {summary.overdueBillsCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-[#172B3A]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span>
              <strong>{summary.overdueBillsCount} overdue accounts</strong> currently include post-due-date late fees (total receivable {formatINRDecimals(summary.overdueAmount)}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="font-semibold text-[#EF4444] hover:underline whitespace-nowrap shrink-0 text-left"
          >
            Inspect Overdue Report
          </button>
        </div>
      )}
    </div>
  );
}
