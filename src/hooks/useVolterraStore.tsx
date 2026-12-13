import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createBillInSupabase,
  createConsumerInSupabase,
  createMeterReadingInSupabase,
  createSimulatedPaymentInSupabase,
  fetchBillsForAdmin,
  fetchBillsForConsumer,
  fetchConsumerProfilesForLinking,
  fetchConsumersForAdmin,
  fetchMeterReadingsForAdmin,
  fetchMyLinkedConsumer,
  fetchPaymentsForAdmin,
  fetchPaymentsForConsumer,
  getCurrentSession,
  getCurrentUserProfile,
  isSupabaseConfigured,
  signInWithEmailPassword,
  signOutSupabase,
  supabase,
  toggleConsumerStatusInSupabase,
  updateConsumerInSupabase,
} from '../lib/supabase.js';
import { storageService } from '../services/storageService';
import {
  AppNotification,
  AuthSession,
  Bill,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  ConnectionStatus,
  Consumer,
  ConsumerCategory,
  LinkableUserProfile,
  MeterReading,
  PaymentMethod,
  PaymentRecord,
  TariffSettings,
  UserRole,
  UtilitySettings,
} from '../types/models';
import {
  addDaysToIsoDate,
  calculateElectricityBill,
  DEFAULT_TARIFF_SETTINGS,
  isDateOverdue,
} from '../utils/billingEngine';
import {
  buildAdminNotifications,
  buildConsumerNotifications,
} from '../utils/notificationsEngine';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface AddConsumerInput {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  category: ConsumerCategory;
  meterNumber?: string;
  status?: ConnectionStatus;
  userId?: string | null;
}

export interface AddReadingInput {
  consumerId: string;
  billingMonth: string;
  previousReading: number;
  currentReading: number;
  readingDate: string;
  recordedBy?: string;
}

export interface GenerateBillOptions {
  billDate?: string;
  billNumberOverride?: string;
  dueDateOverride?: string;
  statusOverride?: 'Pending' | 'Paid' | 'Overdue';
}

export interface SubmitComplaintInput {
  subject: string;
  category: ComplaintCategory;
  description: string;
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface VolterraContextValue {
  session: AuthSession | null;
  authLoading: boolean;
  consumers: Consumer[];
  consumersError: string | null;
  linkableProfiles: LinkableUserProfile[];
  profileLookupBlocked: boolean;
  profileLookupMessage: string | null;
  readings: MeterReading[];
  readingsLoading: boolean;
  readingsError: string | null;
  bills: Bill[];
  billsLoading: boolean;
  billsError: string | null;
  payments: PaymentRecord[];
  paymentsLoading: boolean;
  paymentsError: string | null;
  complaints: Complaint[];
  tariffs: TariffSettings;
  settings: UtilitySettings;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  toasts: ToastMessage[];
  notify: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  loginDemo: (email: string, password: string) => ActionResult<AuthSession>;
  loginWithSupabase: (
    email: string,
    password: string
  ) => Promise<ActionResult<AuthSession>>;
  logout: () => Promise<void>;
  addConsumer: (input: AddConsumerInput) => Promise<ActionResult<Consumer>>;
  updateConsumer: (id: string, updates: Partial<Consumer>) => Promise<ActionResult<Consumer>>;
  toggleConsumerStatus: (id: string) => Promise<ActionResult<Consumer>>;
  refreshMeterReadings: () => Promise<void>;
  refreshAdminBills: () => Promise<void>;
  refreshConsumerBills: () => Promise<void>;
  refreshPayments: () => Promise<void>;
  addMeterReading: (input: AddReadingInput) => Promise<ActionResult<MeterReading>>;
  generateBillForReading: (
    readingId: string,
    billDateOrOptions?: string | GenerateBillOptions
  ) => Promise<ActionResult<Bill>>;
  processSimulatedPayment: (
    billId: string,
    method: PaymentMethod
  ) => Promise<ActionResult<PaymentRecord>>;
  submitComplaint: (input: SubmitComplaintInput) => ActionResult<Complaint>;
  updateComplaintStatus: (
    id: string,
    status: ComplaintStatus,
    adminNotes?: string
  ) => ActionResult<Complaint>;
  updateTariffs: (nextTariffs: TariffSettings) => ActionResult<TariffSettings>;
  updateUtilitySettings: (nextSettings: UtilitySettings) => void;
  resetDemoDatabase: () => void;
}

const VolterraContext = createContext<VolterraContextValue | null>(null);

function parseValidRole(role: unknown): UserRole | null {
  return role === 'admin' || role === 'consumer' ? role : null;
}

function buildSupabaseSession(
  authUser: { id: string; email?: string | null },
  profile: Record<string, unknown> | null
): AuthSession | null {
  if (!profile) return null;
  const role = parseValidRole(profile.role);
  if (!role) return null;

  const profileEmail =
    typeof profile.email === 'string' && profile.email.trim()
      ? profile.email.trim()
      : '';
  const authEmail =
    typeof authUser.email === 'string' && authUser.email.trim()
      ? authUser.email.trim()
      : '';
  const email = profileEmail || authEmail;

  const profileFullName =
    typeof profile.full_name === 'string' && profile.full_name.trim()
      ? profile.full_name.trim()
      : '';

  return {
    role,
    email,
    displayName: profileFullName || email || 'Volterra User',
    loginAt: new Date().toISOString(),
    authSource: 'supabase',
  };
}

function loadNormalizedDemoSession(): AuthSession | null {
  const stored = storageService.loadSession();
  if (!stored) return null;
  if (stored.authSource === 'supabase') return null;
  return { ...stored, authSource: 'demo' };
}

function mergeConsumersWithEmbedded(
  primary: Consumer[],
  embedded: Consumer[]
): Consumer[] {
  if (embedded.length === 0) return primary;
  const byKey = new Map<string, Consumer>();
  for (const c of primary) {
    byKey.set(c.supabaseId || c.id, c);
  }
  for (const c of embedded) {
    const key = c.supabaseId || c.id;
    if (key && !byKey.has(key)) {
      byKey.set(key, c);
    }
  }
  return Array.from(byKey.values());
}

function resolveReadingsConsumerIds(
  rawReadings: MeterReading[],
  consumersList: Consumer[]
): MeterReading[] {
  const bySupabaseId = new Map<string, Consumer>();
  for (const c of consumersList) {
    if (c.supabaseId) {
      bySupabaseId.set(c.supabaseId, c);
    }
  }

  return rawReadings.map((reading) => {
    if (reading.consumerSupabaseId) {
      const matched = bySupabaseId.get(reading.consumerSupabaseId);
      if (matched && matched.id !== reading.consumerId) {
        return { ...reading, consumerId: matched.id };
      }
    }
    return reading;
  });
}

function enrichSupabaseBillsForList(
  rawBills: Bill[],
  consumersList: Consumer[],
  readingsList: MeterReading[],
  tariffSettings: TariffSettings
): Bill[] {
  const consumerBySupabaseId = new Map<string, Consumer>();
  const consumerByNumber = new Map<string, Consumer>();
  for (const c of consumersList) {
    if (c.supabaseId) consumerBySupabaseId.set(c.supabaseId, c);
    consumerByNumber.set(c.id, c);
  }

  const readingById = new Map<string, MeterReading>();
  for (const r of readingsList) {
    if (r.supabaseId) readingById.set(r.supabaseId, r);
    readingById.set(r.id, r);
  }

  return rawBills.map((bill) => {
    const matchedConsumer =
      (bill.consumerSupabaseId ? consumerBySupabaseId.get(bill.consumerSupabaseId) : undefined) ||
      consumerByNumber.get(bill.consumerId);

    const resolvedConsumerId = matchedConsumer?.id || bill.consumerId;

    const matchedReading =
      (bill.readingId ? readingById.get(bill.readingId) : undefined) ||
      readingsList.find(
        (r) =>
          (r.consumerId === resolvedConsumerId ||
            (bill.consumerSupabaseId && r.consumerSupabaseId === bill.consumerSupabaseId)) &&
          r.billingMonth === bill.billingMonth
      );

    const resolvedReadingId = matchedReading?.id || bill.readingId;
    const resolvedCategory = bill.category || matchedConsumer?.category || 'Domestic';

    const previousReading =
      bill.previousReading === 0 && bill.currentReading === 0 && matchedReading
        ? matchedReading.previousReading
        : bill.previousReading;
    const currentReading =
      bill.previousReading === 0 && bill.currentReading === 0 && matchedReading
        ? matchedReading.currentReading
        : bill.currentReading;
    const unitsConsumed =
      bill.unitsConsumed > 0
        ? bill.unitsConsumed
        : matchedReading?.unitsConsumed ?? Math.max(0, currentReading - previousReading);

    const needsSlabBreakdown = bill.slabBreakdown.length === 0;
    const needsChargeBreakdown =
      bill.energyCharge === 0 &&
      bill.fixedCharge === 0 &&
      bill.taxAmount === 0 &&
      unitsConsumed > 0;

    if (!needsSlabBreakdown && !needsChargeBreakdown) {
      return {
        ...bill,
        consumerId: resolvedConsumerId,
        readingId: resolvedReadingId,
        category: resolvedCategory,
        previousReading,
        currentReading,
        unitsConsumed,
      };
    }

    const calc = calculateElectricityBill({
      category: resolvedCategory,
      units: unitsConsumed,
      isOverdue: bill.status === 'Overdue',
      tariffSettings,
    });

    return {
      ...bill,
      consumerId: resolvedConsumerId,
      readingId: resolvedReadingId,
      category: resolvedCategory,
      previousReading,
      currentReading,
      unitsConsumed,
      slabBreakdown: needsSlabBreakdown ? calc.slabBreakdown : bill.slabBreakdown,
      energyCharge: needsChargeBreakdown ? calc.energyCharge : bill.energyCharge,
      fixedCharge: needsChargeBreakdown ? calc.fixedCharge : bill.fixedCharge,
      taxAmount: needsChargeBreakdown ? calc.taxAmount : bill.taxAmount,
      totalAmount: bill.totalAmount > 0 ? bill.totalAmount : calc.totalAmount,
    };
  });
}

export function VolterraProvider({ children }: { children: React.ReactNode }) {
  const hasSupabaseClient = isSupabaseConfigured && Boolean(supabase);
  const [initial] = useState(() => storageService.loadSnapshot());
  const [session, setSession] = useState<AuthSession | null>(() =>
    hasSupabaseClient ? null : loadNormalizedDemoSession()
  );
  const [authLoading, setAuthLoading] = useState<boolean>(hasSupabaseClient);
  const [consumers, setConsumers] = useState<Consumer[]>(initial.consumers);
  const [consumersError, setConsumersError] = useState<string | null>(null);
  const [linkableProfiles, setLinkableProfiles] = useState<LinkableUserProfile[]>([]);
  const [profileLookupBlocked, setProfileLookupBlocked] = useState<boolean>(false);
  const [profileLookupMessage, setProfileLookupMessage] = useState<string | null>(null);
  const [readings, setReadings] = useState<MeterReading[]>(initial.readings);
  const [readingsLoading, setReadingsLoading] = useState<boolean>(false);
  const [readingsError, setReadingsError] = useState<string | null>(null);
  const [bills, setBills] = useState<Bill[]>(initial.bills);
  const [billsLoading, setBillsLoading] = useState<boolean>(false);
  const [billsError, setBillsError] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>(initial.payments);
  const [paymentsLoading, setPaymentsLoading] = useState<boolean>(false);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>(initial.complaints);
  const [tariffs, setTariffs] = useState<TariffSettings>(initial.tariffs);
  const [settings, setSettings] = useState<UtilitySettings>(initial.settings);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notificationScopeKey = useMemo(() => {
    if (!session) return '';
    const source = session.authSource || 'demo';
    const identity =
      session.role === 'consumer'
        ? session.consumerId || session.email.toLowerCase()
        : session.email.toLowerCase();
    return `${source}:${session.role}:${identity}`;
  }, [session]);

  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() =>
    notificationScopeKey
      ? storageService.loadReadNotificationIds(notificationScopeKey)
      : []
  );

  useEffect(() => {
    setReadNotificationIds(
      notificationScopeKey
        ? storageService.loadReadNotificationIds(notificationScopeKey)
        : []
    );
  }, [notificationScopeKey]);

  const notifications = useMemo<AppNotification[]>(() => {
    if (!session) return [];
    const readIds = new Set(readNotificationIds);

    if (session.role === 'admin') {
      return buildAdminNotifications({
        consumers,
        bills,
        payments,
        readIds,
      });
    }

    const activeConsumer =
      session.authSource === 'supabase'
        ? session.consumerId
          ? consumers.find((c) => c.id === session.consumerId)
          : undefined
        : consumers.find((c) => c.id === session.consumerId) ||
          consumers.find(
            (c) => c.email.toLowerCase() === session.email.toLowerCase()
          ) ||
          consumers[0];

    if (!activeConsumer) return [];

    return buildConsumerNotifications({
      consumer: activeConsumer,
      bills,
      payments,
      readIds,
    });
  }, [session, consumers, bills, payments, readNotificationIds]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      if (!notificationScopeKey || !id) return;
      setReadNotificationIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        storageService.saveReadNotificationIds(notificationScopeKey, next);
        return next;
      });
    },
    [notificationScopeKey]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!notificationScopeKey) return;
    const allIds = notifications.map((n) => n.id);
    setReadNotificationIds((prev) => {
      const merged = Array.from(new Set([...prev, ...allIds]));
      storageService.saveReadNotificationIds(notificationScopeKey, merged);
      return merged;
    });
  }, [notificationScopeKey, notifications]);

  const sessionRef = useRef<AuthSession | null>(session);
  sessionRef.current = session;
  const consumersRef = useRef<Consumer[]>(consumers);
  consumersRef.current = consumers;
  const readingsRef = useRef<MeterReading[]>(readings);
  readingsRef.current = readings;
  const billsRef = useRef<Bill[]>(bills);
  billsRef.current = bills;
  const paymentsRef = useRef<PaymentRecord[]>(payments);
  paymentsRef.current = payments;
  const complaintsRef = useRef<Complaint[]>(complaints);
  complaintsRef.current = complaints;
  const tariffsRef = useRef<TariffSettings>(tariffs);
  tariffsRef.current = tariffs;
  const loginInFlightRef = useRef<boolean>(false);
  const readingsRequestIdRef = useRef<number>(0);
  const billsRequestIdRef = useRef<number>(0);
  const paymentsRequestIdRef = useRef<number>(0);
  const paymentInFlightBillIdsRef = useRef<Set<string>>(new Set());
  const billGenerationInFlightReadingIdsRef = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const resolveSupabasePaymentsForList = useCallback(
    (
      rawPayments: PaymentRecord[],
      consumersList: Consumer[],
      billsList: Bill[]
    ): PaymentRecord[] => {
      const consumerBySupabaseId = new Map<string, Consumer>();
      const consumerByNumber = new Map<string, Consumer>();
      for (const c of consumersList) {
        if (c.supabaseId) consumerBySupabaseId.set(c.supabaseId, c);
        consumerByNumber.set(c.id, c);
      }

      const billBySupabaseId = new Map<string, Bill>();
      const billByNumber = new Map<string, Bill>();
      for (const b of billsList) {
        if (b.supabaseId) billBySupabaseId.set(b.supabaseId, b);
        billBySupabaseId.set(b.id, b);
        billByNumber.set(b.billNumber, b);
      }

      return rawPayments.map((payment) => {
        const matchedBill =
          (payment.billSupabaseId ? billBySupabaseId.get(payment.billSupabaseId) : undefined) ||
          billBySupabaseId.get(payment.billId) ||
          billByNumber.get(payment.billNumber);

        const matchedConsumer =
          (payment.consumerSupabaseId
            ? consumerBySupabaseId.get(payment.consumerSupabaseId)
            : undefined) ||
          (matchedBill?.consumerSupabaseId
            ? consumerBySupabaseId.get(matchedBill.consumerSupabaseId)
            : undefined) ||
          consumerByNumber.get(payment.consumerId) ||
          (matchedBill ? consumerByNumber.get(matchedBill.consumerId) : undefined);

        return {
          ...payment,
          billId: matchedBill?.id || payment.billId,
          billNumber: matchedBill?.billNumber || payment.billNumber,
          billingMonth: matchedBill?.billingMonth || payment.billingMonth,
          consumerId: matchedConsumer?.id || matchedBill?.consumerId || payment.consumerId,
          consumerName: matchedConsumer?.fullName || payment.consumerName,
          amount: payment.amount > 0 ? payment.amount : matchedBill?.totalAmount || 0,
        };
      });
    },
    []
  );

  const applySupabaseIsolationState = useCallback(
    (
      nextConsumers: Consumer[],
      nextReadings: MeterReading[] = [],
      nextBills: Bill[] = [],
      nextPayments: PaymentRecord[] = []
    ) => {
      consumersRef.current = nextConsumers;
      readingsRef.current = nextReadings;
      billsRef.current = nextBills;
      paymentsRef.current = nextPayments;
      complaintsRef.current = [];
      tariffsRef.current = DEFAULT_TARIFF_SETTINGS;
      setConsumers(nextConsumers);
      setReadings(nextReadings);
      setBills(nextBills);
      setPayments(nextPayments);
      setComplaints([]);
      setTariffs(DEFAULT_TARIFF_SETTINGS);
    },
    []
  );

  const restoreDemoDataState = useCallback(() => {
    const snapshot = storageService.loadSnapshot();
    consumersRef.current = snapshot.consumers;
    readingsRef.current = snapshot.readings;
    billsRef.current = snapshot.bills;
    paymentsRef.current = snapshot.payments;
    complaintsRef.current = snapshot.complaints;
    tariffsRef.current = snapshot.tariffs;
    setConsumers(snapshot.consumers);
    setReadings(snapshot.readings);
    setBills(snapshot.bills);
    setPayments(snapshot.payments);
    setComplaints(snapshot.complaints);
    setTariffs(snapshot.tariffs);
    setSettings(snapshot.settings);
    setConsumersError(null);
    setReadingsLoading(false);
    setReadingsError(null);
    setBillsLoading(false);
    setBillsError(null);
    setPaymentsLoading(false);
    setPaymentsError(null);
    setLinkableProfiles([]);
    setProfileLookupBlocked(false);
    setProfileLookupMessage(null);
  }, []);

  const loadSupabaseAccountContext = useCallback(
    async (
      baseSession: AuthSession,
      isCancelled?: () => boolean
    ): Promise<AuthSession | null> => {
      setConsumersError(null);
      setReadingsError(null);
      setBillsError(null);
      setPaymentsError(null);
      complaintsRef.current = [];
      tariffsRef.current = DEFAULT_TARIFF_SETTINGS;
      setComplaints([]);
      setTariffs(DEFAULT_TARIFF_SETTINGS);

      if (baseSession.role === 'admin') {
        setBillsLoading(true);
        setReadingsLoading(true);
        setPaymentsLoading(true);
        const [consumersRes, profilesRes, readingsRes, billsRes, paymentsRes] =
          await Promise.all([
            fetchConsumersForAdmin(),
            fetchConsumerProfilesForLinking(),
            fetchMeterReadingsForAdmin(),
            fetchBillsForAdmin(),
            fetchPaymentsForAdmin(),
          ]);

        if (isCancelled?.()) return null;

        const baseConsumers = consumersRes.error
          ? []
          : ((consumersRes.data as Consumer[]) || []);
        const embeddedReadingConsumers =
          (readingsRes.embeddedConsumers as Consumer[]) || [];
        const embeddedBillConsumers =
          (billsRes.embeddedConsumers as Consumer[]) || [];
        const embeddedConsumers = mergeConsumersWithEmbedded(
          embeddedReadingConsumers,
          embeddedBillConsumers
        );
        const mergedConsumers = mergeConsumersWithEmbedded(baseConsumers, embeddedConsumers);

        const resolvedReadings = readingsRes.error
          ? []
          : resolveReadingsConsumerIds(
              (readingsRes.data as MeterReading[]) || [],
              mergedConsumers
            );

        const resolvedBills = billsRes.error
          ? []
          : enrichSupabaseBillsForList(
              (billsRes.data as Bill[]) || [],
              mergedConsumers,
              resolvedReadings,
              tariffsRef.current
            );

        const resolvedPayments = paymentsRes.error
          ? []
          : resolveSupabasePaymentsForList(
              (paymentsRes.data as PaymentRecord[]) || [],
              mergedConsumers,
              resolvedBills
            );

        if (consumersRes.error) {
          applySupabaseIsolationState(
            embeddedConsumers,
            resolvedReadings,
            resolvedBills,
            resolvedPayments
          );
          setConsumersError(consumersRes.error.message);
          notify({
            type: 'error',
            title: 'Failed to load consumers',
            description: consumersRes.error.message,
          });
        } else {
          applySupabaseIsolationState(
            mergedConsumers,
            resolvedReadings,
            resolvedBills,
            resolvedPayments
          );
        }

        if (readingsRes.error) {
          setReadingsError(readingsRes.error.message);
        } else {
          setReadingsError(null);
        }
        setReadingsLoading(false);

        if (billsRes.error) {
          setBillsError(billsRes.error.message);
        } else {
          setBillsError(null);
        }
        setBillsLoading(false);

        if (paymentsRes.error) {
          setPaymentsError(paymentsRes.error.message);
        } else {
          setPaymentsError(null);
        }
        setPaymentsLoading(false);

        if (profilesRes.error) {
          setLinkableProfiles([]);
          setProfileLookupBlocked(true);
          setProfileLookupMessage(
            profilesRes.blockedByRls
              ? `Account linking is unavailable because public.profiles lookup was denied (${profilesRes.error.message}).`
              : `Unable to load consumer profiles for linking: ${profilesRes.error.message}`
          );
        } else {
          const consumerProfiles = (profilesRes.data as LinkableUserProfile[]) || [];
          setLinkableProfiles(consumerProfiles);
          setProfileLookupBlocked(false);
          setProfileLookupMessage(
            consumerProfiles.length === 0
              ? profilesRes.totalVisible <= 1
                ? 'No consumer-role profiles were returned (no consumer accounts exist yet, or public.profiles RLS restricts viewing other users).'
                : 'No consumer-role profiles exist in public.profiles yet.'
              : null
          );
        }

        return baseSession;
      }

      // Consumer session: retrieve ONLY through consumers.user_id = authenticated user.id
      setReadingsLoading(false);
      setLinkableProfiles([]);
      setProfileLookupBlocked(false);
      setProfileLookupMessage(null);

      const { data: linkedConsumer, error: linkedError } = await fetchMyLinkedConsumer();
      if (isCancelled?.()) return null;

      if (linkedError) {
        applySupabaseIsolationState([]);
        setConsumersError(linkedError.message);
        notify({
          type: 'error',
          title: 'Consumer lookup failed',
          description: linkedError.message,
        });
        return baseSession;
      }

      if (linkedConsumer) {
        const mappedConsumer = linkedConsumer as Consumer;
        let loadedBills: Bill[] = [];
        let loadedPayments: PaymentRecord[] = [];

        if (mappedConsumer.supabaseId) {
          const billReqId = ++billsRequestIdRef.current;
          const payReqId = ++paymentsRequestIdRef.current;
          setBillsLoading(true);
          setPaymentsLoading(true);

          const billsRes = await fetchBillsForConsumer(
            mappedConsumer.supabaseId,
            mappedConsumer
          );
          if (isCancelled?.()) return null;

          if (billReqId === billsRequestIdRef.current) {
            if (billsRes.error) {
              setBillsError(billsRes.error.message);
              notify({
                type: 'error',
                title: 'Failed to load bills',
                description: billsRes.error.message,
              });
            } else {
              loadedBills = enrichSupabaseBillsForList(
                (billsRes.data as Bill[]) || [],
                [mappedConsumer],
                [],
                tariffsRef.current
              );
              setBillsError(null);
            }
            setBillsLoading(false);
          }

          const paymentsRes = await fetchPaymentsForConsumer(
            mappedConsumer.supabaseId,
            mappedConsumer,
            loadedBills
          );
          if (isCancelled?.()) return null;

          if (payReqId === paymentsRequestIdRef.current) {
            if (paymentsRes.error) {
              setPaymentsError(paymentsRes.error.message);
            } else {
              loadedPayments = resolveSupabasePaymentsForList(
                (paymentsRes.data as PaymentRecord[]) || [],
                [mappedConsumer],
                loadedBills
              );
              setPaymentsError(null);
            }
            setPaymentsLoading(false);
          }
        }

        applySupabaseIsolationState([mappedConsumer], [], loadedBills, loadedPayments);
        return {
          ...baseSession,
          consumerId: mappedConsumer.id,
        };
      }

      setBillsLoading(false);
      setPaymentsLoading(false);
      applySupabaseIsolationState([]);
      return baseSession;
    },
    [applySupabaseIsolationState, notify, resolveSupabasePaymentsForList]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let isMounted = true;
    const pendingTimers: number[] = [];

    const resolveSupabaseSession = async (
      authUser: { id: string; email?: string | null }
    ): Promise<AuthSession | null> => {
      const { data: profile, error: profileError } = await getCurrentUserProfile();
      if (!isMounted) return null;

      if (profileError || !profile) {
        await signOutSupabase();
        return null;
      }

      const nextSession = buildSupabaseSession(authUser, profile);
      if (!nextSession) {
        await signOutSupabase();
        return null;
      }

      return loadSupabaseAccountContext(nextSession, () => !isMounted);
    };

    const restoreInitialAuth = async () => {
      try {
        const { data, error } = await getCurrentSession();
        if (!isMounted) return;

        if (error) {
          setSession(null);
          return;
        }

        const sbSession = data?.session ?? null;
        if (sbSession?.user) {
          const validated = await resolveSupabaseSession(sbSession.user);
          if (!isMounted) return;

          if (validated) {
            storageService.saveSession(null);
            setSession(validated);
          } else {
            setSession(null);
            restoreDemoDataState();
          }
        } else {
          setSession(loadNormalizedDemoSession());
        }
      } catch {
        if (isMounted) {
          setSession(null);
        }
      } finally {
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    };

    void restoreInitialAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, sbSession) => {
      if (!isMounted) return;

      if (event === 'INITIAL_SESSION') {
        return;
      }

      if (event === 'SIGNED_OUT') {
        if (sessionRef.current?.authSource === 'supabase') {
          setSession(null);
          restoreDemoDataState();
        }
        return;
      }

      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') &&
        sbSession?.user
      ) {
        if (event === 'SIGNED_IN' && loginInFlightRef.current) {
          return;
        }

        const userSnapshot = sbSession.user;
        const timerId = window.setTimeout(() => {
          void (async () => {
            const validated = await resolveSupabaseSession(userSnapshot);
            if (!isMounted) return;

            if (validated) {
              storageService.saveSession(null);
              setSession(validated);
            } else {
              setSession(null);
              restoreDemoDataState();
            }
          })();
        }, 0);
        pendingTimers.push(timerId);
      }
    });

    return () => {
      isMounted = false;
      pendingTimers.forEach((id) => window.clearTimeout(id));
      subscription.unsubscribe();
    };
  }, [loadSupabaseAccountContext, restoreDemoDataState]);

  const loginDemo = useCallback(
    (email: string, password: string): ActionResult<AuthSession> => {
      const cleanEmail = email.trim().toLowerCase();

      if (cleanEmail === 'admin@volterra.demo' && password === 'Admin123!') {
        const nextSession: AuthSession = {
          role: 'admin',
          email: 'admin@volterra.demo',
          displayName: 'Vikramaditya Rao (Board Admin)',
          loginAt: new Date().toISOString(),
          authSource: 'demo',
        };
        setSession(nextSession);
        storageService.saveSession(nextSession);
        notify({
          type: 'success',
          title: 'Signed in to Admin Portal',
          description: 'Demo session active via browser storage.',
        });
        return { ok: true, data: nextSession };
      }

      if (cleanEmail === 'consumer@volterra.demo' && password === 'User123!') {
        const demoConsumer =
          consumers.find((c) => c.email.toLowerCase() === 'consumer@volterra.demo') ||
          consumers[0];
        const nextSession: AuthSession = {
          role: 'consumer',
          email: demoConsumer.email,
          displayName: demoConsumer.fullName,
          consumerId: demoConsumer.id,
          loginAt: new Date().toISOString(),
          authSource: 'demo',
        };
        setSession(nextSession);
        storageService.saveSession(nextSession);
        notify({
          type: 'success',
          title: 'Signed in to Consumer Portal',
          description: `Account ${demoConsumer.id} loaded.`,
        });
        return { ok: true, data: nextSession };
      }

      return {
        ok: false,
        error: 'Invalid demo credentials. Use the labeled Admin or Consumer demo credentials.',
      };
    },
    [consumers, notify]
  );

  const loginWithSupabase = useCallback(
    async (email: string, password: string): Promise<ActionResult<AuthSession>> => {
      loginInFlightRef.current = true;
      try {
        const { data, error } = await signInWithEmailPassword(email, password);
        if (error || !data?.user) {
          return {
            ok: false,
            error: error?.message || 'Unable to sign in with Supabase.',
          };
        }

        const { data: profile, error: profileError } = await getCurrentUserProfile();
        if (profileError || !profile) {
          await signOutSupabase();
          setSession(null);
          return {
            ok: false,
            error: profileError
              ? `Account profile could not be verified: ${profileError.message}`
              : 'No user profile found for this account. Access denied.',
          };
        }

        const nextSession = buildSupabaseSession(data.user, profile);
        if (!nextSession) {
          await signOutSupabase();
          setSession(null);
          return {
            ok: false,
            error: 'Account profile does not have a valid role (admin or consumer). Access denied.',
          };
        }

        const hydratedSession = await loadSupabaseAccountContext(nextSession);
        if (!hydratedSession) {
          await signOutSupabase();
          setSession(null);
          return {
            ok: false,
            error: 'Unable to initialize Supabase account session.',
          };
        }

        storageService.saveSession(null);
        setSession(hydratedSession);
        notify({
          type: 'success',
          title:
            hydratedSession.role === 'admin'
              ? 'Signed in to Admin Portal'
              : 'Signed in to Consumer Portal',
          description: `Authenticated as ${hydratedSession.displayName}.`,
        });

        return { ok: true, data: hydratedSession };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unexpected authentication error.';
        return { ok: false, error: message };
      } finally {
        loginInFlightRef.current = false;
      }
    },
    [loadSupabaseAccountContext, notify]
  );

  const logout = useCallback(async () => {
    const activeSource = sessionRef.current?.authSource;

    if (activeSource === 'supabase') {
      const { error } = await signOutSupabase();
      setSession(null);
      storageService.saveSession(null);
      restoreDemoDataState();

      if (error) {
        notify({
          type: 'warning',
          title: 'Signed out locally',
          description: error.message,
        });
      } else {
        notify({
          type: 'info',
          title: 'Signed out',
          description: 'Supabase session ended. Demo environment restored.',
        });
      }
      return;
    }

    setSession(null);
    storageService.saveSession(null);
    notify({
      type: 'info',
      title: 'Signed out',
      description: 'Demo session cleared.',
    });
  }, [notify, restoreDemoDataState]);

  const addConsumer = useCallback(
    async (input: AddConsumerInput): Promise<ActionResult<Consumer>> => {
      if (!input.fullName?.trim() || input.fullName.trim().length < 2) {
        return { ok: false, error: 'Full name is required (at least 2 characters).' };
      }
      if (!input.email?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
        return { ok: false, error: 'A valid email address is required.' };
      }
      if (!input.phone?.trim() || input.phone.trim().length < 6) {
        return { ok: false, error: 'A valid contact phone number is required (at least 6 digits).' };
      }
      if (!input.address?.trim() || input.address.trim().length < 5) {
        return { ok: false, error: 'Premises address must be at least 5 characters.' };
      }

      const prefix =
        input.category === 'Domestic' ? 1000 : input.category === 'Commercial' ? 2000 : 3000;
      const existingCategoryNumbers = consumers
        .filter((c) => c.category === input.category)
        .map((c) => {
          const match = /^CONS-(\d+)$/i.exec(c.id.trim());
          return match ? parseInt(match[1], 10) : NaN;
        })
        .filter((n) => !Number.isNaN(n));
      const nextNum =
        existingCategoryNumbers.length > 0 ? Math.max(...existingCategoryNumbers) + 1 : prefix + 1;
      const generatedConsumerNumber = `CONS-${nextNum}`;
      const meterNumber =
        input.meterNumber?.trim() || `VLT-MTR-${Math.floor(4500 + Math.random() * 5000)}`;

      if (sessionRef.current?.authSource === 'supabase') {
        if (sessionRef.current.role !== 'admin') {
          return {
            ok: false,
            error: 'Only administrators can register consumer accounts.',
          };
        }

        const { data: created, error } = await createConsumerInSupabase({
          consumerNumber: generatedConsumerNumber,
          fullName: input.fullName.trim(),
          email: input.email.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          category: input.category,
          meterNumber,
          status: input.status || 'Active',
          userId: input.userId || null,
        });

        if (error || !created) {
          const message = error?.message || 'Failed to register consumer in Supabase.';
          notify({
            type: 'error',
            title: 'Registration Failed',
            description: message,
          });
          return { ok: false, error: message };
        }

        const createdConsumer = created as Consumer;
        setConsumers((prev) => [createdConsumer, ...prev]);
        notify({
          type: 'success',
          title: 'Consumer Registered',
          description: `${createdConsumer.fullName} (${createdConsumer.id}) saved to Supabase.`,
        });
        return { ok: true, data: createdConsumer };
      }

      const newConsumer: Consumer = {
        id: generatedConsumerNumber,
        fullName: input.fullName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        meterNumber,
        category: input.category,
        status: input.status || 'Active',
        registrationDate: new Date().toISOString().slice(0, 10),
      };

      const next = [newConsumer, ...consumers];
      setConsumers(next);
      storageService.saveConsumers(next);
      notify({
        type: 'success',
        title: 'Consumer Registered',
        description: `${newConsumer.fullName} (${newConsumer.id}) added.`,
      });
      return { ok: true, data: newConsumer };
    },
    [consumers, notify]
  );

  const updateConsumer = useCallback(
    async (id: string, updates: Partial<Consumer>): Promise<ActionResult<Consumer>> => {
      const target = consumers.find((c) => c.id === id);
      if (!target) {
        return { ok: false, error: 'Consumer record not found.' };
      }

      if (sessionRef.current?.authSource === 'supabase') {
        if (sessionRef.current.role !== 'admin') {
          const message =
            'Self-service profile updates are disabled for Supabase consumer accounts until a column-restricted database update operation is enabled.';
          notify({
            type: 'info',
            title: 'Profile Editing Unavailable',
            description: message,
          });
          return { ok: false, error: message };
        }

        if (!target.supabaseId) {
          return {
            ok: false,
            error: 'Missing Supabase record ID for this consumer.',
          };
        }

        const { data: updated, error } = await updateConsumerInSupabase(target.supabaseId, {
          fullName: updates.fullName,
          email: updates.email,
          phone: updates.phone,
          address: updates.address,
          category: updates.category,
          meterNumber: updates.meterNumber,
          status: updates.status,
          userId: updates.userId,
        });

        if (error || !updated) {
          const message = error?.message || 'Failed to update consumer in Supabase.';
          notify({
            type: 'error',
            title: 'Update Failed',
            description: message,
          });
          return { ok: false, error: message };
        }

        const updatedConsumer = updated as Consumer;
        setConsumers((prev) => prev.map((c) => (c.id === id ? updatedConsumer : c)));
        notify({
          type: 'success',
          title: 'Consumer Updated',
          description: `${updatedConsumer.fullName} saved to Supabase.`,
        });
        return { ok: true, data: updatedConsumer };
      }

      const updated = { ...target, ...updates };
      const next = consumers.map((c) => (c.id === id ? updated : c));
      setConsumers(next);
      storageService.saveConsumers(next);
      notify({
        type: 'success',
        title: 'Consumer Updated',
        description: `${updated.fullName} profile saved.`,
      });
      return { ok: true, data: updated };
    },
    [consumers, notify]
  );

  const toggleConsumerStatus = useCallback(
    async (id: string): Promise<ActionResult<Consumer>> => {
      const target = consumers.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Consumer not found.' };
      const nextStatus: ConnectionStatus =
        target.status === 'Active' ? 'Inactive' : 'Active';

      if (sessionRef.current?.authSource === 'supabase') {
        if (sessionRef.current.role !== 'admin') {
          return {
            ok: false,
            error: 'Only administrators can change connection status.',
          };
        }

        if (!target.supabaseId) {
          return {
            ok: false,
            error: 'Missing Supabase record ID for this consumer.',
          };
        }

        const { data: updated, error } = await toggleConsumerStatusInSupabase(
          target.supabaseId,
          nextStatus
        );

        if (error || !updated) {
          const message = error?.message || 'Failed to update connection status in Supabase.';
          notify({
            type: 'error',
            title: 'Status Change Failed',
            description: message,
          });
          return { ok: false, error: message };
        }

        const updatedConsumer = updated as Consumer;
        setConsumers((prev) => prev.map((c) => (c.id === id ? updatedConsumer : c)));
        notify({
          type: updatedConsumer.status === 'Active' ? 'success' : 'warning',
          title: `Connection ${updatedConsumer.status === 'Active' ? 'Activated' : 'Deactivated'}`,
          description: `${updatedConsumer.fullName} (${updatedConsumer.id}) is now ${updatedConsumer.status}.`,
        });
        return { ok: true, data: updatedConsumer };
      }

      const updated = { ...target, status: nextStatus };
      const next = consumers.map((c) => (c.id === id ? updated : c));
      setConsumers(next);
      storageService.saveConsumers(next);
      notify({
        type: nextStatus === 'Active' ? 'success' : 'warning',
        title: `Connection ${nextStatus === 'Active' ? 'Activated' : 'Deactivated'}`,
        description: `${updated.fullName} (${updated.id}) is now ${nextStatus}.`,
      });
      return { ok: true, data: updated };
    },
    [consumers, notify]
  );

  const refreshMeterReadings = useCallback(async () => {
    if (
      sessionRef.current?.authSource !== 'supabase' ||
      sessionRef.current?.role !== 'admin'
    ) {
      return;
    }

    const requestId = ++readingsRequestIdRef.current;
    setReadingsLoading(true);
    setReadingsError(null);

    try {
      const [consumersRes, readingsRes, billsRes] = await Promise.all([
        fetchConsumersForAdmin(),
        fetchMeterReadingsForAdmin(consumersRef.current),
        fetchBillsForAdmin(consumersRef.current),
      ]);

      if (
        requestId !== readingsRequestIdRef.current ||
        sessionRef.current?.authSource !== 'supabase' ||
        sessionRef.current?.role !== 'admin'
      ) {
        return;
      }

      const embeddedConsumers = mergeConsumersWithEmbedded(
        (readingsRes.embeddedConsumers as Consumer[]) || [],
        (billsRes.embeddedConsumers as Consumer[]) || []
      );
      let latestConsumers = consumersRef.current;

      if (!consumersRes.error) {
        latestConsumers = mergeConsumersWithEmbedded(
          (consumersRes.data as Consumer[]) || [],
          embeddedConsumers
        );
        consumersRef.current = latestConsumers;
        setConsumers(latestConsumers);
        setConsumersError(null);
      } else {
        latestConsumers = mergeConsumersWithEmbedded(
          consumersRef.current,
          embeddedConsumers
        );
        consumersRef.current = latestConsumers;
        setConsumers(latestConsumers);
        setConsumersError(consumersRes.error.message);
      }

      let latestReadings = readingsRef.current;
      if (readingsRes.error) {
        setReadingsError(readingsRes.error.message);
      } else {
        latestReadings = resolveReadingsConsumerIds(
          (readingsRes.data as MeterReading[]) || [],
          latestConsumers
        );
        readingsRef.current = latestReadings;
        setReadings(latestReadings);
        setReadingsError(null);
      }

      if (!billsRes.error) {
        const enrichedBills = enrichSupabaseBillsForList(
          (billsRes.data as Bill[]) || [],
          latestConsumers,
          latestReadings,
          tariffsRef.current
        );
        billsRef.current = enrichedBills;
        setBills(enrichedBills);
        setBillsError(null);
      }
    } catch (err) {
      if (requestId === readingsRequestIdRef.current) {
        setReadingsError(
          err instanceof Error ? err.message : 'Unable to load meter readings.'
        );
      }
    } finally {
      if (requestId === readingsRequestIdRef.current) {
        setReadingsLoading(false);
      }
    }
  }, []);

  const refreshAdminBills = useCallback(async () => {
    if (
      sessionRef.current?.authSource !== 'supabase' ||
      sessionRef.current?.role !== 'admin'
    ) {
      return;
    }

    const requestId = ++billsRequestIdRef.current;
    setBillsLoading(true);
    setBillsError(null);

    try {
      const [consumersRes, readingsRes, billsRes] = await Promise.all([
        fetchConsumersForAdmin(),
        fetchMeterReadingsForAdmin(consumersRef.current),
        fetchBillsForAdmin(consumersRef.current),
      ]);

      if (
        requestId !== billsRequestIdRef.current ||
        sessionRef.current?.authSource !== 'supabase' ||
        sessionRef.current?.role !== 'admin'
      ) {
        return;
      }

      const embeddedConsumers = mergeConsumersWithEmbedded(
        (readingsRes.embeddedConsumers as Consumer[]) || [],
        (billsRes.embeddedConsumers as Consumer[]) || []
      );

      let latestConsumers = consumersRef.current;
      if (!consumersRes.error) {
        latestConsumers = mergeConsumersWithEmbedded(
          (consumersRes.data as Consumer[]) || [],
          embeddedConsumers
        );
        consumersRef.current = latestConsumers;
        setConsumers(latestConsumers);
        setConsumersError(null);
      } else {
        latestConsumers = mergeConsumersWithEmbedded(
          consumersRef.current,
          embeddedConsumers
        );
        consumersRef.current = latestConsumers;
        setConsumers(latestConsumers);
        setConsumersError(consumersRes.error.message);
      }

      let latestReadings = readingsRef.current;
      if (!readingsRes.error) {
        latestReadings = resolveReadingsConsumerIds(
          (readingsRes.data as MeterReading[]) || [],
          latestConsumers
        );
        readingsRef.current = latestReadings;
        setReadings(latestReadings);
        setReadingsError(null);
      }

      if (billsRes.error) {
        setBillsError(billsRes.error.message);
      } else {
        const enriched = enrichSupabaseBillsForList(
          (billsRes.data as Bill[]) || [],
          latestConsumers,
          latestReadings,
          tariffsRef.current
        );
        billsRef.current = enriched;
        setBills(enriched);
        setBillsError(null);
      }
    } catch (err) {
      if (requestId === billsRequestIdRef.current) {
        setBillsError(
          err instanceof Error ? err.message : 'Unable to load electricity bills.'
        );
      }
    } finally {
      if (requestId === billsRequestIdRef.current) {
        setBillsLoading(false);
      }
    }
  }, []);

  const refreshConsumerBills = useCallback(async () => {
    if (
      sessionRef.current?.authSource !== 'supabase' ||
      sessionRef.current?.role !== 'consumer'
    ) {
      return;
    }

    const requestId = ++billsRequestIdRef.current;
    setBillsLoading(true);
    setBillsError(null);

    try {
      let linkedConsumer =
        consumersRef.current.find((c) => c.id === sessionRef.current?.consumerId) ||
        consumersRef.current[0];

      if (!linkedConsumer?.supabaseId) {
        const { data: fetchedConsumer, error: consumerErr } =
          await fetchMyLinkedConsumer();
        if (requestId !== billsRequestIdRef.current) return;

        if (consumerErr) {
          setBillsError(consumerErr.message);
          return;
        }
        if (fetchedConsumer) {
          linkedConsumer = fetchedConsumer as Consumer;
          consumersRef.current = [linkedConsumer];
          setConsumers([linkedConsumer]);
        }
      }

      if (!linkedConsumer?.supabaseId) {
        billsRef.current = [];
        setBills([]);
        return;
      }

      const { data, error } = await fetchBillsForConsumer(
        linkedConsumer.supabaseId,
        linkedConsumer
      );

      if (
        requestId !== billsRequestIdRef.current ||
        sessionRef.current?.authSource !== 'supabase' ||
        sessionRef.current?.role !== 'consumer'
      ) {
        return;
      }

      if (error) {
        setBillsError(error.message);
      } else {
        const enriched = enrichSupabaseBillsForList(
          (data as Bill[]) || [],
          [linkedConsumer],
          [],
          tariffsRef.current
        );
        billsRef.current = enriched;
        setBills(enriched);
        setBillsError(null);
      }
    } catch (err) {
      if (requestId === billsRequestIdRef.current) {
        setBillsError(
          err instanceof Error ? err.message : 'Unable to load electricity bills.'
        );
      }
    } finally {
      if (requestId === billsRequestIdRef.current) {
        setBillsLoading(false);
      }
    }
  }, []);

  const refreshPayments = useCallback(async () => {
    if (sessionRef.current?.authSource !== 'supabase') {
      return;
    }

    const requestId = ++paymentsRequestIdRef.current;
    setPaymentsLoading(true);
    setPaymentsError(null);

    try {
      if (sessionRef.current.role === 'admin') {
        const [consumersRes, billsRes, paymentsRes] = await Promise.all([
          fetchConsumersForAdmin(),
          fetchBillsForAdmin(consumersRef.current),
          fetchPaymentsForAdmin(consumersRef.current, billsRef.current),
        ]);

        if (
          requestId !== paymentsRequestIdRef.current ||
          sessionRef.current?.authSource !== 'supabase' ||
          sessionRef.current?.role !== 'admin'
        ) {
          return;
        }

        let latestConsumers = consumersRef.current;
        if (!consumersRes.error) {
          latestConsumers = mergeConsumersWithEmbedded(
            (consumersRes.data as Consumer[]) || [],
            (billsRes.embeddedConsumers as Consumer[]) || []
          );
          consumersRef.current = latestConsumers;
          setConsumers(latestConsumers);
        }

        let latestBills = billsRef.current;
        if (!billsRes.error) {
          latestBills = enrichSupabaseBillsForList(
            (billsRes.data as Bill[]) || [],
            latestConsumers,
            readingsRef.current,
            tariffsRef.current
          );
          billsRef.current = latestBills;
          setBills(latestBills);
          setBillsError(null);
        }

        if (paymentsRes.error) {
          setPaymentsError(paymentsRes.error.message);
        } else {
          const resolved = resolveSupabasePaymentsForList(
            (paymentsRes.data as PaymentRecord[]) || [],
            latestConsumers,
            latestBills
          );
          paymentsRef.current = resolved;
          setPayments(resolved);
          setPaymentsError(null);
        }
        return;
      }

      // Consumer role refresh
      let linkedConsumer =
        consumersRef.current.find((c) => c.id === sessionRef.current?.consumerId) ||
        consumersRef.current[0];

      if (!linkedConsumer?.supabaseId) {
        const { data: fetchedConsumer, error: consumerErr } =
          await fetchMyLinkedConsumer();
        if (requestId !== paymentsRequestIdRef.current) return;

        if (consumerErr) {
          setPaymentsError(consumerErr.message);
          return;
        }
        if (fetchedConsumer) {
          linkedConsumer = fetchedConsumer as Consumer;
          consumersRef.current = [linkedConsumer];
          setConsumers([linkedConsumer]);
        }
      }

      if (!linkedConsumer?.supabaseId) {
        paymentsRef.current = [];
        setPayments([]);
        return;
      }

      const billsRes = await fetchBillsForConsumer(
        linkedConsumer.supabaseId,
        linkedConsumer
      );
      if (requestId !== paymentsRequestIdRef.current) return;

      let latestBills = billsRef.current;
      if (!billsRes.error) {
        latestBills = enrichSupabaseBillsForList(
          (billsRes.data as Bill[]) || [],
          [linkedConsumer],
          [],
          tariffsRef.current
        );
        billsRef.current = latestBills;
        setBills(latestBills);
        setBillsError(null);
      }

      const paymentsRes = await fetchPaymentsForConsumer(
        linkedConsumer.supabaseId,
        linkedConsumer,
        latestBills
      );

      if (
        requestId !== paymentsRequestIdRef.current ||
        sessionRef.current?.authSource !== 'supabase' ||
        sessionRef.current?.role !== 'consumer'
      ) {
        return;
      }

      if (paymentsRes.error) {
        setPaymentsError(paymentsRes.error.message);
      } else {
        const resolved = resolveSupabasePaymentsForList(
          (paymentsRes.data as PaymentRecord[]) || [],
          [linkedConsumer],
          latestBills
        );
        paymentsRef.current = resolved;
        setPayments(resolved);
        setPaymentsError(null);
      }
    } catch (err) {
      if (requestId === paymentsRequestIdRef.current) {
        setPaymentsError(
          err instanceof Error ? err.message : 'Unable to load payment records.'
        );
      }
    } finally {
      if (requestId === paymentsRequestIdRef.current) {
        setPaymentsLoading(false);
      }
    }
  }, [resolveSupabasePaymentsForList]);

  const addMeterReading = useCallback(
    async (input: AddReadingInput): Promise<ActionResult<MeterReading>> => {
      if (!input.consumerId?.trim()) {
        return { ok: false, error: 'Consumer selection is required.' };
      }
      if (!Number.isFinite(input.previousReading) || input.previousReading < 0) {
        return { ok: false, error: 'Previous reading must be a valid non-negative number.' };
      }
      if (!Number.isFinite(input.currentReading) || input.currentReading < 0) {
        return { ok: false, error: 'Current reading must be a valid non-negative number.' };
      }
      if (input.currentReading < input.previousReading) {
        return {
          ok: false,
          error: 'Current reading cannot be lower than previous reading.',
        };
      }
      if (!input.billingMonth || !/^\d{4}-\d{2}$/.test(input.billingMonth)) {
        return { ok: false, error: 'Billing month must be in YYYY-MM format (e.g. 2026-12).' };
      }
      if (!input.readingDate) {
        return { ok: false, error: 'Reading date is required.' };
      }

      const duplicate = readingsRef.current.find(
        (r) => r.consumerId === input.consumerId && r.billingMonth === input.billingMonth
      );
      if (duplicate) {
        return {
          ok: false,
          error: `A meter reading already exists for ${input.billingMonth} (${duplicate.id}). Duplicate billing-period readings are prevented.`,
        };
      }

      if (sessionRef.current?.authSource === 'supabase') {
        if (sessionRef.current.role !== 'admin') {
          return {
            ok: false,
            error: 'Only administrators can record meter readings.',
          };
        }

        const targetConsumer = consumersRef.current.find(
          (c) => c.id === input.consumerId
        );
        if (!targetConsumer?.supabaseId) {
          return {
            ok: false,
            error: 'Selected consumer is missing a Supabase record ID.',
          };
        }

        const { data: created, error } = await createMeterReadingInSupabase({
          consumerSupabaseId: targetConsumer.supabaseId,
          consumerNumber: targetConsumer.id,
          billingMonth: input.billingMonth,
          previousReading: input.previousReading,
          currentReading: input.currentReading,
          readingDate: input.readingDate,
          recordedBy: input.recordedBy || sessionRef.current.displayName || 'Admin Portal',
        });

        if (error || !created) {
          const message = error?.message || 'Failed to save meter reading in Supabase.';
          notify({
            type: 'error',
            title: 'Reading Save Failed',
            description: message,
          });
          return { ok: false, error: message };
        }

        const createdReading = created as MeterReading;
        const alreadyInList = readingsRef.current.some(
          (r) =>
            (createdReading.supabaseId && r.supabaseId === createdReading.supabaseId) ||
            r.id === createdReading.id ||
            (r.consumerId === createdReading.consumerId &&
              r.billingMonth === createdReading.billingMonth)
        );
        const next = alreadyInList
          ? readingsRef.current
          : [createdReading, ...readingsRef.current];
        readingsRef.current = next;
        setReadings(next);

        notify({
          type: 'success',
          title: 'Meter Reading Recorded',
          description: `${createdReading.unitsConsumed} kWh saved to Supabase for ${createdReading.billingMonth}.`,
        });
        return { ok: true, data: createdReading };
      }

      const unitsConsumed = input.currentReading - input.previousReading;
      const newReading: MeterReading = {
        id: `RDG-${Date.now().toString().slice(-6)}`,
        consumerId: input.consumerId,
        billingMonth: input.billingMonth,
        previousReading: input.previousReading,
        currentReading: input.currentReading,
        unitsConsumed,
        readingDate: input.readingDate,
        recordedBy: input.recordedBy || 'Admin Portal',
      };

      const next = [newReading, ...readingsRef.current];
      readingsRef.current = next;
      setReadings(next);
      storageService.saveReadings(next);
      notify({
        type: 'success',
        title: 'Meter Reading Recorded',
        description: `${unitsConsumed} kWh logged for ${input.billingMonth}.`,
      });
      return { ok: true, data: newReading };
    },
    [notify]
  );

  const generateBillForReading = useCallback(
    async (
      readingId: string,
      billDateOrOptions?: string | GenerateBillOptions
    ): Promise<ActionResult<Bill>> => {
      const options: GenerateBillOptions =
        typeof billDateOrOptions === 'string'
          ? { billDate: billDateOrOptions }
          : billDateOrOptions || {};

      const reading = readingsRef.current.find(
        (r) => r.id === readingId || (r.supabaseId && r.supabaseId === readingId)
      );
      if (!reading) {
        return { ok: false, error: 'Meter reading not found.' };
      }

      const existingBill = billsRef.current.find(
        (b) =>
          b.readingId === reading.id ||
          (reading.supabaseId && b.readingId === reading.supabaseId)
      );
      if (existingBill) {
        return {
          ok: false,
          error: `Bill ${existingBill.billNumber} has already been generated for this reading.`,
        };
      }

      const lockKey = reading.supabaseId || reading.id;
      if (billGenerationInFlightReadingIdsRef.current.has(lockKey)) {
        return {
          ok: false,
          error: 'Bill generation is already in progress for this meter reading.',
        };
      }

      billGenerationInFlightReadingIdsRef.current.add(lockKey);
      try {
        const consumer =
          consumersRef.current.find((c) => c.id === reading.consumerId) ||
          (reading.consumerSupabaseId
            ? consumersRef.current.find((c) => c.supabaseId === reading.consumerSupabaseId)
            : undefined);
      if (!consumer) {
        return { ok: false, error: 'Associated consumer not found.' };
      }

      const genDate = options.billDate || new Date().toISOString().slice(0, 10);
      const dueDate =
        options.dueDateOverride || addDaysToIsoDate(genDate, tariffs.dueDays);
      const isOverdue =
        options.statusOverride === 'Pending'
          ? false
          : options.statusOverride === 'Overdue'
            ? true
            : settings.autoApplyLateFee && isDateOverdue(dueDate);

      const calc = calculateElectricityBill({
        category: consumer.category,
        units: reading.unitsConsumed,
        isOverdue,
        tariffSettings: tariffs,
      });

      const resolvedStatus =
        options.statusOverride || (isOverdue ? 'Overdue' : 'Pending');

      if (sessionRef.current?.authSource === 'supabase') {
        if (sessionRef.current.role !== 'admin') {
          return {
            ok: false,
            error: 'Only administrators can generate electricity bills.',
          };
        }

        const consumerSupabaseId = consumer.supabaseId || reading.consumerSupabaseId;
        const readingSupabaseId = reading.supabaseId || reading.id;

        if (!consumerSupabaseId) {
          return {
            ok: false,
            error: 'Associated consumer is missing a Supabase UUID (consumers.id).',
          };
        }

        if (!readingSupabaseId) {
          return {
            ok: false,
            error: 'Selected meter reading is missing a Supabase UUID (meter_readings.id).',
          };
        }

        // Preserve any previously locally-generated bill number for the same reading/month if no override was explicitly supplied
        const localBills = storageService.loadSnapshot().bills;
        const matchingLocalBill = localBills.find(
          (lb) =>
            lb.readingId === reading.id ||
            (lb.consumerId === consumer.id &&
              lb.billingMonth === reading.billingMonth &&
              lb.unitsConsumed === reading.unitsConsumed &&
              Math.abs(lb.totalAmount - calc.totalAmount) < 0.01)
        );

        const billNumber =
          options.billNumberOverride?.trim() ||
          (matchingLocalBill?.billNumber &&
          !billsRef.current.some((b) => b.billNumber === matchingLocalBill.billNumber)
            ? matchingLocalBill.billNumber
            : `VLT-${reading.billingMonth.replace('-', '')}-${Math.floor(
                1000 + Math.random() * 9000
              )}`);

        const { data: persisted, alreadyExists, error } = await createBillInSupabase({
          consumerSupabaseId,
          readingSupabaseId,
          consumerNumber: consumer.id,
          billNumber,
          billingMonth: reading.billingMonth,
          previousReading: reading.previousReading,
          currentReading: reading.currentReading,
          unitsConsumed: reading.unitsConsumed,
          category: consumer.category,
          slabBreakdown: calc.slabBreakdown,
          energyCharge: calc.energyCharge,
          fixedCharge: calc.fixedCharge,
          taxRate: calc.taxRate,
          taxAmount: calc.taxAmount,
          lateFee: calc.lateFee,
          totalAmount: calc.totalAmount,
          billDate: genDate,
          dueDate,
          status: resolvedStatus,
        });

        if (error || !persisted) {
          const message = error?.message || 'Failed to save electricity bill in Supabase.';
          notify({
            type: 'error',
            title: 'Bill Save Failed',
            description: message,
          });
          return { ok: false, error: message };
        }

        const [enrichedBill] = enrichSupabaseBillsForList(
          [persisted as Bill],
          consumersRef.current,
          readingsRef.current,
          tariffsRef.current
        );

        const alreadyInState = billsRef.current.some(
          (b) =>
            (enrichedBill.supabaseId && b.supabaseId === enrichedBill.supabaseId) ||
            b.id === enrichedBill.id ||
            b.billNumber === enrichedBill.billNumber
        );

        if (!alreadyInState) {
          const next = [enrichedBill, ...billsRef.current];
          billsRef.current = next;
          setBills(next);
        }

        if (alreadyExists) {
          const message = `Bill ${enrichedBill.billNumber} already exists in Supabase for this meter reading.`;
          notify({
            type: 'info',
            title: 'Existing Bill Loaded',
            description: message,
          });
          return { ok: true, data: enrichedBill };
        }

        notify({
          type: 'success',
          title: 'Electricity Bill Generated',
          description: `${enrichedBill.billNumber} saved to Supabase for ${consumer.fullName}.`,
        });
        return { ok: true, data: enrichedBill };
      }

      const billNumber =
        options.billNumberOverride?.trim() ||
        `VLT-${reading.billingMonth.replace('-', '')}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;

      const newBill: Bill = {
        id: `BILL-${Date.now().toString().slice(-6)}`,
        billNumber,
        consumerId: consumer.id,
        readingId: reading.id,
        billingMonth: reading.billingMonth,
        previousReading: reading.previousReading,
        currentReading: reading.currentReading,
        unitsConsumed: reading.unitsConsumed,
        category: consumer.category,
        slabBreakdown: calc.slabBreakdown,
        energyCharge: calc.energyCharge,
        fixedCharge: calc.fixedCharge,
        taxRate: calc.taxRate,
        taxAmount: calc.taxAmount,
        lateFee: calc.lateFee,
        totalAmount: calc.totalAmount,
        billDate: genDate,
        dueDate,
        status: resolvedStatus,
      };

      const next = [newBill, ...billsRef.current];
      billsRef.current = next;
      setBills(next);
        storageService.saveBills(next);
        notify({
          type: 'success',
          title: 'Electricity Bill Generated',
          description: `${newBill.billNumber} generated for ${consumer.fullName}.`,
        });
        return { ok: true, data: newBill };
      } finally {
        billGenerationInFlightReadingIdsRef.current.delete(lockKey);
      }
    },
    [tariffs, settings.autoApplyLateFee, notify]
  );

  const processSimulatedPayment = useCallback(
    async (
      billId: string,
      method: PaymentMethod
    ): Promise<ActionResult<PaymentRecord>> => {
      const bill = billsRef.current.find(
        (b) => b.id === billId || (b.supabaseId && b.supabaseId === billId)
      );
      if (!bill) {
        return { ok: false, error: 'Bill record not found.' };
      }
      if (bill.status === 'Paid') {
        return {
          ok: false,
          error: 'This bill is already paid. Duplicate payments are blocked.',
        };
      }
      if (!Number.isFinite(bill.totalAmount) || bill.totalAmount <= 0) {
        return {
          ok: false,
          error: 'Bill total amount must be a positive number greater than zero.',
        };
      }

      const existingPayment = paymentsRef.current.find(
        (p) =>
          p.billId === bill.id ||
          (bill.supabaseId && p.billSupabaseId === bill.supabaseId)
      );
      if (existingPayment && sessionRef.current?.authSource !== 'supabase') {
        return {
          ok: false,
          error: 'A payment record already exists for this bill.',
        };
      }

      const consumer =
        consumersRef.current.find((c) => c.id === bill.consumerId) ||
        (bill.consumerSupabaseId
          ? consumersRef.current.find((c) => c.supabaseId === bill.consumerSupabaseId)
          : undefined);

      if (
        existingPayment &&
        sessionRef.current?.authSource === 'supabase' &&
        existingPayment.consumerSupabaseId &&
        (bill.consumerSupabaseId || consumer?.supabaseId) &&
        existingPayment.consumerSupabaseId !==
          (bill.consumerSupabaseId || consumer?.supabaseId)
      ) {
        return {
          ok: false,
          error:
            'Existing payment record does not match the selected consumer account.',
        };
      }

      const lockKey = bill.supabaseId || bill.id;
      if (paymentInFlightBillIdsRef.current.has(lockKey)) {
        return {
          ok: false,
          error: 'A simulated payment is already being processed for this bill.',
        };
      }

      const nowIso = new Date().toISOString();
      const txnRef = `VLT-SIM-${Date.now().toString().slice(-8)}-${Math.floor(
        100 + Math.random() * 900
      )}`;

      paymentInFlightBillIdsRef.current.add(lockKey);
      try {
        if (sessionRef.current?.authSource === 'supabase') {
          const billSupabaseId = bill.supabaseId || bill.id;
          const consumerSupabaseId = bill.consumerSupabaseId || consumer?.supabaseId;

          if (!billSupabaseId) {
            return {
              ok: false,
              error: 'Selected bill is missing a Supabase UUID (bills.id).',
            };
          }
          if (!consumerSupabaseId) {
            return {
              ok: false,
              error: 'Associated consumer is missing a Supabase UUID (consumers.id).',
            };
          }

          const result = await createSimulatedPaymentInSupabase({
            billSupabaseId,
            consumerSupabaseId,
            billNumber: bill.billNumber,
            consumerNumber: consumer?.id || bill.consumerId,
            consumerName: consumer?.fullName || bill.consumerId,
            billingMonth: bill.billingMonth,
            amount: bill.totalAmount,
            method,
            transactionRef: txnRef,
            paymentDate: nowIso,
            note: 'DEMO PAYMENT — NO REAL MONEY TRANSFERRED',
          });

          if (result.error || !result.data) {
            const message =
              result.error?.message ||
              'Failed to persist simulated payment in Supabase.';
            if (result.partialBillUpdateFailed) {
              await refreshPayments();
            }
            notify({
              type: 'error',
              title: 'Simulated Payment Failed',
              description: message,
            });
            return { ok: false, error: message };
          }

          const [resolvedPayment] = resolveSupabasePaymentsForList(
            [result.data as PaymentRecord],
            consumersRef.current,
            billsRef.current
          );

          const updatedBills = billsRef.current.map((b) =>
            b.id === bill.id || (b.supabaseId && b.supabaseId === billSupabaseId)
              ? { ...b, status: 'Paid' as const, paidAt: resolvedPayment.paymentDate }
              : b
          );
          const alreadyListed = paymentsRef.current.some(
            (p) =>
              (resolvedPayment.supabaseId &&
                p.supabaseId === resolvedPayment.supabaseId) ||
              p.id === resolvedPayment.id ||
              p.billId === resolvedPayment.billId
          );
          const updatedPayments = alreadyListed
            ? paymentsRef.current
            : [resolvedPayment, ...paymentsRef.current];

          billsRef.current = updatedBills;
          paymentsRef.current = updatedPayments;
          setBills(updatedBills);
          setPayments(updatedPayments);

          await refreshPayments();

          const wasReconciledExisting = Boolean(result.alreadyExists);
          notify({
            type: 'success',
            title: wasReconciledExisting
              ? 'Existing Payment Finalized'
              : 'Simulated Payment Confirmed',
            description: wasReconciledExisting
              ? `Existing payment ${resolvedPayment.transactionRef} verified · Bill ${bill.billNumber} marked Paid in Supabase.`
              : `Ref ${resolvedPayment.transactionRef} · Bill ${bill.billNumber} marked Paid in Supabase.`,
          });

          return { ok: true, data: resolvedPayment };
        }

        // Demo Mode (localStorage) preserved exactly
        const record: PaymentRecord = {
          id: `PAY-${Date.now().toString().slice(-6)}`,
          transactionRef: txnRef,
          billId: bill.id,
          billNumber: bill.billNumber,
          consumerId: bill.consumerId,
          consumerName: consumer?.fullName || bill.consumerId,
          billingMonth: bill.billingMonth,
          amount: bill.totalAmount,
          method,
          paymentDate: nowIso,
          status: 'Success',
          note: 'DEMO PAYMENT — NO REAL MONEY TRANSFERRED',
        };

        const updatedBills = billsRef.current.map((b) =>
          b.id === bill.id ? { ...b, status: 'Paid' as const, paidAt: nowIso } : b
        );
        const updatedPayments = [record, ...paymentsRef.current];

        billsRef.current = updatedBills;
        paymentsRef.current = updatedPayments;
        setBills(updatedBills);
        setPayments(updatedPayments);
        storageService.saveBills(updatedBills);
        storageService.savePayments(updatedPayments);

        notify({
          type: 'success',
          title: 'Simulated Payment Confirmed',
          description: `Ref ${txnRef} · Bill ${bill.billNumber} marked Paid.`,
        });

        return { ok: true, data: record };
      } finally {
        paymentInFlightBillIdsRef.current.delete(lockKey);
      }
    },
    [notify, refreshPayments, resolveSupabasePaymentsForList]
  );

  const submitComplaint = useCallback(
    (input: SubmitComplaintInput): ActionResult<Complaint> => {
      const currentSession = sessionRef.current;
      if (!currentSession || currentSession.role !== 'consumer') {
        const message = 'Only authenticated consumers can submit service complaints.';
        notify({ type: 'error', title: 'Submission Restricted', description: message });
        return { ok: false, error: message };
      }

      if (currentSession.authSource === 'supabase') {
        const message =
          'Complaint persistence requires a Supabase complaints table, which is not present in the current database schema. Complaints are currently supported in Demo Mode only.';
        notify({ type: 'warning', title: 'Demo Mode Feature Only', description: message });
        return { ok: false, error: message };
      }

      const subject = input.subject.trim();
      const description = input.description.trim();
      if (subject.length < 3) {
        const message = 'Please enter a brief subject (at least 3 characters).';
        notify({ type: 'error', title: 'Invalid Subject', description: message });
        return { ok: false, error: message };
      }
      if (description.length < 10) {
        const message = 'Please describe your issue in at least 10 characters.';
        notify({ type: 'error', title: 'Description Too Short', description: message });
        return { ok: false, error: message };
      }

      const activeConsumer =
        consumersRef.current.find((c) => c.id === currentSession.consumerId) ||
        consumersRef.current.find(
          (c) => c.email.toLowerCase() === currentSession.email.toLowerCase()
        ) ||
        consumersRef.current[0];

      if (!activeConsumer) {
        const message = 'Unable to resolve consumer profile for this complaint.';
        notify({ type: 'error', title: 'Consumer Not Found', description: message });
        return { ok: false, error: message };
      }

      const maxSuffix = complaintsRef.current.reduce((max, item) => {
        const match = /^CMP-(\d+)$/.exec(item.id);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 1000);

      const nowIso = new Date().toISOString();
      const created: Complaint = {
        id: `CMP-${maxSuffix + 1}`,
        consumerId: activeConsumer.id,
        consumerName: activeConsumer.fullName,
        category: input.category,
        subject,
        description,
        status: 'Open',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const next = [created, ...complaintsRef.current];
      complaintsRef.current = next;
      setComplaints(next);
      storageService.saveComplaints(next);

      notify({
        type: 'success',
        title: `Complaint Submitted (${created.id})`,
        description: 'Your complaint has been logged with status Open.',
      });

      return { ok: true, data: created };
    },
    [notify]
  );

  const updateComplaintStatus = useCallback(
    (
      id: string,
      status: ComplaintStatus,
      adminNotes?: string
    ): ActionResult<Complaint> => {
      const currentSession = sessionRef.current;
      if (!currentSession || currentSession.role !== 'admin') {
        const message = 'Only authenticated Board Admins can update complaint status.';
        notify({ type: 'error', title: 'Unauthorized Action', description: message });
        return { ok: false, error: message };
      }

      if (currentSession.authSource === 'supabase') {
        const message =
          'Complaint updates require a Supabase complaints table, which is not present in the current database schema. Complaints are currently supported in Demo Mode only.';
        notify({ type: 'warning', title: 'Demo Mode Feature Only', description: message });
        return { ok: false, error: message };
      }

      const existing = complaintsRef.current.find((c) => c.id === id);
      if (!existing) {
        const message = 'Complaint record not found.';
        notify({ type: 'error', title: 'Not Found', description: message });
        return { ok: false, error: message };
      }

      const trimmedNotes =
        typeof adminNotes === 'string' ? adminNotes.trim() : existing.adminNotes;
      const updated: Complaint = {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
        adminNotes: trimmedNotes || undefined,
      };

      const next = complaintsRef.current.map((c) => (c.id === id ? updated : c));
      complaintsRef.current = next;
      setComplaints(next);
      storageService.saveComplaints(next);

      notify({
        type: status === 'Resolved' ? 'success' : 'info',
        title: `Complaint ${updated.id} Updated`,
        description: `Status changed to ${status}.`,
      });

      return { ok: true, data: updated };
    },
    [notify]
  );

  const updateTariffs = useCallback(
    (nextTariffs: TariffSettings): ActionResult<TariffSettings> => {
      if (sessionRef.current?.authSource === 'supabase') {
        const message =
          'Tariff editing is disabled in Supabase Mode because the current database schema does not include a persisted tariffs table. Standard board tariffs remain active, and tariff editing is available in Demo Mode.';
        notify({
          type: 'warning',
          title: 'Read-Only in Supabase Mode',
          description: message,
        });
        return { ok: false, error: message };
      }

      if (
        !Number.isFinite(nextTariffs.taxPercentage) ||
        nextTariffs.taxPercentage < 0 ||
        !Number.isFinite(nextTariffs.dueDays) ||
        nextTariffs.dueDays < 1 ||
        !Number.isFinite(nextTariffs.lateFeeFlat) ||
        nextTariffs.lateFeeFlat < 0
      ) {
        const message = 'Tax percentage, due window (>= 1 day), and late fee must be valid non-negative numbers.';
        notify({ type: 'error', title: 'Invalid Tariff Rules', description: message });
        return { ok: false, error: message };
      }

      for (const cat of ['Domestic', 'Commercial', 'Industrial'] as ConsumerCategory[]) {
        const cfg = nextTariffs.categories[cat];
        if (!Number.isFinite(cfg.fixedCharge) || cfg.fixedCharge < 0) {
          const message = `${cat} fixed charge must be a non-negative number.`;
          notify({ type: 'error', title: 'Invalid Fixed Charge', description: message });
          return { ok: false, error: message };
        }
        for (const slab of cfg.slabs) {
          if (!Number.isFinite(slab.ratePerUnit) || slab.ratePerUnit < 0) {
            const message = `${cat} slab "${slab.label}" must have a valid non-negative rate.`;
            notify({ type: 'error', title: 'Invalid Slab Rate', description: message });
            return { ok: false, error: message };
          }
        }
      }

      tariffsRef.current = nextTariffs;
      setTariffs(nextTariffs);
      storageService.saveTariffs(nextTariffs);
      notify({
        type: 'success',
        title: 'Tariff Schedule Updated',
        description: 'New slab rates will apply to newly generated bills in Demo Mode.',
      });
      return { ok: true, data: nextTariffs };
    },
    [notify]
  );

  const updateUtilitySettings = useCallback(
    (nextSettings: UtilitySettings) => {
      setSettings(nextSettings);
      storageService.saveSettings(nextSettings);
      notify({
        type: 'success',
        title: 'Utility Settings Saved',
        description: 'Board profile and billing defaults updated.',
      });
    },
    [notify]
  );

  const resetDemoDatabase = useCallback(() => {
    if (sessionRef.current?.authSource === 'supabase') {
      notify({
        type: 'warning',
        title: 'Unavailable in Supabase Mode',
        description: 'Reset Demo Data is disabled for authenticated Supabase sessions.',
      });
      return;
    }

    const fresh = storageService.resetToDemoSeed();
    setConsumers(fresh.consumers);
    setReadings(fresh.readings);
    setBills(fresh.bills);
    setPayments(fresh.payments);
    complaintsRef.current = fresh.complaints;
    setComplaints(fresh.complaints);
    tariffsRef.current = fresh.tariffs;
    setTariffs(fresh.tariffs);
    setSettings(fresh.settings);
    if (notificationScopeKey.startsWith('demo:')) {
      setReadNotificationIds([]);
      storageService.saveReadNotificationIds(notificationScopeKey, []);
    }
    notify({
      type: 'info',
      title: 'Demo Data Reset',
      description: 'All 15 consumers, readings, bills, payments, and complaints restored to defaults.',
    });
  }, [notificationScopeKey, notify]);

  return (
    <VolterraContext.Provider
      value={{
        session,
        authLoading,
        consumers,
        consumersError,
        linkableProfiles,
        profileLookupBlocked,
        profileLookupMessage,
        readings,
        readingsLoading,
        readingsError,
        bills,
        billsLoading,
        billsError,
        payments,
        paymentsLoading,
        paymentsError,
        complaints,
        tariffs,
        settings,
        notifications,
        unreadNotificationCount,
        markNotificationRead,
        markAllNotificationsRead,
        toasts,
        notify,
        dismissToast,
        loginDemo,
        loginWithSupabase,
        logout,
        addConsumer,
        updateConsumer,
        toggleConsumerStatus,
        refreshMeterReadings,
        refreshAdminBills,
        refreshConsumerBills,
        refreshPayments,
        addMeterReading,
        generateBillForReading,
        processSimulatedPayment,
        submitComplaint,
        updateComplaintStatus,
        updateTariffs,
        updateUtilitySettings,
        resetDemoDatabase,
      }}
    >
      {children}
    </VolterraContext.Provider>
  );
}

export function useVolterraStore(): VolterraContextValue {
  const ctx = useContext(VolterraContext);
  if (!ctx) {
    throw new Error('useVolterraStore must be used inside VolterraProvider');
  }
  return ctx;
}
