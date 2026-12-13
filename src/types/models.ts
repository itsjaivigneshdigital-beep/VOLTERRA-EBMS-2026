export type ConsumerCategory = 'Domestic' | 'Commercial' | 'Industrial';

export type ConnectionStatus = 'Active' | 'Inactive';

export type BillStatus = 'Paid' | 'Pending' | 'Overdue';

export type PaymentMethod =
  | 'UPI — SIMULATED'
  | 'Debit card — SIMULATED'
  | 'Credit card — SIMULATED'
  | 'Net banking — SIMULATED';

export type UserRole = 'admin' | 'consumer';

export type AuthSource = 'demo' | 'supabase';

export interface AuthSession {
  role: UserRole;
  email: string;
  displayName: string;
  consumerId?: string;
  loginAt: string;
  authSource?: AuthSource;
}

export interface LinkableUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface Consumer {
  id: string; // e.g., CONS-1001 (maps to Supabase consumer_number)
  supabaseId?: string; // Supabase public.consumers.id (uuid)
  userId?: string | null; // Supabase public.consumers.user_id (uuid)
  fullName: string;
  email: string;
  phone: string;
  address: string;
  meterNumber: string;
  category: ConsumerCategory;
  status: ConnectionStatus;
  registrationDate: string; // ISO YYYY-MM-DD
}

export interface MeterReading {
  id: string;
  supabaseId?: string; // Supabase public.meter_readings.id (uuid)
  consumerSupabaseId?: string; // Supabase public.meter_readings.consumer_id (uuid)
  consumerId: string; // e.g., CONS-1001 (maps via consumers.consumer_number)
  billingMonth: string; // YYYY-MM e.g. '2026-12'
  previousReading: number;
  currentReading: number;
  unitsConsumed: number;
  readingDate: string; // ISO YYYY-MM-DD
  recordedBy: string;
}

export interface SlabLineItem {
  label: string;
  units: number;
  rate: number;
  amount: number;
}

export interface Bill {
  id: string;
  supabaseId?: string; // Supabase public.bills.id (uuid)
  consumerSupabaseId?: string; // Supabase public.bills.consumer_id (uuid)
  billNumber: string; // e.g., VLT-202612-1001
  consumerId: string;
  readingId: string;
  billingMonth: string; // YYYY-MM
  previousReading: number;
  currentReading: number;
  unitsConsumed: number;
  category: ConsumerCategory;
  slabBreakdown: SlabLineItem[];
  energyCharge: number;
  fixedCharge: number;
  taxRate: number; // 0.05
  taxAmount: number;
  lateFee: number;
  totalAmount: number;
  billDate: string; // ISO YYYY-MM-DD
  dueDate: string; // ISO YYYY-MM-DD (billDate + 15 days)
  status: BillStatus;
  paidAt?: string;
}

export interface PaymentRecord {
  id: string;
  supabaseId?: string; // Supabase public.payments.id (uuid)
  billSupabaseId?: string; // Supabase public.payments.bill_id (uuid)
  consumerSupabaseId?: string; // Supabase public.payments.consumer_id (uuid)
  transactionRef: string; // e.g., VLT-SIM-TXN-984210
  billId: string;
  billNumber: string;
  consumerId: string;
  consumerName: string;
  billingMonth: string;
  amount: number;
  method: PaymentMethod;
  paymentDate: string; // ISO timestamp
  status: 'Success';
  note: string;
}

export interface TariffSlab {
  id: string;
  label: string;
  uptoUnits: number | null; // null = infinity / remaining
  ratePerUnit: number;
}

export interface CategoryTariffConfig {
  category: ConsumerCategory;
  fixedCharge: number;
  slabs: TariffSlab[];
}

export interface TariffSettings {
  taxPercentage: number; // 5
  dueDays: number; // 15
  lateFeeFlat: number; // 50
  categories: Record<ConsumerCategory, CategoryTariffConfig>;
}

export interface UtilitySettings {
  boardName: string;
  boardSubtitle: string;
  boardAddress: string;
  supportEmail: string;
  supportPhone: string;
  gstin: string;
  autoApplyLateFee: boolean;
}

export type AppNotificationKind =
  | 'bill-generated'
  | 'due-reminder'
  | 'bill-overdue'
  | 'payment-success';

export type AppNotificationSeverity = 'info' | 'warning' | 'danger' | 'success';

export interface AppNotification {
  id: string;
  kind: AppNotificationKind;
  severity: AppNotificationSeverity;
  title: string;
  description: string;
  date: string; // ISO date or timestamp
  statusLabel: string;
  read: boolean;
  consumerId?: string;
  billId?: string;
  billNumber?: string;
  paymentId?: string;
  transactionRef?: string;
  amount?: number;
}

export type ComplaintCategory = 'Billing' | 'Meter' | 'Power Supply' | 'Other';

export type ComplaintStatus = 'Open' | 'In Progress' | 'Resolved';

export interface Complaint {
  id: string;
  consumerId: string;
  consumerName: string;
  category: ComplaintCategory;
  subject: string;
  description: string;
  status: ComplaintStatus;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  adminNotes?: string;
}

