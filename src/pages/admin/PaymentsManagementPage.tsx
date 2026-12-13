import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Receipt, RefreshCw, Search } from 'lucide-react';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { PaymentMethod, PaymentRecord } from '../../types/models';
import {
  formatBillingMonth,
  formatDateTime,
  formatINRDecimals,
} from '../../utils/formatters';

interface PaymentsManagementPageProps {
  onPreviewReceipt: (payment: PaymentRecord) => void;
}

export function PaymentsManagementPage({
  onPreviewReceipt,
}: PaymentsManagementPageProps) {
  const { session, payments, paymentsLoading, paymentsError, refreshPayments } =
    useVolterraStore();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');

  const isSupabaseAdmin =
    session?.authSource === 'supabase' && session?.role === 'admin';

  useEffect(() => {
    if (isSupabaseAdmin) {
      void refreshPayments();
    }
  }, [isSupabaseAdmin, refreshPayments]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...payments]
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      .filter((p) => {
        if (methodFilter !== 'All' && p.method !== methodFilter) return false;
        if (!q) return true;
        return (
          p.transactionRef.toLowerCase().includes(q) ||
          p.billNumber.toLowerCase().includes(q) ||
          p.consumerName.toLowerCase().includes(q) ||
          p.consumerId.toLowerCase().includes(q)
        );
      });
  }, [payments, search, methodFilter]);

  const totalCollected = useMemo(
    () => filteredPayments.reduce((s, p) => s + p.amount, 0),
    [filteredPayments]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Payment Management</h2>
          <p className="text-sm text-[#718096] mt-0.5">
            Simulated payment transactions across all consumers ({filteredPayments.length} records · {formatINRDecimals(totalCollected)})
          </p>
        </div>
        {isSupabaseAdmin && (
          <button
            type="button"
            disabled={paymentsLoading}
            onClick={() => void refreshPayments()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap self-start sm:self-auto disabled:opacity-60"
          >
            {paymentsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {paymentsLoading ? 'Syncing...' : 'Refresh Payments'}
          </button>
        )}
      </div>

      {/* Demo Warning */}
      <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
        <strong>DEMO PAYMENT LEDGER — NO REAL MONEY TRANSFERRED.</strong>{' '}
        {isSupabaseAdmin
          ? 'All transactions below represent simulated demonstration settlements persisted in Supabase.'
          : 'All transactions below represent simulated demonstration settlements stored in browser storage.'}
      </div>

      {isSupabaseAdmin && paymentsError && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{paymentsError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshPayments()}
            className="font-semibold text-[#101C2C] hover:underline whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Transaction Ref, Bill No, or Consumer..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg focus:outline-none focus:bg-white focus:border-[#101C2C]"
          />
        </div>

        <select
          aria-label="Filter by simulated payment method"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'All' | PaymentMethod)}
          className="px-3 py-2 text-xs font-medium bg-white border border-[#E5EAF0] rounded-lg text-[#172B3A]"
        >
          <option value="All">All Payment Channels</option>
          <option value="UPI — SIMULATED">UPI — SIMULATED</option>
          <option value="Debit card — SIMULATED">Debit card — SIMULATED</option>
          <option value="Credit card — SIMULATED">Credit card — SIMULATED</option>
          <option value="Net banking — SIMULATED">Net banking — SIMULATED</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[960px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-xs text-[#718096]">
              <tr>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Transaction Ref</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Consumer</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Bill Number</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Billing Month</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Channel / Method</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Settlement Timestamp</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Amount</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {filteredPayments.map((payment) => (
                <tr key={payment.id} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#101C2C] whitespace-nowrap">
                    {payment.transactionRef}
                  </td>
                  <td className="py-3 px-4 min-w-[180px] whitespace-nowrap">
                    <p className="text-xs font-medium text-[#172B3A] truncate max-w-[220px]">
                      {payment.consumerName}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[#718096]">
                      {payment.consumerId}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#172B3A] whitespace-nowrap">
                    {payment.billNumber}
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap">
                    {formatBillingMonth(payment.billingMonth)}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#718096] whitespace-nowrap">
                    {payment.method}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#718096] whitespace-nowrap">
                    {formatDateTime(payment.paymentDate)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs font-bold text-[#16A34A] whitespace-nowrap">
                    {formatINRDecimals(payment.amount)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onPreviewReceipt(payment)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#101C2C] hover:underline whitespace-nowrap"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      Receipt
                    </button>
                  </td>
                </tr>
              ))}
              {isSupabaseAdmin && paymentsLoading && filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#718096]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#101C2C]" />
                      Loading simulated payment ledger...
                    </span>
                  </td>
                </tr>
              )}
              {(!isSupabaseAdmin || !paymentsLoading) && filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#718096]">
                    No simulated payment records found.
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
