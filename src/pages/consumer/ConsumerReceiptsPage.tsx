import { useEffect } from 'react';
import { AlertCircle, Loader2, Receipt } from 'lucide-react';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { Consumer, PaymentRecord } from '../../types/models';
import {
  formatBillingMonth,
  formatDateTime,
  formatINRDecimals,
} from '../../utils/formatters';

interface ConsumerReceiptsPageProps {
  mode: 'history' | 'receipts';
  consumer: Consumer;
  payments: PaymentRecord[];
  onPreviewReceipt: (payment: PaymentRecord) => void;
}

export function ConsumerReceiptsPage({
  mode,
  consumer,
  payments,
  onPreviewReceipt,
}: ConsumerReceiptsPageProps) {
  const { session, paymentsLoading, paymentsError, refreshPayments } =
    useVolterraStore();
  const isSupabaseConsumer =
    session?.authSource === 'supabase' && session?.role === 'consumer';

  useEffect(() => {
    if (isSupabaseConsumer) {
      void refreshPayments();
    }
  }, [isSupabaseConsumer, refreshPayments]);

  const sorted = [...payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">
            {mode === 'receipts' ? 'Download Payment Receipts' : 'Payment History'}
          </h2>
          <p className="text-sm text-[#718096] mt-0.5">
            Simulated settlement records for {consumer.fullName} ({sorted.length} records)
          </p>
        </div>
        {isSupabaseConsumer && paymentsLoading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#718096]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Syncing payments...
          </span>
        )}
      </div>

      {isSupabaseConsumer && paymentsError && (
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

      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-xs text-[#718096]">
              <tr>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Transaction Ref</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Bill Number</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Billing Month</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Payment Method</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Date &amp; Time</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Amount</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {sorted.map((payment) => (
                <tr key={payment.id} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#101C2C]">
                    {payment.transactionRef}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs">
                    {payment.billNumber}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {formatBillingMonth(payment.billingMonth)}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#718096]">{payment.method}</td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#718096]">
                    {formatDateTime(payment.paymentDate)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs font-bold text-[#16A34A]">
                    {formatINRDecimals(payment.amount)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onPreviewReceipt(payment)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101C2C] hover:underline whitespace-nowrap"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      View / Print
                    </button>
                  </td>
                </tr>
              ))}
              {isSupabaseConsumer && paymentsLoading && sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#718096]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#101C2C]" />
                      Loading simulated payment history...
                    </span>
                  </td>
                </tr>
              )}
              {(!isSupabaseConsumer || !paymentsLoading) && sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#718096]">
                    No simulated payment records found for this account.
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
