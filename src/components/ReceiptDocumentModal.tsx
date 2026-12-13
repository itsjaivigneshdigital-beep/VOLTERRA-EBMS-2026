import { useEffect } from 'react';
import { CheckCircle2, Printer, X, Zap } from 'lucide-react';
import { Consumer, PaymentRecord, UtilitySettings } from '../types/models';
import {
  formatBillingMonth,
  formatDateTime,
  formatINRDecimals,
} from '../utils/formatters';

interface ReceiptDocumentModalProps {
  payment: PaymentRecord | null;
  consumer: Consumer | undefined;
  settings: UtilitySettings;
  isSupabaseMode?: boolean;
  onClose: () => void;
}

export function ReceiptDocumentModal({
  payment,
  consumer,
  settings,
  isSupabaseMode = false,
  onClose,
}: ReceiptDocumentModalProps) {
  useEffect(() => {
    if (!payment) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [payment, onClose]);

  if (!payment) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C2C]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Simulated Payment Receipt"
    >
      <div className="print-only-container bg-white border border-[#E5EAF0] rounded-xl shadow-xl max-w-xl w-full my-8 overflow-hidden">
        {/* Modal Header */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-[#F4F7F8] border-b border-[#E5EAF0]">
          <div>
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Simulated Payment Receipt
            </h3>
            <p className="text-xs text-[#718096]">Demo acknowledgment record</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-2 text-[#718096] hover:text-[#172B3A] rounded-lg hover:bg-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between pb-5 border-b border-[#E5EAF0]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#101C2C] flex items-center justify-center">
                <Zap className="w-4 h-4 text-[#A3E635]" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#101C2C]">{settings.boardName}</h2>
                <p className="text-xs text-[#718096]">{settings.boardSubtitle}</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
              <CheckCircle2 className="w-4 h-4" />
              Payment Recorded
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
            DEMO PAYMENT — NO REAL MONEY WAS TRANSFERRED.{' '}
            {isSupabaseMode
              ? 'This simulated receipt reflects your persisted VOLTERRA payment record.'
              : 'This receipt is generated from local browser demonstration state.'}
          </div>

          <div className="text-center py-4 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
            <p className="text-xs text-[#718096]">Amount Settled (Simulated)</p>
            <p className="text-3xl font-bold font-mono-tabular text-[#101C2C] mt-1">
              {formatINRDecimals(payment.amount)}
            </p>
            <p className="text-xs text-[#718096] mt-1 font-mono-tabular">
              Ref: {payment.transactionRef}
            </p>
          </div>

          <div className="divide-y divide-[#E5EAF0] text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#718096]">Consumer Name</span>
              <span className="font-medium text-[#172B3A] text-right">
                {payment.consumerName} ({payment.consumerId})
              </span>
            </div>
            {consumer && (
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-[#718096]">Meter Number</span>
                <span className="font-mono-tabular text-[#172B3A]">{consumer.meterNumber}</span>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#718096]">Bill Number</span>
              <span className="font-mono-tabular font-medium text-[#172B3A]">
                {payment.billNumber}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#718096]">Billing Month</span>
              <span className="text-[#172B3A]">{formatBillingMonth(payment.billingMonth)}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#718096]">Payment Channel</span>
              <span className="text-[#172B3A] font-medium">{payment.method}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-[#718096]">Transaction Timestamp</span>
              <span className="font-mono-tabular text-[#172B3A]">
                {formatDateTime(payment.paymentDate)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5EAF0] text-xs text-[#718096] text-center">
            {settings.boardAddress} · {settings.supportEmail}
          </div>
        </div>
      </div>
    </div>
  );
}
