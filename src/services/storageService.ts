import {
  INITIAL_SEED_DATA,
  SEED_COMPLAINTS,
  SEED_CONSUMERS,
  SEED_UTILITY_SETTINGS,
} from '../data/seedData';
import {
  AuthSession,
  Bill,
  Complaint,
  Consumer,
  MeterReading,
  PaymentRecord,
  TariffSettings,
  UtilitySettings,
} from '../types/models';
import { DEFAULT_TARIFF_SETTINGS, refreshBillOverdueStatus } from '../utils/billingEngine';

const STORAGE_KEYS = {
  CONSUMERS: 'volterra_ebms_consumers_v1',
  READINGS: 'volterra_ebms_readings_v1',
  BILLS: 'volterra_ebms_bills_v1',
  PAYMENTS: 'volterra_ebms_payments_v1',
  COMPLAINTS: 'volterra_ebms_complaints_v1',
  TARIFFS: 'volterra_ebms_tariffs_v1',
  SETTINGS: 'volterra_ebms_settings_v1',
  SESSION: 'volterra_ebms_session_v1',
} as const;

export interface VolterraDatabaseSnapshot {
  consumers: Consumer[];
  readings: MeterReading[];
  bills: Bill[];
  payments: PaymentRecord[];
  complaints: Complaint[];
  tariffs: TariffSettings;
  settings: UtilitySettings;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

/**
 * LocalStorage persistence adapter structured with repository methods
 * that map cleanly to future Supabase PostgreSQL tables & Edge Functions.
 */
export const storageService = {
  loadSnapshot(): VolterraDatabaseSnapshot {
    const tariffs = readJson<TariffSettings>(STORAGE_KEYS.TARIFFS, DEFAULT_TARIFF_SETTINGS);
    const settings = readJson<UtilitySettings>(STORAGE_KEYS.SETTINGS, SEED_UTILITY_SETTINGS);
    const consumers = readJson<Consumer[]>(STORAGE_KEYS.CONSUMERS, SEED_CONSUMERS);
    const readings = readJson<MeterReading[]>(STORAGE_KEYS.READINGS, INITIAL_SEED_DATA.readings);
    const rawBills = readJson<Bill[]>(STORAGE_KEYS.BILLS, INITIAL_SEED_DATA.bills);
    const payments = readJson<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, INITIAL_SEED_DATA.payments);
    const complaints = readJson<Complaint[]>(STORAGE_KEYS.COMPLAINTS, SEED_COMPLAINTS);

    // Ensure first load initializes storage keys
    if (!window.localStorage.getItem(STORAGE_KEYS.CONSUMERS)) {
      writeJson(STORAGE_KEYS.CONSUMERS, consumers);
      writeJson(STORAGE_KEYS.READINGS, readings);
      writeJson(STORAGE_KEYS.BILLS, rawBills);
      writeJson(STORAGE_KEYS.PAYMENTS, payments);
      writeJson(STORAGE_KEYS.COMPLAINTS, complaints);
      writeJson(STORAGE_KEYS.TARIFFS, tariffs);
      writeJson(STORAGE_KEYS.SETTINGS, settings);
    } else if (!window.localStorage.getItem(STORAGE_KEYS.COMPLAINTS)) {
      writeJson(STORAGE_KEYS.COMPLAINTS, complaints);
    }

    const bills = settings.autoApplyLateFee
      ? rawBills.map((bill) => refreshBillOverdueStatus(bill, tariffs))
      : rawBills;

    return {
      consumers,
      readings,
      bills,
      payments,
      complaints,
      tariffs,
      settings,
    };
  },

  saveConsumers(consumers: Consumer[]): void {
    writeJson(STORAGE_KEYS.CONSUMERS, consumers);
  },

  saveReadings(readings: MeterReading[]): void {
    writeJson(STORAGE_KEYS.READINGS, readings);
  },

  saveBills(bills: Bill[]): void {
    writeJson(STORAGE_KEYS.BILLS, bills);
  },

  savePayments(payments: PaymentRecord[]): void {
    writeJson(STORAGE_KEYS.PAYMENTS, payments);
  },

  saveComplaints(complaints: Complaint[]): void {
    writeJson(STORAGE_KEYS.COMPLAINTS, complaints);
  },

  saveTariffs(tariffs: TariffSettings): void {
    writeJson(STORAGE_KEYS.TARIFFS, tariffs);
  },

  saveSettings(settings: UtilitySettings): void {
    writeJson(STORAGE_KEYS.SETTINGS, settings);
  },

  loadSession(): AuthSession | null {
    return readJson<AuthSession | null>(STORAGE_KEYS.SESSION, null);
  },

  saveSession(session: AuthSession | null): void {
    if (session) {
      writeJson(STORAGE_KEYS.SESSION, session);
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
  },

  resetToDemoSeed(): VolterraDatabaseSnapshot {
    const fresh: VolterraDatabaseSnapshot = {
      consumers: SEED_CONSUMERS,
      readings: INITIAL_SEED_DATA.readings,
      bills: INITIAL_SEED_DATA.bills,
      payments: INITIAL_SEED_DATA.payments,
      complaints: SEED_COMPLAINTS,
      tariffs: DEFAULT_TARIFF_SETTINGS,
      settings: SEED_UTILITY_SETTINGS,
    };

    writeJson(STORAGE_KEYS.CONSUMERS, fresh.consumers);
    writeJson(STORAGE_KEYS.READINGS, fresh.readings);
    writeJson(STORAGE_KEYS.BILLS, fresh.bills);
    writeJson(STORAGE_KEYS.PAYMENTS, fresh.payments);
    writeJson(STORAGE_KEYS.COMPLAINTS, fresh.complaints);
    writeJson(STORAGE_KEYS.TARIFFS, fresh.tariffs);
    writeJson(STORAGE_KEYS.SETTINGS, fresh.settings);

    return fresh;
  },

  loadReadNotificationIds(scopeKey: string): string[] {
    if (!scopeKey) return [];
    const parsed = readJson<unknown>(`volterra_ebms_read_notifications_v1:${scopeKey}`, []);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  },

  saveReadNotificationIds(scopeKey: string, ids: string[]): void {
    if (!scopeKey) return;
    writeJson(`volterra_ebms_read_notifications_v1:${scopeKey}`, Array.from(new Set(ids)));
  },
};
