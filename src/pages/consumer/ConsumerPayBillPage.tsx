import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Receipt,
  Smartphone,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { BillStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { Bill, Consumer, PaymentMethod, PaymentRecord } from '../../types/models';
import {
  formatBillingMonth,
  formatDateShort,
  formatDateTime,
  formatINRDecimals,
  formatNumber,
} from '../../utils/formatters';

interface ConsumerPayBillPageProps {
  consumer: Consumer;
  bills: Bill[];
  preselectedBillId?: string | null;
  onPreviewReceipt: (payment: PaymentRecord) => void;
  onBackToDashboard: () => void;
}

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  title: string;
  subtitle: string;
  icon: typeof Smartphone;
}[] = [
  {
    id: 'UPI — SIMULATED',
    title: 'UPI — SIMULATED',
    subtitle: 'Instant simulated UPI handle verification (no PIN required)',
    icon: Smartphone,
  },
  {
    id: 'Debit card — SIMULATED',
    title: 'Debit card — SIMULATED',
    subtitle: 'Demo bank debit settlement (never collects card numbers or CVV)',
    icon: CreditCard,
  },
  {
    id: 'Credit card — SIMULATED',
    title: 'Credit card — SIMULATED',
    subtitle: 'Demo credit card gateway simulation (zero real charge)',
    icon: CreditCard,
  },
  {
    id: 'Net banking — SIMULATED',
    title: 'Net banking — SIMULATED',
    subtitle: 'Simulated Indian utility net banking portal confirmation',
    icon: Landmark,
  },
];

export function ConsumerPayBillPage({
  consumer,
  bills,
  preselectedBillId,
  onPreviewReceipt,
  onBackToDashboard,
}: ConsumerPayBillPageProps) {
  const {
    session,
    payments,
    billsLoading,
    billsError,
    refreshPayments,
    processSimulatedPayment,
  } = useVolterraStore();
  const isSupabaseMode = session?.authSource === 'supabase';
  const isSupabaseConsumer = isSupabaseMode && session?.role === 'consumer';

  useEffect(() => {
    if (isSupabaseConsumer) {
      void refreshPayments();
    }
  }, [isSupabaseConsumer, refreshPayments]);

  const unpaidBills = useMemo(
    () =>
      bills
        .filter((b) => b.status === 'Pending' || b.status === 'Overdue')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [bills]
  );

  const [selectedBillId, setSelectedBillId] = useState<string>(
    preselectedBillId || unpaidBills[0]?.id || ''
  );
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethod>('UPI — SIMULATED');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [completedPayment, setCompletedPayment] = useState<PaymentRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedBillId && unpaidBills.some((b) => b.id === preselectedBillId)) {
      setSelectedBillId(preselectedBillId);
      setCompletedPayment(null);
    } else if (!unpaidBills.some((b) => b.id === selectedBillId)) {
      setSelectedBillId(unpaidBills[0]?.id || '');
    }
  }, [preselectedBillId, unpaidBills, selectedBillId]);

  const activeBill = unpaidBills.find((b) => b.id === selectedBillId) || null;

  const existingRecordedPayment = useMemo(() => {
    if (!isSupabaseMode || !activeBill) return null;
    return (
      payments.find(
        (p) =>
          p.billId === activeBill.id ||
          (activeBill.supabaseId && p.billSupabaseId === activeBill.supabaseId)
      ) || null
    );
  }, [isSupabaseMode, activeBill, payments]);

  const handleConfirmPayment = async () => {
    if (!activeBill || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await processSimulatedPayment(activeBill.id, selectedMethod);
      setConfirmOpen(false);
      if (!res.ok || !res.data) {
        setErrorMsg(res.error || 'Simulated payment could not be completed.');
        return;
      }
      setCompletedPayment(res.data);
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (completedPayment) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 shadow-xs text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-green-50 border border-green-200 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7 text-[#16A34A]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#16A34A]">
              Simulated Payment Successful
            </p>
            <h2 className="text-2xl font-bold text-[#172B3A] mt-1">
              {formatINRDecimals(completedPayment.amount)}
            </h2>
            <p className="text-xs text-[#718096] mt-1">
              Bill {completedPayment.billNumber} has been marked <strong>Paid</strong>{' '}
              {isSupabaseMode ? 'and persisted in Supabase.' : 'in local storage.'}
            </p>
          </div>

          <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
            DEMO PAYMENT — NO REAL MONEY WILL BE TRANSFERRED.
          </div>

          <div className="bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg p-4 text-xs space-y-2 text-left">
            <div className="flex justify-between">
              <span className="text-[#718096]">Transaction Reference</span>
              <span className="font-mono-tabular font-semibold text-[#101C2C]">
                {completedPayment.transactionRef}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#718096]">Payment Channel</span>
              <span className="font-medium text-[#172B3A]">
                {completedPayment.method}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#718096]">Billing Month</span>
              <span className="text-[#172B3A]">
                {formatBillingMonth(completedPayment.billingMonth)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#718096]">Timestamp</span>
              <span className="font-mono-tabular text-[#172B3A]">
                {formatDateTime(completedPayment.paymentDate)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onPreviewReceipt(completedPayment)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B]"
            >
              <Receipt className="w-4 h-4 text-[#A3E635]" />
              Preview &amp; Print Receipt
            </button>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8]"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">Pay Electricity Bill</h2>
        <p className="text-sm text-[#718096] mt-0.5">
          Simulated bill settlement workflow for {consumer.fullName} ({consumer.id})
        </p>
      </div>

      {/* Mandatory Demo Payment Warning */}
      <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950">
        <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-sm">DEMO PAYMENT — NO REAL MONEY WILL BE TRANSFERRED.</p>
          <p className="mt-1 text-amber-900 leading-relaxed">
            {isSupabaseMode
              ? 'This demonstration payment gateway records simulated utility bill settlements in Supabase without processing real funds. It never collects real card numbers, CVV codes, bank passwords, or UPI PINs.'
              : 'This demonstration payment gateway simulates utility bill settlement locally. It never collects real card numbers, CVV codes, bank passwords, or UPI PINs.'}
          </p>
        </div>
      </div>

      {(errorMsg || (isSupabaseConsumer && billsError)) && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
          {errorMsg || billsError}
        </div>
      )}

      {isSupabaseConsumer && billsLoading && unpaidBills.length === 0 ? (
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 text-center text-sm text-[#718096] flex items-center justify-center gap-2.5 shadow-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#101C2C]" />
          <span>Loading your unpaid electricity bills...</span>
        </div>
      ) : unpaidBills.length === 0 ? (
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 text-center space-y-3 shadow-xs">
          <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto" />
          <h3 className="text-base font-semibold text-[#172B3A]">All Bills Paid</h3>
          <p className="text-xs text-[#718096] max-w-md mx-auto">
            You have no pending or overdue electricity bills. Duplicate payments on settled bills are automatically blocked.
          </p>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B]"
          >
            Back to Dashboard
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Select Unpaid Bill & Payment Method */}
          <div className="lg:col-span-3 space-y-5">
            {/* Bill Selector */}
            <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-semibold text-[#172B3A]">
                1. Select Unpaid Bill
              </h3>
              <div className="space-y-2.5">
                {unpaidBills.map((bill) => (
                  <label
                    key={bill.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      selectedBillId === bill.id
                        ? 'border-[#101C2C] bg-[#F4F7F8]'
                        : 'border-[#E5EAF0] hover:bg-[#F4F7F8]/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="billSelection"
                        checked={selectedBillId === bill.id}
                        onChange={() => setSelectedBillId(bill.id)}
                      />
                      <div>
                        <p className="text-xs font-mono-tabular font-semibold text-[#101C2C]">
                          {bill.billNumber} · {formatBillingMonth(bill.billingMonth)}
                        </p>
                        <p className="text-[11px] text-[#718096] mt-0.5">
                          {formatNumber(bill.unitsConsumed)} kWh · Due {formatDateShort(bill.dueDate)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold font-mono-tabular text-[#172B3A]">
                        {formatINRDecimals(bill.totalAmount)}
                      </p>
                      <BillStatusLabel status={bill.status} />
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Payment Channel Selector */}
            <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-semibold text-[#172B3A]">
                2. Choose Simulated Payment Method
              </h3>
              <div className="space-y-2.5">
                {PAYMENT_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = selectedMethod === option.id;
                  return (
                    <label
                      key={option.id}
                      className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#101C2C] bg-[#F4F7F8]'
                          : 'border-[#E5EAF0] hover:bg-[#F4F7F8]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={active}
                        onChange={() => setSelectedMethod(option.id)}
                        className="mt-1"
                      />
                      <Icon className="w-4 h-4 text-[#101C2C] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-[#172B3A]">
                          {option.title}
                        </p>
                        <p className="text-[11px] text-[#718096] mt-0.5">
                          {option.subtitle}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Order / Bill Summary */}
          {activeBill && (
            <div className="lg:col-span-2 bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E5EAF0]">
                <Building2 className="w-4 h-4 text-[#101C2C]" />
                <h3 className="text-sm font-semibold text-[#172B3A]">
                  Payment Summary
                </h3>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[#718096]">
                  <span>Bill Number</span>
                  <span className="font-mono-tabular font-medium text-[#172B3A]">
                    {activeBill.billNumber}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Energy Charge</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(activeBill.energyCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Fixed Charge</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(activeBill.fixedCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Tax (5%)</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(activeBill.taxAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-[#718096]">
                  <span>Late Fee</span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(activeBill.lateFee)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-[#E5EAF0] flex justify-between text-base font-bold text-[#101C2C]">
                  <span>Payable (Simulated)</span>
                  <span className="font-mono-tabular">
                    {formatINRDecimals(activeBill.totalAmount)}
                  </span>
                </div>
              </div>

              {existingRecordedPayment && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 leading-relaxed">
                  Transaction{' '}
                  <span className="font-mono-tabular font-semibold">
                    {existingRecordedPayment.transactionRef}
                  </span>{' '}
                  is already recorded for this bill. Confirming below will only update the bill status to Paid without creating a duplicate payment.
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(true)}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-[#A3E635] text-[#101C2C] rounded-lg hover:brightness-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {submitting
                  ? existingRecordedPayment
                    ? 'Finalizing Bill Status...'
                    : 'Processing Simulated Payment...'
                  : existingRecordedPayment
                    ? 'Finalize Recorded Payment'
                    : 'Confirm Simulated Payment'}
              </button>

              <p className="text-[11px] text-[#718096] text-center">
                No sensitive card or UPI credentials are collected.
              </p>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={
          existingRecordedPayment
            ? 'Finalize Existing Bill Payment'
            : 'Confirm Simulated Bill Payment'
        }
        message={
          activeBill
            ? existingRecordedPayment
              ? `Payment ${existingRecordedPayment.transactionRef} (${formatINRDecimals(
                  existingRecordedPayment.amount
                )}) is already recorded for bill ${activeBill.billNumber}. Update this bill status to Paid without creating another payment?`
              : `Record a simulated ${selectedMethod} payment of ${formatINRDecimals(
                  activeBill.totalAmount
                )} for bill ${activeBill.billNumber}? DEMO PAYMENT — NO REAL MONEY WILL BE TRANSFERRED.`
            : ''
        }
        confirmLabel={
          submitting
            ? existingRecordedPayment
              ? 'Updating Bill Status...'
              : 'Recording Payment...'
            : existingRecordedPayment
              ? 'Update Bill to Paid'
              : 'Complete Simulated Payment'
        }
        variant="primary"
        disabled={submitting}
        onCancel={() => {
          if (!submitting) setConfirmOpen(false);
        }}
        onConfirm={() => void handleConfirmPayment()}
      />
    </div>
  );
}
