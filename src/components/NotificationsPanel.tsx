import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Receipt,
} from 'lucide-react';
import { AppNotification } from '../types/models';
import { formatDateShort, formatDateTime } from '../utils/formatters';
import { AdminNotificationSummary } from '../utils/notificationsEngine';

type NotificationFilterTab = 'all' | 'unread' | 'bills' | 'payments';

interface NotificationsPanelProps {
  role: 'admin' | 'consumer';
  notifications: AppNotification[];
  unreadCount: number;
  summary?: AdminNotificationSummary;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onViewBill?: (billId: string) => void;
  onPayBill?: (billId: string) => void;
  onViewReceipt?: (paymentId: string) => void;
  onNavigateSection?: (target: 'bills' | 'payments' | 'reports') => void;
}

function formatNotificationDate(value: string): string {
  if (!value) return '—';
  if (value.includes('T')) {
    return formatDateTime(value);
  }
  return formatDateShort(value);
}

function getSeverityStyles(severity: AppNotification['severity']) {
  switch (severity) {
    case 'danger':
      return {
        iconBg: 'bg-red-50 border-red-200 text-[#EF4444]',
        badge: 'bg-red-50 text-[#EF4444] border-red-200',
        Icon: AlertTriangle,
      };
    case 'warning':
      return {
        iconBg: 'bg-amber-50 border-amber-200 text-[#D97706]',
        badge: 'bg-amber-50 text-[#B45309] border-amber-200',
        Icon: Clock,
      };
    case 'success':
      return {
        iconBg: 'bg-emerald-50 border-emerald-200 text-[#16A34A]',
        badge: 'bg-emerald-50 text-[#15803D] border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'info':
    default:
      return {
        iconBg: 'bg-[#F4F7F8] border-[#E5EAF0] text-[#101C2C]',
        badge: 'bg-[#F4F7F8] text-[#172B3A] border-[#E5EAF0]',
        Icon: FileText,
      };
  }
}

export function NotificationsPanel({
  role,
  notifications,
  unreadCount,
  summary,
  onMarkRead,
  onMarkAllRead,
  onViewBill,
  onPayBill,
  onViewReceipt,
  onNavigateSection,
}: NotificationsPanelProps) {
  const [activeTab, setActiveTab] = useState<NotificationFilterTab>('all');
  const [showAll, setShowAll] = useState(false);

  const counts = useMemo(() => {
    const billsAlerts = notifications.filter((n) => n.kind !== 'payment-success').length;
    const payments = notifications.filter((n) => n.kind === 'payment-success').length;
    return {
      all: notifications.length,
      unread: unreadCount,
      bills: billsAlerts,
      payments,
    };
  }, [notifications, unreadCount]);

  const filteredNotifications = useMemo(() => {
    switch (activeTab) {
      case 'unread':
        return notifications.filter((n) => !n.read);
      case 'bills':
        return notifications.filter((n) => n.kind !== 'payment-success');
      case 'payments':
        return notifications.filter((n) => n.kind === 'payment-success');
      case 'all':
      default:
        return notifications;
    }
  }, [activeTab, notifications]);

  const visibleNotifications = showAll
    ? filteredNotifications
    : filteredNotifications.slice(0, 6);

  const hasMore = filteredNotifications.length > 6;

  return (
    <section
      id="notifications-panel"
      aria-label="Notifications and Alerts"
      className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#101C2C] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 text-[#A3E635]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-[#172B3A]">
                {role === 'admin'
                  ? 'Operations Alerts & Notification Summary'
                  : 'Notifications & Billing Alerts'}
              </h3>
              {unreadCount > 0 ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#101C2C] text-[#A3E635]">
                  {unreadCount} unread
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F4F7F8] text-[#718096] border border-[#E5EAF0]">
                  All caught up
                </span>
              )}
            </div>
            <p className="text-xs text-[#718096] mt-0.5">
              {role === 'admin'
                ? 'Newly generated bills, unpaid/overdue consumer accounts, and simulated payment updates'
                : 'Bill generation updates, upcoming due reminders, overdue alerts, and payment confirmations'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#172B3A] bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg hover:bg-white transition-colors whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#16A34A]" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Admin Summary Strip */}
      {role === 'admin' && summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-3.5 bg-[#F4F7F8]/60 border-b border-[#E5EAF0]">
          <button
            type="button"
            onClick={() => onNavigateSection?.('bills')}
            className="text-left bg-white border border-[#E5EAF0] rounded-lg px-3.5 py-2.5 hover:border-[#101C2C]/30 transition-colors"
          >
            <p className="text-[11px] font-medium text-[#718096]">Newly Generated Bills</p>
            <p className="text-lg font-bold font-mono-tabular text-[#172B3A] mt-0.5">
              {summary.newBillsCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection?.('bills')}
            className="text-left bg-white border border-[#E5EAF0] rounded-lg px-3.5 py-2.5 hover:border-amber-300 transition-colors"
          >
            <p className="text-[11px] font-medium text-[#718096]">Unpaid Pending</p>
            <p className="text-lg font-bold font-mono-tabular text-[#D97706] mt-0.5">
              {summary.unpaidCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection?.('reports')}
            className="text-left bg-white border border-[#E5EAF0] rounded-lg px-3.5 py-2.5 hover:border-red-300 transition-colors"
          >
            <p className="text-[11px] font-medium text-[#718096]">Overdue Accounts</p>
            <p className="text-lg font-bold font-mono-tabular text-[#EF4444] mt-0.5">
              {summary.overdueCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection?.('payments')}
            className="text-left bg-white border border-[#E5EAF0] rounded-lg px-3.5 py-2.5 hover:border-emerald-300 transition-colors"
          >
            <p className="text-[11px] font-medium text-[#718096]">Simulated Payments</p>
            <p className="text-lg font-bold font-mono-tabular text-[#16A34A] mt-0.5">
              {summary.paymentsCount}
            </p>
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="px-5 py-2.5 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'unread', label: `Unread (${counts.unread})` },
              { id: 'bills', label: `Bills & Alerts (${counts.bills})` },
              { id: 'payments', label: `Payments (${counts.payments})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setShowAll(false);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#101C2C] text-white'
                    : 'text-[#718096] bg-[#F4F7F8] hover:text-[#172B3A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {hasMore && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-xs font-medium text-[#101C2C] hover:underline whitespace-nowrap"
          >
            {showAll
              ? 'Show fewer'
              : `View all ${filteredNotifications.length} alerts`}
          </button>
        )}
      </div>

      {/* Notification Feed */}
      <div className="divide-y divide-[#E5EAF0]">
        {visibleNotifications.map((item) => {
          const { iconBg, badge, Icon } = getSeverityStyles(item.severity);
          const canPay =
            role === 'consumer' &&
            Boolean(onPayBill) &&
            Boolean(item.billId) &&
            (item.kind === 'due-reminder' ||
              item.kind === 'bill-overdue' ||
              (item.kind === 'bill-generated' && item.statusLabel !== 'Paid'));

          return (
            <div
              key={item.id}
              className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                item.read ? 'bg-white' : 'bg-[#F4F7F8]/75'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${iconBg}`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.read && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#101C2C] ring-2 ring-[#A3E635] shrink-0"
                        title="Unread notification"
                      />
                    )}
                    <p
                      className={`text-xs text-[#172B3A] ${
                        item.read ? 'font-medium' : 'font-semibold'
                      }`}
                    >
                      {item.title}
                    </p>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-sm border text-[10px] font-semibold ${badge}`}
                    >
                      {item.statusLabel}
                    </span>
                  </div>

                  <p className="text-xs text-[#718096] leading-relaxed">
                    {item.description}
                  </p>

                  <p className="text-[11px] font-mono-tabular text-[#718096]">
                    {formatNotificationDate(item.date)}
                    {item.transactionRef ? ` · ${item.transactionRef}` : ''}
                  </p>
                </div>
              </div>

              {/* Row Actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-11 sm:pl-0">
                {canPay && item.billId && (
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(item.id);
                      onPayBill?.(item.billId!);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#A3E635] text-[#101C2C] rounded-md hover:brightness-95 transition-all whitespace-nowrap"
                  >
                    <CreditCard className="w-3 h-3" />
                    Pay Now
                  </button>
                )}

                {item.billId && onViewBill && item.kind !== 'payment-success' && (
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(item.id);
                      onViewBill(item.billId!);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-md hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3 h-3 text-[#718096]" />
                    View Bill
                  </button>
                )}

                {item.paymentId && onViewReceipt && (
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(item.id);
                      onViewReceipt(item.paymentId!);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-md hover:bg-[#F4F7F8] transition-colors whitespace-nowrap"
                  >
                    <Receipt className="w-3 h-3 text-[#16A34A]" />
                    Receipt
                  </button>
                )}

                {!item.read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#718096] hover:text-[#172B3A] rounded-md hover:bg-white transition-colors whitespace-nowrap"
                    title="Mark as read"
                  >
                    <Check className="w-3 h-3" />
                    Mark read
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {visibleNotifications.length === 0 && (
          <div className="px-5 py-8 text-center space-y-1">
            <p className="text-xs font-medium text-[#172B3A]">
              {activeTab === 'unread'
                ? 'No unread notifications remaining'
                : 'No notifications available for this filter'}
            </p>
            <p className="text-xs text-[#718096]">
              {activeTab === 'unread'
                ? 'Switch to All to review recent billing and payment alerts.'
                : 'New bill generations, due-date reminders, and simulated payment updates will appear here.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
