import { useEffect } from 'react';
import { CreditCard, Printer, X, Zap } from 'lucide-react';
import { Bill, Consumer, UtilitySettings } from '../types/models';
import {
  formatBillingMonth,
  formatDateShort,
  formatINRDecimals,
  formatNumber,
} from '../utils/formatters';
import { BillStatusLabel } from './StatusIndicator';

interface BillDocumentModalProps {
  bill: Bill | null;
  consumer: Consumer | undefined;
  settings: UtilitySettings;
  onClose: () => void;
  onPayNow?: (bill: Bill) => void;
}

export function BillDocumentModal({
  bill,
  consumer,
  settings,
  onClose,
  onPayNow,
}: BillDocumentModalProps) {
  useEffect(() => {
    if (!bill) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bill, onClose]);

  if (!bill) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C2C]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Electricity Bill Preview"
    >
      <div className="print-only-container bg-white border border-[#E5EAF0] rounded-xl shadow-xl max-w-3xl w-full my-8 overflow-hidden">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-[#F4F7F8] border-b border-[#E5EAF0]">
          <div>
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Electricity Bill Statement Preview
            </h3>
            <p className="text-xs text-[#718096]">
              Print or save as PDF using your browser print dialog
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {onPayNow && bill.status !== 'Paid' && (
              <button
                type="button"
                onClick={() => onPayNow(bill)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#A3E635] text-[#101C2C] rounded-lg hover:brightness-95 transition-all whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-3.5 h-3.5" />
                Pay Bill (Simulated)
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bill preview"
              className="p-2 text-[#718096] hover:text-[#172B3A] rounded-lg hover:bg-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Statement Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#E5EAF0]">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#101C2C] flex items-center justify-center">
                  <Zap className="w-4 h-4 text-[#A3E635]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#101C2C]">
                    {settings.boardName}
                  </h2>
                  <p className="text-xs text-[#718096]">{settings.boardSubtitle}</p>
                </div>
              </div>
              <p className="text-xs text-[#718096] mt-3 max-w-sm leading-relaxed">
                {settings.boardAddress}
              </p>
              <p className="text-xs text-[#718096] mt-1 font-mono-tabular">
                GSTIN: {settings.gstin} · Support: {settings.supportPhone}
              </p>
            </div>

            <div className="sm:text-right space-y-1">
              <p className="text-xs font-medium text-[#718096]">Tax Invoice / Utility Bill</p>
              <p className="text-lg font-bold font-mono-tabular text-[#172B3A]">
                {bill.billNumber}
              </p>
              <div className="pt-1 flex sm:justify-end">
                <BillStatusLabel status={bill.status} />
              </div>
            </div>
          </div>

          {/* Consumer & Billing Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-[#E5EAF0]">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#718096]">Billed To</p>
              <p className="text-base font-semibold text-[#172B3A]">
                {consumer?.fullName || bill.consumerId}
              </p>
              <p className="text-xs text-[#718096] leading-relaxed">
                {consumer?.address || 'Address unavailable'}
              </p>
              <p className="text-xs text-[#718096]">
                Consumer ID: <span className="font-mono-tabular text-[#172B3A]">{bill.consumerId}</span>
                {' · '}
                Category: <span className="font-medium text-[#172B3A]">{bill.category}</span>
              </p>
              <p className="text-xs text-[#718096]">
                Meter No: <span className="font-mono-tabular text-[#172B3A]">{consumer?.meterNumber || '—'}</span>
                {' · '}
                Phone: <span className="text-[#172B3A]">{consumer?.phone || '—'}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:text-right">
              <div>
                <p className="text-[#718096]">Billing Month</p>
                <p className="font-semibold text-[#172B3A] mt-0.5">
                  {formatBillingMonth(bill.billingMonth)}
                </p>
              </div>
              <div>
                <p className="text-[#718096]">Bill Date</p>
                <p className="font-semibold font-mono-tabular text-[#172B3A] mt-0.5">
                  {formatDateShort(bill.billDate)}
                </p>
              </div>
              <div>
                <p className="text-[#718096]">Due Date</p>
                <p
                  className={`font-semibold font-mono-tabular mt-0.5 ${
                    bill.status === 'Overdue' ? 'text-[#EF4444]' : 'text-[#172B3A]'
                  }`}
                >
                  {formatDateShort(bill.dueDate)}
                </p>
              </div>
              <div>
                <p className="text-[#718096]">Total Payable</p>
                <p className="text-base font-bold font-mono-tabular text-[#101C2C] mt-0.5">
                  {formatINRDecimals(bill.totalAmount)}
                </p>
              </div>
            </div>
          </div>

          {/* Meter Reading Summary */}
          <div className="grid grid-cols-3 gap-4 py-3 px-4 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
            <div>
              <p className="text-xs text-[#718096]">Previous Reading</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#172B3A] mt-0.5">
                {formatNumber(bill.previousReading)} kWh
              </p>
            </div>
            <div>
              <p className="text-xs text-[#718096]">Current Reading</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#172B3A] mt-0.5">
                {formatNumber(bill.currentReading)} kWh
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#718096]">Units Consumed</p>
              <p className="text-sm font-bold font-mono-tabular text-[#101C2C] mt-0.5">
                {formatNumber(bill.unitsConsumed)} kWh
              </p>
            </div>
          </div>

          {/* Progressive Slab Breakdown */}
          <div>
            <h4 className="text-xs font-semibold text-[#718096] mb-3">
              Tariff Slab Breakdown ({bill.category})
            </h4>
            <div className="border border-[#E5EAF0] rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0]">
                  <tr className="text-left text-xs font-medium text-[#718096]">
                    <th className="py-2.5 px-4">Slab Description</th>
                    <th className="py-2.5 px-4 text-right">Units (kWh)</th>
                    <th className="py-2.5 px-4 text-right">Rate (₹/unit)</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0]">
                  {bill.slabBreakdown.map((slab, idx) => (
                    <tr key={idx} className="text-[#172B3A]">
                      <td className="py-2.5 px-4 text-xs sm:text-sm">{slab.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">
                        {formatNumber(slab.units)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">
                        {formatINRDecimals(slab.rate)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium font-mono-tabular">
                        {formatINRDecimals(slab.amount)}
                      </td>
                    </tr>
                  ))}
                  {bill.slabBreakdown.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-3 px-4 text-center text-xs text-[#718096]">
                        0 units consumed — minimum fixed charges apply.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals Summary */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-sm">
              <div className="flex justify-between text-[#718096]">
                <span>Energy Charge</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(bill.energyCharge)}
                </span>
              </div>
              <div className="flex justify-between text-[#718096]">
                <span>Fixed Demand Charge</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(bill.fixedCharge)}
                </span>
              </div>
              <div className="flex justify-between text-[#718096]">
                <span>Electricity Duty / Tax ({Math.round(bill.taxRate * 100)}%)</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(bill.taxAmount)}
                </span>
              </div>
              <div className="flex justify-between text-[#718096]">
                <span>Late Fee (After Due Date)</span>
                <span
                  className={`font-mono-tabular ${
                    bill.lateFee > 0 ? 'text-[#EF4444] font-medium' : 'text-[#172B3A]'
                  }`}
                >
                  {formatINRDecimals(bill.lateFee)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E5EAF0] flex justify-between items-baseline">
                <span className="font-semibold text-[#172B3A]">Total Bill Amount</span>
                <span className="text-lg font-bold font-mono-tabular text-[#101C2C]">
                  {formatINRDecimals(bill.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5EAF0] text-xs text-[#718096] flex flex-col sm:flex-row justify-between gap-2">
            <span>
              Computer-generated statement · VOLTERRA Electricity Management System
            </span>
            <span>
              {bill.paidAt ? `Paid on ${formatDateShort(bill.paidAt)}` : 'Late fee ₹50 applies post due date'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
