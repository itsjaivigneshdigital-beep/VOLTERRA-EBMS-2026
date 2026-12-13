import { AlertCircle, CheckCircle2, Clock, PowerOff } from 'lucide-react';
import { BillStatus, ConnectionStatus } from '../types/models';

export function BillStatusLabel({ status }: { status: BillStatus }) {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Paid
      </span>
    );
  }
  if (status === 'Overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF4444] whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Overdue
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pending
    </span>
  );
}

export function ConnectionStatusLabel({ status }: { status: ConnectionStatus }) {
  if (status === 'Active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#718096] whitespace-nowrap">
      <PowerOff className="w-3.5 h-3.5 shrink-0" />
      Inactive
    </span>
  );
}
