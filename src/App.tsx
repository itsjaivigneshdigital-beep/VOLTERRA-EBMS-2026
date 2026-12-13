import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, LogOut, Zap } from 'lucide-react';
import { BillDocumentModal } from './components/BillDocumentModal';
import { ReceiptDocumentModal } from './components/ReceiptDocumentModal';
import { ToastContainer } from './components/ToastContainer';
import { VolterraProvider, useVolterraStore } from './hooks/useVolterraStore';
import { AdminRoute, ConsumerRoute, PortalLayout } from './layouts/PortalLayout';
import { LoginPage } from './pages/LoginPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { BillGenerationPage } from './pages/admin/BillGenerationPage';
import { ConsumersPage } from './pages/admin/ConsumersPage';
import { MeterReadingsPage } from './pages/admin/MeterReadingsPage';
import { PaymentsManagementPage } from './pages/admin/PaymentsManagementPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { TariffManagementPage } from './pages/admin/TariffManagementPage';
import { ConsumerBillsPage } from './pages/consumer/ConsumerBillsPage';
import { ConsumerComplaintsPage } from './pages/consumer/ConsumerComplaintsPage';
import { ConsumerDashboardPage } from './pages/consumer/ConsumerDashboardPage';
import { ConsumerPayBillPage } from './pages/consumer/ConsumerPayBillPage';
import { ConsumerProfilePage } from './pages/consumer/ConsumerProfilePage';
import { ConsumerReadingsPage } from './pages/consumer/ConsumerReadingsPage';
import { ConsumerReceiptsPage } from './pages/consumer/ConsumerReceiptsPage';
import { Bill, PaymentRecord } from './types/models';

function VolterraWorkspace() {
  const {
    session,
    authLoading,
    consumers,
    readings,
    bills,
    payments,
    settings,
    logout,
  } = useVolterraStore();
  const [adminRoute, setAdminRoute] = useState<AdminRoute>('dashboard');
  const [consumerRoute, setConsumerRoute] = useState<ConsumerRoute>('dashboard');
  const [preselectedPayBillId, setPreselectedPayBillId] = useState<string | null>(null);

  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<PaymentRecord | null>(null);

  useEffect(() => {
    if (session?.role === 'admin') {
      setAdminRoute('dashboard');
    } else if (session?.role === 'consumer') {
      setConsumerRoute('dashboard');
    }
    setPreviewBill(null);
    setPreviewReceipt(null);
    setPreselectedPayBillId(null);
  }, [session?.role, session?.email, session?.authSource]);

  const consumerMap = useMemo(
    () => new Map(consumers.map((c) => [c.id, c])),
    [consumers]
  );

  const activeConsumer = useMemo(() => {
    if (!session || session.role !== 'consumer') return undefined;

    if (session.authSource === 'supabase') {
      return session.consumerId
        ? consumers.find((c) => c.id === session.consumerId)
        : undefined;
    }

    return (
      consumers.find((c) => c.id === session.consumerId) ||
      consumers.find((c) => c.email.toLowerCase() === session.email.toLowerCase()) ||
      consumers[0]
    );
  }, [session, consumers]);

  const consumerReadings = useMemo(
    () =>
      activeConsumer
        ? readings.filter((r) => r.consumerId === activeConsumer.id)
        : [],
    [activeConsumer, readings]
  );

  const consumerBills = useMemo(
    () =>
      activeConsumer ? bills.filter((b) => b.consumerId === activeConsumer.id) : [],
    [activeConsumer, bills]
  );

  const consumerPayments = useMemo(
    () =>
      activeConsumer
        ? payments.filter((p) => p.consumerId === activeConsumer.id)
        : [],
    [activeConsumer, payments]
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4F7F8] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 shadow-xs max-w-sm w-full text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-[#101C2C] flex items-center justify-center mx-auto">
            <Zap className="w-5 h-5 text-[#A3E635]" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-bold tracking-tight text-[#172B3A]">
              {settings.boardName}
            </h1>
            <p className="text-xs text-[#718096]">
              Verifying authentication session...
            </p>
          </div>
          <div className="flex justify-center pt-1">
            <Loader2 className="w-5 h-5 animate-spin text-[#101C2C]" />
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  const handleConsumerPayBill = (bill: Bill) => {
    setPreviewBill(null);
    setPreselectedPayBillId(bill.id);
    setConsumerRoute('pay-bill');
  };

  return (
    <>
      <PortalLayout
        activeRoute={session.role === 'admin' ? adminRoute : consumerRoute}
        onNavigate={(route) => {
          if (session.role === 'admin') {
            setAdminRoute(route as AdminRoute);
          } else {
            setConsumerRoute(route as ConsumerRoute);
          }
        }}
      >
        {session.role === 'admin' ? (
          <>
            {adminRoute === 'dashboard' && (
              <AdminDashboardPage
                onNavigate={setAdminRoute}
                onPreviewBill={setPreviewBill}
              />
            )}
            {adminRoute === 'consumers' && <ConsumersPage />}
            {adminRoute === 'readings' && <MeterReadingsPage />}
            {adminRoute === 'bills' && (
              <BillGenerationPage onPreviewBill={setPreviewBill} />
            )}
            {adminRoute === 'tariffs' && <TariffManagementPage />}
            {adminRoute === 'payments' && (
              <PaymentsManagementPage onPreviewReceipt={setPreviewReceipt} />
            )}
            {adminRoute === 'reports' && (
              <ReportsPage onPreviewBill={setPreviewBill} />
            )}
            {adminRoute === 'complaints' && <AdminComplaintsPage />}
            {adminRoute === 'settings' && <AdminSettingsPage />}
          </>
        ) : activeConsumer ? (
          <>
            {consumerRoute === 'dashboard' && (
              <ConsumerDashboardPage
                consumer={activeConsumer}
                readings={consumerReadings}
                bills={consumerBills}
                payments={consumerPayments}
                onNavigate={setConsumerRoute}
                onPreviewBill={setPreviewBill}
                onPreviewReceipt={setPreviewReceipt}
                onPayBill={handleConsumerPayBill}
              />
            )}
            {consumerRoute === 'profile' && (
              <ConsumerProfilePage consumer={activeConsumer} />
            )}
            {consumerRoute === 'current-bill' && (
              <ConsumerBillsPage
                mode="current"
                consumer={activeConsumer}
                bills={consumerBills}
                onPreviewBill={setPreviewBill}
                onPayBill={handleConsumerPayBill}
              />
            )}
            {consumerRoute === 'previous-bills' && (
              <ConsumerBillsPage
                mode="previous"
                consumer={activeConsumer}
                bills={consumerBills}
                onPreviewBill={setPreviewBill}
                onPayBill={handleConsumerPayBill}
              />
            )}
            {consumerRoute === 'readings' && (
              <ConsumerReadingsPage
                consumer={activeConsumer}
                readings={consumerReadings}
              />
            )}
            {consumerRoute === 'payments' && (
              <ConsumerReceiptsPage
                mode="history"
                consumer={activeConsumer}
                payments={consumerPayments}
                onPreviewReceipt={setPreviewReceipt}
              />
            )}
            {consumerRoute === 'pay-bill' && (
              <ConsumerPayBillPage
                consumer={activeConsumer}
                bills={consumerBills}
                preselectedBillId={preselectedPayBillId}
                onPreviewReceipt={setPreviewReceipt}
                onBackToDashboard={() => setConsumerRoute('dashboard')}
              />
            )}
            {consumerRoute === 'receipts' && (
              <ConsumerReceiptsPage
                mode="receipts"
                consumer={activeConsumer}
                payments={consumerPayments}
                onPreviewReceipt={setPreviewReceipt}
              />
            )}
            {consumerRoute === 'complaints' && (
              <ConsumerComplaintsPage consumer={activeConsumer} />
            )}
          </>
        ) : (
          <div className="max-w-xl mx-auto py-8">
            <div className="bg-white border border-[#E5EAF0] rounded-xl p-6 sm:p-8 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5 text-[#F59E0B]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#172B3A]">
                    Consumer Account Not Linked Yet
                  </h2>
                  <p className="text-xs text-[#718096] mt-0.5">
                    Signed in as <span className="font-medium text-[#172B3A]">{session.email}</span>
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#718096] leading-relaxed">
                Your Supabase account is authenticated, but no verified electricity consumer record is linked to your profile yet. To protect account privacy, no meter readings, bills, or payment history from other accounts are displayed.
              </p>

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#A3E635]" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </PortalLayout>

      <BillDocumentModal
        bill={previewBill}
        consumer={previewBill ? consumerMap.get(previewBill.consumerId) : undefined}
        settings={settings}
        onClose={() => setPreviewBill(null)}
        onPayNow={session.role === 'consumer' ? handleConsumerPayBill : undefined}
      />

      <ReceiptDocumentModal
        payment={previewReceipt}
        consumer={
          previewReceipt ? consumerMap.get(previewReceipt.consumerId) : undefined
        }
        settings={settings}
        isSupabaseMode={session.authSource === 'supabase'}
        onClose={() => setPreviewReceipt(null)}
      />
    </>
  );
}

export default function App() {
  return (
    <VolterraProvider>
      <VolterraWorkspace />
      <ToastContainer />
    </VolterraProvider>
  );
}
