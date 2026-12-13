import { useEffect, useMemo } from 'react';
import { Calendar, CreditCard, FileText, Gauge, Receipt, Zap } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NotificationsPanel } from '../../components/NotificationsPanel';
import { BillStatusLabel, ConnectionStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { ConsumerRoute } from '../../layouts/PortalLayout';
import { Bill, Consumer, MeterReading, PaymentRecord } from '../../types/models';
import {
  formatBillingMonth,
  formatDateShort,
  formatDateTime,
  formatINRDecimals,
  formatNumber,
} from '../../utils/formatters';

interface ConsumerDashboardPageProps {
  consumer: Consumer;
  readings: MeterReading[];
  bills: Bill[];
  payments: PaymentRecord[];
  onNavigate: (route: ConsumerRoute) => void;
  onPreviewBill: (bill: Bill) => void;
  onPreviewReceipt: (payment: PaymentRecord) => void;
  onPayBill: (bill: Bill) => void;
}

export function ConsumerDashboardPage({
  consumer,
  readings,
  bills,
  payments,
  onNavigate,
  onPreviewBill,
  onPreviewReceipt,
  onPayBill,
}: ConsumerDashboardPageProps) {
  const {
    session,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    refreshPayments,
  } = useVolterraStore();
  const isSupabaseConsumer =
    session?.authSource === 'supabase' && session?.role === 'consumer';

  useEffect(() => {
    if (isSupabaseConsumer) {
      void refreshPayments();
    }
  }, [isSupabaseConsumer, refreshPayments]);

  const sortedReadings = useMemo(
    () => [...readings].sort((a, b) => b.billingMonth.localeCompare(a.billingMonth)),
    [readings]
  );

  const sortedBills = useMemo(
    () => [...bills].sort((a, b) => b.billingMonth.localeCompare(a.billingMonth)),
    [bills]
  );

  const latestReading = sortedReadings[0];
  const currentBill =
    sortedBills.find((b) => b.status !== 'Paid') || sortedBills[0] || null;
  const previousBills = sortedBills.filter((b) => b.id !== currentBill?.id);

  const chartData = useMemo(
    () =>
      [...sortedReadings]
        .reverse()
        .map((r) => ({
          label: formatBillingMonth(r.billingMonth),
          units: r.unitsConsumed,
        })),
    [sortedReadings]
  );

  return (
    <div className="space-y-6">
      {/* Consumer Identity Banner */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#718096]">
            <span className="font-mono-tabular font-semibold text-[#101C2C]">
              {consumer.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>{consumer.category} Tariff</span>
            <span aria-hidden="true">·</span>
            <span>Meter {consumer.meterNumber}</span>
            <span aria-hidden="true">·</span>
            <ConnectionStatusLabel status={consumer.status} />
          </div>
          <h2 className="text-2xl font-bold text-[#172B3A] mt-1">
            Welcome, {consumer.fullName}
          </h2>
          <p className="text-xs text-[#718096] mt-0.5">{consumer.address}</p>
        </div>

        {currentBill && currentBill.status !== 'Paid' ? (
          <button
            type="button"
            onClick={() => onPayBill(currentBill)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A3E635] text-[#101C2C] rounded-lg hover:brightness-95 transition-all whitespace-nowrap shrink-0"
          >
            <CreditCard className="w-4 h-4" />
            Pay {formatINRDecimals(currentBill.totalAmount)} (Simulated)
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('current-bill')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 text-[#A3E635]" />
            View Latest Statement
          </button>
        )}
      </div>

      {/* Key Consumer Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Current Meter Reading</span>
            <Gauge className="w-4 h-4 text-[#718096]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {latestReading ? formatNumber(latestReading.currentReading) : '—'}{' '}
            <span className="text-xs font-normal text-[#718096]">kWh</span>
          </p>
          <p className="text-xs text-[#718096] mt-1">
            {latestReading
              ? `Recorded ${formatDateShort(latestReading.readingDate)}`
              : 'No readings recorded'}
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Units Consumed</span>
            <Zap className="w-4 h-4 text-[#101C2C]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {latestReading ? formatNumber(latestReading.unitsConsumed) : '0'}{' '}
            <span className="text-xs font-normal text-[#718096]">units</span>
          </p>
          <p className="text-xs text-[#718096] mt-1">
            {latestReading
              ? formatBillingMonth(latestReading.billingMonth)
              : 'Current cycle'}
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Current Bill Amount</span>
            <FileText className="w-4 h-4 text-[#718096]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#101C2C] mt-2">
            {currentBill ? formatINRDecimals(currentBill.totalAmount) : '₹0.00'}
          </p>
          <div className="mt-1">
            {currentBill ? (
              <BillStatusLabel status={currentBill.status} />
            ) : (
              <span className="text-xs text-[#718096]">No bill generated</span>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-[#718096]">
            <span>Bill Due Date</span>
            <Calendar className="w-4 h-4 text-[#718096]" />
          </div>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-2">
            {currentBill ? formatDateShort(currentBill.dueDate) : '—'}
          </p>
          <p className="text-xs text-[#718096] mt-1">
            {currentBill?.status === 'Paid'
              ? 'Bill settled'
              : '₹50 flat late fee applies after due date'}
          </p>
        </div>
      </div>

      {/* Notifications & Billing Alerts */}
      <NotificationsPanel
        role="consumer"
        notifications={notifications}
        unreadCount={unreadNotificationCount}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        onViewBill={(billId) => {
          const matched = bills.find((b) => b.id === billId);
          if (matched) onPreviewBill(matched);
        }}
        onPayBill={(billId) => {
          const matched = bills.find((b) => b.id === billId);
          if (matched) onPayBill(matched);
        }}
        onViewReceipt={(paymentId) => {
          const matched = payments.find((p) => p.id === paymentId);
          if (matched) onPreviewReceipt(matched);
        }}
      />

      {/* Consumption Chart + Current Bill Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Monthly Electricity Consumption
              </h3>
              <p className="text-xs text-[#718096]">kWh usage trend across billing cycles</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('readings')}
              className="text-xs font-medium text-[#172B3A] hover:underline"
            >
              Full reading log
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="consumerKwhFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#101C2C" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#101C2C" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} />
                <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
                <Tooltip formatter={(val) => `${formatNumber(Number(val))} kWh`} />
                <Area
                  type="monotone"
                  dataKey="units"
                  name="Units (kWh)"
                  stroke="#101C2C"
                  strokeWidth={2}
                  fill="url(#consumerKwhFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Current Bill Summary Card */}
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          {currentBill ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E5EAF0]">
                <div>
                  <h3 className="text-sm font-semibold text-[#172B3A]">
                    Current Bill Summary
                  </h3>
                  <p className="text-xs font-mono-tabular text-[#718096]">
                    {currentBill.billNumber}
                  </p>
                </div>
                <BillStatusLabel status={currentBill.status} />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[#718096]">
                  <span>Billing Period</span>
                  <span className="font-medium text-[#172B3A]">
                    {formatBillingMonth(currentBill.billingMonth)}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Units Consumed</span>
                  <span className="font-mono-tabular font-medium text-[#172B3A]">
                    {formatNumber(currentBill.unitsConsumed)} kWh
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Energy Charge</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(currentBill.energyCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Fixed Charge</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(currentBill.fixedCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Tax (5%)</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(currentBill.taxAmount)}
                  </span>
                </div>
                {currentBill.lateFee > 0 && (
                  <div className="flex justify-between text-[#EF4444]">
                    <span>Late Fee</span>
                    <span className="font-mono-tabular font-medium">
                      {formatINRDecimals(currentBill.lateFee)}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E5EAF0] flex justify-between text-sm font-bold text-[#101C2C]">
                  <span>Total Payable</span>
                  <span className="font-mono-tabular">
                    {formatINRDecimals(currentBill.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onPreviewBill(currentBill)}
                  className="w-full py-2 px-3 text-xs font-medium bg-[#F4F7F8] border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-white transition-colors"
                >
                  Preview / Print Bill
                </button>
                {currentBill.status !== 'Paid' && (
                  <button
                    type="button"
                    onClick={() => onPayBill(currentBill)}
                    className="w-full py-2 px-3 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors"
                  >
                    Proceed to Simulated Payment
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#718096]">No billing history found.</p>
          )}
        </div>
      </div>

      {/* Previous Bills & Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172B3A]">Previous Bills</h3>
            <button
              type="button"
              onClick={() => onNavigate('previous-bills')}
              className="text-xs font-medium text-[#172B3A] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-[#718096]">
                <tr>
                  <th className="py-2.5 px-4 text-left font-medium">Bill No.</th>
                  <th className="py-2.5 px-4 text-left font-medium">Month</th>
                  <th className="py-2.5 px-4 text-right font-medium">Units</th>
                  <th className="py-2.5 px-4 text-left font-medium">Status</th>
                  <th className="py-2.5 px-4 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0]">
                {previousBills.slice(0, 5).map((bill) => (
                  <tr
                    key={bill.id}
                    onClick={() => onPreviewBill(bill)}
                    className="hover:bg-[#F4F7F8]/70 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#101C2C]">
                      {bill.billNumber}
                    </td>
                    <td className="py-2.5 px-4">{formatBillingMonth(bill.billingMonth)}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular">
                      {formatNumber(bill.unitsConsumed)}
                    </td>
                    <td className="py-2.5 px-4">
                      <BillStatusLabel status={bill.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                      {formatINRDecimals(bill.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172B3A]">Payment History</h3>
            <button
              type="button"
              onClick={() => onNavigate('receipts')}
              className="text-xs font-medium text-[#172B3A] hover:underline"
            >
              Download receipts
            </button>
          </div>
          <div className="divide-y divide-[#E5EAF0]">
            {payments.slice(0, 5).map((p) => (
              <div
                key={p.id}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#F4F7F8]/60"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono-tabular font-semibold text-[#101C2C] truncate">
                    {p.transactionRef}
                  </p>
                  <p className="text-[11px] text-[#718096] truncate">
                    {p.method} · {formatDateTime(p.paymentDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono-tabular font-bold text-[#16A34A]">
                    {formatINRDecimals(p.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPreviewReceipt(p)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#101C2C] hover:underline"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    Receipt
                  </button>
                </div>
              </div>
            ))}
            {payments.length === 0 && (
              <div className="px-5 py-6 text-center text-xs text-[#718096]">
                No simulated payment records found for this account.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
