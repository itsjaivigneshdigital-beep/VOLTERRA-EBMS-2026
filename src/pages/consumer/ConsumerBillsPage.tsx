import { useEffect, useMemo } from 'react';
import { AlertCircle, CreditCard, Loader2, Printer } from 'lucide-react';
import { BillStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { Bill, Consumer } from '../../types/models';
import {
  formatBillingMonth,
  formatDateShort,
  formatINRDecimals,
  formatNumber,
} from '../../utils/formatters';

interface ConsumerBillsPageProps {
  mode: 'current' | 'previous';
  consumer: Consumer;
  bills: Bill[];
  onPreviewBill: (bill: Bill) => void;
  onPayBill: (bill: Bill) => void;
}

export function ConsumerBillsPage({
  mode,
  consumer,
  bills,
  onPreviewBill,
  onPayBill,
}: ConsumerBillsPageProps) {
  const { session, billsLoading, billsError, refreshConsumerBills } = useVolterraStore();
  const isSupabaseConsumer =
    session?.authSource === 'supabase' && session?.role === 'consumer';

  useEffect(() => {
    if (isSupabaseConsumer) {
      void refreshConsumerBills();
    }
  }, [isSupabaseConsumer, refreshConsumerBills]);

  const sortedBills = useMemo(
    () => [...bills].sort((a, b) => b.billingMonth.localeCompare(a.billingMonth)),
    [bills]
  );

  const currentBill =
    sortedBills.find((b) => b.status !== 'Paid') || sortedBills[0] || null;

  if (mode === 'current') {
    if (isSupabaseConsumer && billsLoading && !currentBill) {
      return (
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 text-center text-sm text-[#718096] flex items-center justify-center gap-2.5 max-w-4xl">
          <Loader2 className="w-4 h-4 animate-spin text-[#101C2C]" />
          <span>Loading your current electricity bill...</span>
        </div>
      );
    }

    if (isSupabaseConsumer && billsError && !currentBill) {
      return (
        <div className="bg-white border border-red-200 rounded-xl p-6 max-w-4xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-[#EF4444]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to load your current electricity bill</p>
              <p className="text-xs text-[#718096] mt-0.5">{billsError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshConsumerBills()}
            className="px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] whitespace-nowrap self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      );
    }

    if (!currentBill) {
      return (
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 text-center text-sm text-[#718096] max-w-4xl">
          No current bill is available for {consumer.fullName}.
        </div>
      );
    }

    return (
      <div className="space-y-6 max-w-4xl">
        {isSupabaseConsumer && billsError && (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{billsError}</span>
            </div>
            <button
              type="button"
              onClick={() => void refreshConsumerBills()}
              className="font-semibold text-[#101C2C] hover:underline whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#172B3A]">Current Electricity Bill</h2>
            <p className="text-sm text-[#718096] mt-0.5">
              Statement {currentBill.billNumber} · {formatBillingMonth(currentBill.billingMonth)}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onPreviewBill(currentBill)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            {currentBill.status !== 'Paid' && (
              <button
                type="button"
                onClick={() => onPayBill(currentBill)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#A3E635] text-[#101C2C] rounded-lg hover:brightness-95"
              >
                <CreditCard className="w-3.5 h-3.5" />
                Pay Bill (Simulated)
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5EAF0]">
            <div>
              <p className="text-xs text-[#718096]">Consumer Account</p>
              <p className="text-base font-bold text-[#172B3A] mt-0.5">
                {consumer.fullName} ({consumer.id})
              </p>
              <p className="text-xs text-[#718096] mt-0.5">
                {consumer.category} Tariff · Meter {consumer.meterNumber}
              </p>
            </div>
            <div className="sm:text-right">
              <BillStatusLabel status={currentBill.status} />
              <p className="text-2xl font-bold font-mono-tabular text-[#101C2C] mt-1">
                {formatINRDecimals(currentBill.totalAmount)}
              </p>
              <p className="text-xs text-[#718096]">
                Due by {formatDateShort(currentBill.dueDate)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 p-4 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg text-xs">
            <div>
              <p className="text-[#718096]">Previous Reading</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#172B3A] mt-0.5">
                {formatNumber(currentBill.previousReading)} kWh
              </p>
            </div>
            <div>
              <p className="text-[#718096]">Current Reading</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#172B3A] mt-0.5">
                {formatNumber(currentBill.currentReading)} kWh
              </p>
            </div>
            <div className="text-right">
              <p className="text-[#718096]">Units Consumed</p>
              <p className="text-sm font-bold font-mono-tabular text-[#101C2C] mt-0.5">
                {formatNumber(currentBill.unitsConsumed)} kWh
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#718096] mb-3">
              Progressive Slab Calculation
            </h3>
            <div className="border border-[#E5EAF0] rounded-lg overflow-hidden">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-[#718096] text-xs">
                  <tr>
                    <th className="py-2.5 px-4 text-left font-medium">Slab</th>
                    <th className="py-2.5 px-4 text-right font-medium">Units</th>
                    <th className="py-2.5 px-4 text-right font-medium">Rate</th>
                    <th className="py-2.5 px-4 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0]">
                  {currentBill.slabBreakdown.map((slab, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-4">{slab.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">
                        {formatNumber(slab.units)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">
                        {formatINRDecimals(slab.rate)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular font-medium">
                        {formatINRDecimals(slab.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-sm">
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
                <span>Electricity Tax (5%)</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(currentBill.taxAmount)}
                </span>
              </div>
              <div className="flex justify-between text-[#718096]">
                <span>Late Fee</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(currentBill.lateFee)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E5EAF0] flex justify-between font-bold text-[#101C2C]">
                <span>Total Amount</span>
                <span className="font-mono-tabular">
                  {formatINRDecimals(currentBill.totalAmount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Previous Bills Archive</h2>
          <p className="text-sm text-[#718096] mt-0.5">
            All electricity statements generated for {consumer.fullName} ({sortedBills.length} bills)
          </p>
        </div>
        {isSupabaseConsumer && billsLoading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#718096]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Syncing...
          </span>
        )}
      </div>

      {isSupabaseConsumer && billsError && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{billsError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshConsumerBills()}
            className="font-semibold text-[#101C2C] hover:underline whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[820px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-xs text-[#718096]">
              <tr>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Bill Number</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Billing Month</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Units (kWh)</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Bill Date</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Due Date</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Total</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {sortedBills.map((bill) => (
                <tr key={bill.id} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#101C2C]">
                    {bill.billNumber}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {formatBillingMonth(bill.billingMonth)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs">
                    {formatNumber(bill.unitsConsumed)}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#718096]">
                    {formatDateShort(bill.billDate)}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#718096]">
                    {formatDateShort(bill.dueDate)}
                  </td>
                  <td className="py-3 px-4">
                    <BillStatusLabel status={bill.status} />
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs font-bold text-[#101C2C]">
                    {formatINRDecimals(bill.totalAmount)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      onClick={() => onPreviewBill(bill)}
                      className="text-xs font-semibold text-[#101C2C] hover:underline"
                    >
                      Preview / Print
                    </button>
                    {bill.status !== 'Paid' && (
                      <button
                        type="button"
                        onClick={() => onPayBill(bill)}
                        className="text-xs font-semibold text-[#16A34A] hover:underline"
                      >
                        Pay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {isSupabaseConsumer && billsLoading && sortedBills.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#718096]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#101C2C]" />
                      Loading electricity bills...
                    </span>
                  </td>
                </tr>
              )}
              {(!isSupabaseConsumer || !billsLoading) && sortedBills.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#718096]">
                    No electricity bills found for {consumer.fullName}.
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
