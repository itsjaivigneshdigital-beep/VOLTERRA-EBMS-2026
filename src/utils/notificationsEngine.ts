import {
  AppNotification,
  Bill,
  Consumer,
  PaymentRecord,
} from '../types/models';
import {
  formatBillingMonth,
  formatDateShort,
  formatINRDecimals,
  formatNumber,
} from './formatters';

function diffIsoDays(targetDateIso: string, referenceDateIso: string): number {
  const targetMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(targetDateIso || '');
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(referenceDateIso || '');
  if (!targetMatch || !refMatch) return 0;

  const targetUtc = Date.UTC(
    Number(targetMatch[1]),
    Number(targetMatch[2]) - 1,
    Number(targetMatch[3])
  );
  const refUtc = Date.UTC(
    Number(refMatch[1]),
    Number(refMatch[2]) - 1,
    Number(refMatch[3])
  );

  return Math.round((targetUtc - refUtc) / (1000 * 60 * 60 * 24));
}

function compareNotificationsDesc(a: AppNotification, b: AppNotification): number {
  const dateDiff = b.date.localeCompare(a.date);
  if (dateDiff !== 0) return dateDiff;

  const severityOrder: Record<AppNotification['severity'], number> = {
    danger: 0,
    warning: 1,
    success: 2,
    info: 3,
  };
  return severityOrder[a.severity] - severityOrder[b.severity];
}

export function buildConsumerNotifications({
  consumer,
  bills,
  payments,
  readIds,
  referenceDateIso,
}: {
  consumer: Consumer;
  bills: Bill[];
  payments: PaymentRecord[];
  readIds: Set<string>;
  referenceDateIso?: string;
}): AppNotification[] {
  const todayIso = referenceDateIso || new Date().toISOString().slice(0, 10);
  const notifications: AppNotification[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: AppNotification) => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    notifications.push(item);
  };

  const consumerBills = bills.filter((b) => b.consumerId === consumer.id);
  const consumerPayments = payments.filter((p) => p.consumerId === consumer.id);

  for (const bill of consumerBills) {
    const daysUntilDue = diffIsoDays(bill.dueDate, todayIso);
    const daysSinceGenerated = diffIsoDays(todayIso, bill.billDate);
    const monthLabel = formatBillingMonth(bill.billingMonth);

    // 1. Newly generated bill alert (for unpaid bills or bills generated within the last 30 days)
    if (bill.status !== 'Paid' || daysSinceGenerated <= 30) {
      const id = `consumer:bill-generated:${bill.billNumber}`;
      pushUnique({
        id,
        kind: 'bill-generated',
        severity: 'info',
        title: `New Electricity Bill Generated · ${bill.billNumber}`,
        description: `Statement for ${monthLabel} (${formatNumber(
          bill.unitsConsumed
        )} kWh) is ready. Total: ${formatINRDecimals(
          bill.totalAmount
        )} · Due ${formatDateShort(bill.dueDate)}.`,
        date: bill.billDate,
        statusLabel: bill.status === 'Paid' ? 'Paid' : 'New Bill',
        read: readIds.has(id),
        consumerId: consumer.id,
        billId: bill.id,
        billNumber: bill.billNumber,
        amount: bill.totalAmount,
      });
    }

    // 2. Overdue bill alert
    if (bill.status === 'Overdue' || (bill.status !== 'Paid' && daysUntilDue < 0)) {
      const overdueDays = Math.max(1, Math.abs(daysUntilDue));
      const id = `consumer:bill-overdue:${bill.billNumber}`;
      pushUnique({
        id,
        kind: 'bill-overdue',
        severity: 'danger',
        title: `Overdue Bill Alert · ${bill.billNumber}`,
        description: `${monthLabel} electricity bill is overdue by ${overdueDays} day${
          overdueDays === 1 ? '' : 's'
        } (due ${formatDateShort(bill.dueDate)}). Payable: ${formatINRDecimals(
          bill.totalAmount
        )}.`,
        date: bill.dueDate,
        statusLabel: 'Overdue',
        read: readIds.has(id),
        consumerId: consumer.id,
        billId: bill.id,
        billNumber: bill.billNumber,
        amount: bill.totalAmount,
      });
    } else if (bill.status === 'Pending' && daysUntilDue >= 0 && daysUntilDue <= 15) {
      // 3. Upcoming due-date reminder
      const id = `consumer:due-reminder:${bill.billNumber}`;
      const dueTimingText =
        daysUntilDue === 0
          ? 'due today'
          : `due in ${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'}`;
      pushUnique({
        id,
        kind: 'due-reminder',
        severity: 'warning',
        title:
          daysUntilDue === 0
            ? `Bill Due Today · ${bill.billNumber}`
            : `Upcoming Due Date Reminder · ${bill.billNumber}`,
        description: `${monthLabel} bill (${formatINRDecimals(
          bill.totalAmount
        )}) is ${dueTimingText} on ${formatDateShort(
          bill.dueDate
        )}. Pay on time to avoid late fees.`,
        date: bill.billDate,
        statusLabel: daysUntilDue <= 5 ? 'Due Soon' : 'Upcoming Due',
        read: readIds.has(id),
        consumerId: consumer.id,
        billId: bill.id,
        billNumber: bill.billNumber,
        amount: bill.totalAmount,
      });
    }
  }

  // 4. Payment success notifications with transaction reference and amount
  for (const payment of consumerPayments) {
    const id = `consumer:payment-success:${payment.transactionRef}`;
    pushUnique({
      id,
      kind: 'payment-success',
      severity: 'success',
      title: `Payment Successful · ${formatINRDecimals(payment.amount)}`,
      description: `Ref ${payment.transactionRef} · Bill ${
        payment.billNumber
      } (${formatBillingMonth(payment.billingMonth)}) paid via ${payment.method}.`,
      date: payment.paymentDate,
      statusLabel: 'Paid',
      read: readIds.has(id),
      consumerId: consumer.id,
      billId: payment.billId,
      billNumber: payment.billNumber,
      paymentId: payment.id,
      transactionRef: payment.transactionRef,
      amount: payment.amount,
    });
  }

  return notifications.sort(compareNotificationsDesc);
}

export interface AdminNotificationSummary {
  newBillsCount: number;
  unpaidCount: number;
  overdueCount: number;
  paymentsCount: number;
}

export function getAdminNotificationSummary(
  bills: Bill[],
  payments: PaymentRecord[],
  referenceDateIso?: string
): AdminNotificationSummary {
  const todayIso = referenceDateIso || new Date().toISOString().slice(0, 10);
  const newBillsCount = bills.filter(
    (b) => diffIsoDays(todayIso, b.billDate) <= 30 || b.status !== 'Paid'
  ).length;
  const overdueCount = bills.filter(
    (b) => b.status === 'Overdue' || (b.status !== 'Paid' && diffIsoDays(b.dueDate, todayIso) < 0)
  ).length;
  const unpaidCount = bills.filter((b) => b.status === 'Pending').length;
  const paymentsCount = payments.length;

  return {
    newBillsCount,
    unpaidCount,
    overdueCount,
    paymentsCount,
  };
}

export function buildAdminNotifications({
  consumers,
  bills,
  payments,
  readIds,
  referenceDateIso,
}: {
  consumers: Consumer[];
  bills: Bill[];
  payments: PaymentRecord[];
  readIds: Set<string>;
  referenceDateIso?: string;
}): AppNotification[] {
  const todayIso = referenceDateIso || new Date().toISOString().slice(0, 10);
  const consumerMap = new Map(consumers.map((c) => [c.id, c]));
  const notifications: AppNotification[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: AppNotification) => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    notifications.push(item);
  };

  const sortedBills = [...bills].sort((a, b) => b.billDate.localeCompare(a.billDate));

  // 1. Overdue and unpaid bill highlights across consumers
  for (const bill of sortedBills) {
    const consumerName = consumerMap.get(bill.consumerId)?.fullName || bill.consumerId;
    const monthLabel = formatBillingMonth(bill.billingMonth);
    const daysUntilDue = diffIsoDays(bill.dueDate, todayIso);

    if (bill.status === 'Overdue' || (bill.status !== 'Paid' && daysUntilDue < 0)) {
      const overdueDays = Math.max(1, Math.abs(daysUntilDue));
      const id = `admin:bill-overdue:${bill.billNumber}`;
      pushUnique({
        id,
        kind: 'bill-overdue',
        severity: 'danger',
        title: `Overdue Bill · ${consumerName} (${bill.billNumber})`,
        description: `${bill.consumerId} · ${monthLabel} bill (${formatINRDecimals(
          bill.totalAmount
        )}) is overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}.`,
        date: bill.dueDate,
        statusLabel: 'Overdue',
        read: readIds.has(id),
        consumerId: bill.consumerId,
        billId: bill.id,
        billNumber: bill.billNumber,
        amount: bill.totalAmount,
      });
    } else if (bill.status === 'Pending') {
      const id = `admin:due-reminder:${bill.billNumber}`;
      pushUnique({
        id,
        kind: 'due-reminder',
        severity: 'warning',
        title: `Unpaid Bill Pending · ${consumerName} (${bill.billNumber})`,
        description: `${bill.consumerId} · ${monthLabel} bill (${formatINRDecimals(
          bill.totalAmount
        )}) awaiting payment · Due ${formatDateShort(bill.dueDate)}.`,
        date: bill.billDate,
        statusLabel: 'Pending',
        read: readIds.has(id),
        consumerId: bill.consumerId,
        billId: bill.id,
        billNumber: bill.billNumber,
        amount: bill.totalAmount,
      });
    }
  }

  // 2. Newly generated bills (latest 10 generated within 30 days or currently unpaid)
  const recentGenerated = sortedBills
    .filter((b) => diffIsoDays(todayIso, b.billDate) <= 30 || b.status !== 'Paid')
    .slice(0, 10);

  for (const bill of recentGenerated) {
    const consumerName = consumerMap.get(bill.consumerId)?.fullName || bill.consumerId;
    const monthLabel = formatBillingMonth(bill.billingMonth);
    const id = `admin:bill-generated:${bill.billNumber}`;
    pushUnique({
      id,
      kind: 'bill-generated',
      severity: 'info',
      title: `Bill Generated · ${bill.billNumber}`,
      description: `${consumerName} (${bill.consumerId}) · ${monthLabel} · ${formatNumber(
        bill.unitsConsumed
      )} kWh · ${formatINRDecimals(bill.totalAmount)}.`,
      date: bill.billDate,
      statusLabel: bill.status,
      read: readIds.has(id),
      consumerId: bill.consumerId,
      billId: bill.id,
      billNumber: bill.billNumber,
      amount: bill.totalAmount,
    });
  }

  // 3. Successful simulated payment updates across consumers
  const sortedPayments = [...payments].sort((a, b) =>
    b.paymentDate.localeCompare(a.paymentDate)
  );
  for (const payment of sortedPayments.slice(0, 15)) {
    const consumerName =
      consumerMap.get(payment.consumerId)?.fullName || payment.consumerName;
    const id = `admin:payment-success:${payment.transactionRef}`;
    pushUnique({
      id,
      kind: 'payment-success',
      severity: 'success',
      title: `Payment Received · ${consumerName} (${formatINRDecimals(payment.amount)})`,
      description: `Ref ${payment.transactionRef} · Bill ${payment.billNumber} (${formatBillingMonth(
        payment.billingMonth
      )}) settled via ${payment.method}.`,
      date: payment.paymentDate,
      statusLabel: 'Paid',
      read: readIds.has(id),
      consumerId: payment.consumerId,
      billId: payment.billId,
      billNumber: payment.billNumber,
      paymentId: payment.id,
      transactionRef: payment.transactionRef,
      amount: payment.amount,
    });
  }

  return notifications.sort(compareNotificationsDesc);
}
