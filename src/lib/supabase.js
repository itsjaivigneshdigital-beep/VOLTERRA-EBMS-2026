import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawPublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

function normalizeSupabaseUrl(value) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || trimmed.includes('your-project-ref')) {
    return '';
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

const supabaseUrl = normalizeSupabaseUrl(rawUrl);
const supabasePublishableKey =
  typeof rawPublishableKey === 'string' ? rawPublishableKey.trim() : '';

const isPlaceholderUrl = !supabaseUrl;

const isPlaceholderKey =
  !supabasePublishableKey ||
  supabasePublishableKey.includes('your-supabase-publishable-key');

/**
 * True when both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
 * are provided with non-placeholder values.
 */
export const isSupabaseConfigured = !isPlaceholderUrl && !isPlaceholderKey;

/**
 * Reusable Supabase client configured with the public/publishable key only.
 * Returns null when environment variables have not been configured yet so
 * localStorage demo features continue operating without startup errors.
 *
 * @type {import('@supabase/supabase-js').SupabaseClient | null}
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Lightweight reachability test against the configured Supabase project.
 * Does not query, create, or modify any database tables.
 *
 * @returns {Promise<{ ok: boolean; status: string; message: string; latencyMs?: number }>}
 */
export async function testSupabaseConnection() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      status: 'not_configured',
      message:
        'Supabase environment variables are not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local and restart the dev server.',
    };
  }

  const startedAt = performance.now();

  try {
    // 1. Verify the @supabase/supabase-js Auth client responds
    const { error: authError } = await supabase.auth.getSession();
    if (authError) {
      return {
        ok: false,
        status: 'auth_error',
        message: `Supabase client error: ${authError.message}`,
      };
    }

    // 2. Verify the project gateway is reachable and accepts the publishable key
    // Note: /rest/v1/ (OpenAPI root) returns HTTP 404 when OpenAPI exposure is disabled
    // for publishable/anon keys, whereas /auth/v1/settings verifies both reachability and
    // apikey validity without touching any database tables.
    const cleanBaseUrl = new URL(supabaseUrl).origin;
    const response = await fetch(`${cleanBaseUrl}/auth/v1/settings`, {
      method: 'GET',
      headers: {
        apikey: supabasePublishableKey,
      },
    });

    const latencyMs = Math.round(performance.now() - startedAt);

    if (!response.ok) {
      return {
        ok: false,
        status: `http_${response.status}`,
        latencyMs,
        message:
          response.status === 401
            ? 'Supabase project reached, but VITE_SUPABASE_PUBLISHABLE_KEY was rejected (HTTP 401). Check your publishable key.'
            : `Supabase project responded with HTTP ${response.status} at ${cleanBaseUrl}/auth/v1/settings.`,
      };
    }

    return {
      ok: true,
      status: 'connected',
      latencyMs,
      message: `Connected to Supabase project successfully (${latencyMs} ms). Existing tables and localStorage demo mode remain untouched.`,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      status: 'network_error',
      message: `Unable to reach Supabase project: ${reason}`,
    };
  }
}

function getNotConfiguredError() {
  return new Error(
    'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.'
  );
}

/**
 * Signs in a user using Supabase email and password authentication.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ data: import('@supabase/supabase-js').AuthTokenResponsePassword['data'] | null; error: Error | null }>}
 */
export async function signInWithEmailPassword(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanEmail || !cleanPassword) {
    return {
      data: null,
      error: new Error('Email and password are required.'),
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  });

  return { data: error ? null : data, error: error || null };
}

/**
 * Signs out the currently authenticated Supabase user.
 *
 * @returns {Promise<{ error: Error | null }>}
 */
export async function signOutSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    return { error: getNotConfiguredError() };
  }

  const { error } = await supabase.auth.signOut();
  return { error: error || null };
}

/**
 * Retrieves the active Supabase Auth session, if any.
 *
 * @returns {Promise<{ data: { session: import('@supabase/supabase-js').Session | null } | null; error: Error | null }>}
 */
export async function getCurrentSession() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const { data, error } = await supabase.auth.getSession();
  return { data: error ? null : data, error: error || null };
}

/**
 * Retrieves the profile row from public.profiles exclusively for the
 * currently authenticated Supabase user. Does not accept an arbitrary user ID.
 *
 * @returns {Promise<{ data: Record<string, any> | null; error: Error | null }>}
 */
export async function getCurrentUserProfile() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    return { data: null, error: userError };
  }

  if (!user) {
    return {
      data: null,
      error: new Error('No authenticated Supabase user found.'),
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  return { data: error ? null : data, error: error || null };
}

/**
 * Normalizes database connection_type strings into VOLTERRA's ConsumerCategory union.
 *
 * @param {unknown} value
 * @returns {'Domestic' | 'Commercial' | 'Industrial'}
 */
export function normalizeConnectionType(value) {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (normalized === 'commercial') return 'Commercial';
  if (normalized === 'industrial') return 'Industrial';
  return 'Domestic';
}

/**
 * Normalizes database status strings ('active'/'inactive' or 'Active'/'Inactive')
 * into VOLTERRA's ConnectionStatus union.
 *
 * @param {unknown} value
 * @returns {'Active' | 'Inactive'}
 */
export function normalizeConsumerStatus(value) {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return normalized === 'inactive' ? 'Inactive' : 'Active';
}

function toDatabaseConnectionType(category) {
  return normalizeConnectionType(category).toLowerCase();
}

function toDatabaseStatus(status) {
  return normalizeConsumerStatus(status) === 'Inactive' ? 'inactive' : 'active';
}

function formatDatabaseError(error, fallbackMessage) {
  if (!error) return new Error(fallbackMessage);

  const code = typeof error.code === 'string' ? error.code : '';
  const rawMessage = typeof error.message === 'string' ? error.message : fallbackMessage;
  const details = typeof error.details === 'string' ? error.details : '';
  const combined = `${rawMessage} ${details}`.toLowerCase();

  if (code === '23505') {
    if (combined.includes('consumer_number')) {
      return new Error('A consumer with this consumer number already exists. Please try again.');
    }
    if (combined.includes('meter_number')) {
      return new Error('This meter serial number is already assigned to another consumer.');
    }
    if (combined.includes('user_id')) {
      return new Error('This Supabase login account is already linked to another consumer.');
    }
    if (
      combined.includes('reading_date') ||
      combined.includes('meter_readings')
    ) {
      return new Error(
        'A meter reading already exists for this consumer and billing month.'
      );
    }
    if (combined.includes('bill_number') || combined.includes('bill_no')) {
      return new Error('A bill with this bill number already exists in Supabase.');
    }
    if (combined.includes('reading_id') || combined.includes('meter_reading_id')) {
      return new Error('A bill has already been generated for this meter reading.');
    }
    if (combined.includes('bills')) {
      return new Error('A duplicate bill record already exists in Supabase.');
    }
    if (
      combined.includes('transaction_ref') ||
      combined.includes('transaction_reference') ||
      combined.includes('receipt_number')
    ) {
      return new Error('A payment with this transaction reference already exists in Supabase.');
    }
    if (combined.includes('bill_id') || combined.includes('payments')) {
      return new Error('A payment record already exists for this bill in Supabase.');
    }
    return new Error('Duplicate database record constraint violation.');
  }

  if (code === '23503' && combined.includes('user_id')) {
    return new Error('The selected user ID does not match a valid Supabase Auth user.');
  }

  if (code === '42501' || combined.includes('row-level security')) {
    return new Error(
      rawMessage
        ? `Database permission denied by Row Level Security policy (${rawMessage}).`
        : 'Database permission denied by Row Level Security policy.'
    );
  }

  return new Error(rawMessage || fallbackMessage);
}

/**
 * Maps a row from public.consumers to the React Consumer model.
 *
 * @param {Record<string, any> | null} row
 */
export function mapSupabaseConsumerRow(row) {
  if (!row || typeof row !== 'object') return null;

  const createdAt =
    typeof row.created_at === 'string' && row.created_at.length >= 10
      ? row.created_at.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  const consumerNumber =
    typeof row.consumer_number === 'string' && row.consumer_number.trim()
      ? row.consumer_number.trim()
      : String(row.id || '');

  return {
    id: consumerNumber,
    supabaseId: typeof row.id === 'string' ? row.id : undefined,
    userId: typeof row.user_id === 'string' ? row.user_id : null,
    fullName: typeof row.full_name === 'string' ? row.full_name : '',
    email: typeof row.email === 'string' ? row.email : '',
    phone: typeof row.phone === 'string' ? row.phone : '',
    address: typeof row.address === 'string' ? row.address : '',
    meterNumber: typeof row.meter_number === 'string' ? row.meter_number : '',
    category: normalizeConnectionType(row.connection_type),
    status: normalizeConsumerStatus(row.status),
    registrationDate: createdAt,
  };
}

/**
 * Fetches all consumer records from public.consumers for an authenticated admin session.
 * Protected by Supabase RLS (`public.is_admin()`).
 */
export async function fetchConsumersForAdmin() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const { data, error } = await supabase
    .from('consumers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return { data: null, error: formatDatabaseError(error, 'Failed to load consumers.') };
  }

  const mapped = (Array.isArray(data) ? data : [])
    .map(mapSupabaseConsumerRow)
    .filter(Boolean);

  return { data: mapped, error: null };
}

/**
 * Retrieves the single consumer record linked exclusively to the currently
 * authenticated Supabase user via `consumers.user_id = authUser.id`.
 * Never queries or falls back by email.
 */
export async function fetchMyLinkedConsumer() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    return { data: null, error: userError };
  }

  if (!user) {
    return {
      data: null,
      error: new Error('No authenticated Supabase user found.'),
    };
  }

  const { data, error } = await supabase
    .from('consumers')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Unable to load your linked consumer record.'),
    };
  }

  return {
    data: data ? mapSupabaseConsumerRow(data) : null,
    error: null,
  };
}

/**
 * Creates a new consumer row in public.consumers (Admin RLS required).
 *
 * @param {{
 *   consumerNumber: string;
 *   fullName: string;
 *   email: string;
 *   phone: string;
 *   address: string;
 *   category: 'Domestic' | 'Commercial' | 'Industrial';
 *   meterNumber: string;
 *   status?: 'Active' | 'Inactive';
 *   userId?: string | null;
 * }} input
 */
export async function createConsumerInSupabase(input) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const payload = {
    consumer_number:
      typeof input.consumerNumber === 'string' ? input.consumerNumber.trim() : '',
    full_name: typeof input.fullName === 'string' ? input.fullName.trim() : '',
    email: typeof input.email === 'string' && input.email.trim() ? input.email.trim() : null,
    phone: typeof input.phone === 'string' && input.phone.trim() ? input.phone.trim() : null,
    address:
      typeof input.address === 'string' && input.address.trim() ? input.address.trim() : null,
    connection_type: toDatabaseConnectionType(input.category),
    meter_number: typeof input.meterNumber === 'string' ? input.meterNumber.trim() : '',
    status: toDatabaseStatus(input.status || 'Active'),
    user_id: input.userId || null,
  };

  const { data, error } = await supabase
    .from('consumers')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to register consumer in Supabase.'),
    };
  }

  return { data: mapSupabaseConsumerRow(data), error: null };
}

/**
 * Updates an existing consumer row in public.consumers by its UUID primary key.
 *
 * @param {string} supabaseId
 * @param {{
 *   fullName?: string;
 *   email?: string;
 *   phone?: string;
 *   address?: string;
 *   category?: 'Domestic' | 'Commercial' | 'Industrial';
 *   meterNumber?: string;
 *   status?: 'Active' | 'Inactive';
 *   userId?: string | null;
 * }} updates
 */
export async function updateConsumerInSupabase(supabaseId, updates) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  if (!supabaseId) {
    return { data: null, error: new Error('Missing Supabase consumer record ID.') };
  }

  const payload = {};
  if (updates.fullName !== undefined) {
    payload.full_name = typeof updates.fullName === 'string' ? updates.fullName.trim() : '';
  }
  if (updates.email !== undefined) {
    payload.email =
      typeof updates.email === 'string' && updates.email.trim() ? updates.email.trim() : null;
  }
  if (updates.phone !== undefined) {
    payload.phone =
      typeof updates.phone === 'string' && updates.phone.trim() ? updates.phone.trim() : null;
  }
  if (updates.address !== undefined) {
    payload.address =
      typeof updates.address === 'string' && updates.address.trim()
        ? updates.address.trim()
        : null;
  }
  if (updates.category !== undefined) {
    payload.connection_type = toDatabaseConnectionType(updates.category);
  }
  if (updates.meterNumber !== undefined) {
    payload.meter_number =
      typeof updates.meterNumber === 'string' ? updates.meterNumber.trim() : '';
  }
  if (updates.status !== undefined) payload.status = toDatabaseStatus(updates.status);
  if (updates.userId !== undefined) payload.user_id = updates.userId || null;

  const { data, error } = await supabase
    .from('consumers')
    .update(payload)
    .eq('id', supabaseId)
    .select('*')
    .single();

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update consumer in Supabase.'),
    };
  }

  return { data: mapSupabaseConsumerRow(data), error: null };
}

/**
 * Toggles connection status in public.consumers by UUID primary key.
 *
 * @param {string} supabaseId
 * @param {'Active' | 'Inactive'} nextStatus
 */
export async function toggleConsumerStatusInSupabase(supabaseId, nextStatus) {
  return updateConsumerInSupabase(supabaseId, { status: nextStatus });
}

/**
 * Fetches consumer-role user profiles from public.profiles for admin account linking.
 * Respects existing RLS policies on public.profiles without bypassing security.
 */
export async function fetchConsumerProfilesForLinking() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], blockedByRls: false, totalVisible: 0, error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return {
      data: [],
      blockedByRls: false,
      totalVisible: 0,
      error: sessionError,
    };
  }

  if (!session?.user) {
    return {
      data: [],
      blockedByRls: false,
      totalVisible: 0,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  const { data, error } = await supabase.from('profiles').select('*');

  if (error) {
    const code = typeof error.code === 'string' ? error.code : '';
    const rawMessage = typeof error.message === 'string' ? error.message.toLowerCase() : '';
    const isRlsError =
      code === '42501' ||
      rawMessage.includes('row-level security') ||
      rawMessage.includes('permission denied');

    const formatted = formatDatabaseError(
      error,
      'Unable to load consumer profiles from public.profiles.'
    );
    return {
      data: [],
      blockedByRls: isRlsError,
      totalVisible: 0,
      error: formatted,
    };
  }

  const rows = Array.isArray(data) ? data : [];
  const consumerProfiles = rows
    .filter(
      (row) =>
        row &&
        typeof row.role === 'string' &&
        row.role.trim().toLowerCase() === 'consumer' &&
        typeof row.id === 'string'
    )
    .map((row) => {
      const email = typeof row.email === 'string' ? row.email.trim() : '';
      const rawName =
        typeof row.full_name === 'string' && row.full_name.trim()
          ? row.full_name.trim()
          : typeof row.name === 'string' && row.name.trim()
            ? row.name.trim()
            : '';

      return {
        id: row.id,
        email,
        fullName: rawName || email || `User ${row.id.slice(0, 8)}`,
        role: 'consumer',
      };
    })
    .sort((a, b) => (a.email || a.fullName).localeCompare(b.email || b.fullName));

  return {
    data: consumerProfiles,
    blockedByRls: false,
    totalVisible: rows.length,
    error: null,
  };
}

function isRelationshipLookupError(error) {
  if (!error) return false;
  const code = typeof error.code === 'string' ? error.code : '';
  const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return (
    code === 'PGRST200' ||
    message.includes('relationship between') ||
    message.includes('could not find a relationship')
  );
}

function resolveReadingDateForBillingMonth(billingMonth, readingDate) {
  const cleanMonth = typeof billingMonth === 'string' ? billingMonth.trim() : '';
  const cleanDate = typeof readingDate === 'string' ? readingDate.trim() : '';

  if (!/^\d{4}-\d{2}$/.test(cleanMonth)) {
    return cleanDate;
  }

  if (cleanDate.startsWith(`${cleanMonth}-`) && /^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return cleanDate;
  }

  const [yearStr, monthStr] = cleanMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const maxDayInMonth = new Date(year, month, 0).getDate();
  const desiredDay = /^\d{4}-\d{2}-\d{2}$/.test(cleanDate)
    ? Number(cleanDate.slice(8, 10))
    : 1;
  const clampedDay = Math.min(Math.max(1, Number.isNaN(desiredDay) ? 1 : desiredDay), maxDayInMonth);

  return `${cleanMonth}-${String(clampedDay).padStart(2, '0')}`;
}

function getBillingMonthDateRange(billingMonth) {
  if (!/^\d{4}-\d{2}$/.test(billingMonth)) return null;
  const [yearStr, monthStr] = billingMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    return null;
  }

  const monthStart = `${yearStr}-${monthStr}-01`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextMonthStart = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;

  return { monthStart, nextMonthStart };
}

/**
 * Maps a row from public.meter_readings (with optional embedded consumers row)
 * to the React MeterReading model. Derives billingMonth from reading_date.
 *
 * @param {Record<string, any> | null} row
 * @param {Map<string, any>} [consumerBySupabaseId]
 */
export function mapSupabaseMeterReadingRow(row, consumerBySupabaseId) {
  if (!row || typeof row !== 'object') return null;

  const rawEmbeddedConsumer = Array.isArray(row.consumers)
    ? row.consumers[0] || null
    : row.consumers && typeof row.consumers === 'object'
      ? row.consumers
      : null;

  const embeddedConsumer = rawEmbeddedConsumer
    ? mapSupabaseConsumerRow(rawEmbeddedConsumer)
    : null;

  const consumerSupabaseId =
    typeof row.consumer_id === 'string' && row.consumer_id.trim()
      ? row.consumer_id.trim()
      : embeddedConsumer?.supabaseId;

  const matchedConsumer =
    embeddedConsumer ||
    (consumerSupabaseId && consumerBySupabaseId
      ? consumerBySupabaseId.get(consumerSupabaseId)
      : undefined);

  const resolvedConsumerId =
    matchedConsumer?.id ||
    consumerSupabaseId ||
    '';

  const previousReading = Number(row.previous_reading ?? 0);
  const currentReading = Number(row.current_reading ?? 0);
  const rawUnits = row.units_consumed;
  const unitsConsumed =
    rawUnits !== null && rawUnits !== undefined && !Number.isNaN(Number(rawUnits))
      ? Number(rawUnits)
      : Math.max(0, currentReading - previousReading);

  const readingDate =
    typeof row.reading_date === 'string' && row.reading_date.length >= 10
      ? row.reading_date.slice(0, 10)
      : typeof row.created_at === 'string' && row.created_at.length >= 10
        ? row.created_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

  const billingMonth = readingDate.slice(0, 7);
  const readingId = String(row.id || '');

  return {
    id: readingId,
    supabaseId: typeof row.id === 'string' ? row.id : undefined,
    consumerSupabaseId,
    consumerId: resolvedConsumerId,
    billingMonth,
    previousReading: Number.isNaN(previousReading) ? 0 : previousReading,
    currentReading: Number.isNaN(currentReading) ? 0 : currentReading,
    unitsConsumed: Number.isNaN(unitsConsumed) ? 0 : unitsConsumed,
    readingDate,
    recordedBy:
      typeof row.recorded_by === 'string' && row.recorded_by.trim()
        ? row.recorded_by.trim()
        : 'Admin Portal',
    _embeddedConsumer: embeddedConsumer,
  };
}

/**
 * Fetches all saved meter readings from public.meter_readings (with associated consumer details)
 * for an authenticated Supabase Admin session.
 *
 * @param {Array<{ id: string; supabaseId?: string }>} [knownConsumers]
 */
export async function fetchMeterReadingsForAdmin(knownConsumers = []) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, embeddedConsumers: [], error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, embeddedConsumers: [], error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      embeddedConsumers: [],
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  let { data, error } = await supabase.from('meter_readings').select('*, consumers(*)');

  if (error && isRelationshipLookupError(error)) {
    const fallback = await supabase.from('meter_readings').select('*');
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return {
      data: null,
      embeddedConsumers: [],
      error: formatDatabaseError(error, 'Failed to load meter readings from Supabase.'),
    };
  }

  const consumerBySupabaseId = new Map();
  if (Array.isArray(knownConsumers)) {
    for (const consumer of knownConsumers) {
      if (consumer?.supabaseId) {
        consumerBySupabaseId.set(consumer.supabaseId, consumer);
      }
    }
  }

  const embeddedConsumersMap = new Map();
  const seenReadingKeys = new Set();
  const mappedReadings = [];

  for (const row of Array.isArray(data) ? data : []) {
    const mapped = mapSupabaseMeterReadingRow(row, consumerBySupabaseId);
    if (!mapped) continue;

    if (mapped._embeddedConsumer) {
      const embeddedKey = mapped._embeddedConsumer.supabaseId || mapped._embeddedConsumer.id;
      if (embeddedKey && !embeddedConsumersMap.has(embeddedKey)) {
        embeddedConsumersMap.set(embeddedKey, mapped._embeddedConsumer);
      }
    }

    const { _embeddedConsumer: _unused, ...cleanReading } = mapped;
    const dedupeKey = cleanReading.supabaseId || cleanReading.id;
    if (dedupeKey && seenReadingKeys.has(dedupeKey)) continue;
    if (dedupeKey) seenReadingKeys.add(dedupeKey);

    mappedReadings.push(cleanReading);
  }

  mappedReadings.sort(
    (a, b) =>
      b.billingMonth.localeCompare(a.billingMonth) ||
      b.readingDate.localeCompare(a.readingDate)
  );

  return {
    data: mappedReadings,
    embeddedConsumers: Array.from(embeddedConsumersMap.values()),
    error: null,
  };
}

/**
 * Inserts a new meter reading into public.meter_readings (Admin RLS required)
 * after verifying no duplicate reading exists for the same consumer and billing month.
 *
 * @param {{
 *   consumerSupabaseId: string;
 *   consumerNumber?: string;
 *   billingMonth: string;
 *   previousReading: number;
 *   currentReading: number;
 *   readingDate: string;
 *   recordedBy?: string;
 * }} input
 */
export async function createMeterReadingInSupabase(input) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  const consumerSupabaseId =
    typeof input.consumerSupabaseId === 'string' ? input.consumerSupabaseId.trim() : '';
  const billingMonth =
    typeof input.billingMonth === 'string' ? input.billingMonth.trim() : '';
  const readingDate =
    typeof input.readingDate === 'string' ? input.readingDate.trim() : '';
  const previousReading = Number(input.previousReading);
  const currentReading = Number(input.currentReading);

  if (!consumerSupabaseId) {
    return {
      data: null,
      error: new Error('Selected consumer is missing a Supabase record ID.'),
    };
  }

  if (!billingMonth || !readingDate) {
    return {
      data: null,
      error: new Error('Billing month and reading date are required.'),
    };
  }

  if (
    Number.isNaN(previousReading) ||
    Number.isNaN(currentReading) ||
    currentReading < previousReading
  ) {
    return {
      data: null,
      error: new Error('Current reading cannot be lower than previous reading.'),
    };
  }

  const effectiveReadingDate = resolveReadingDateForBillingMonth(
    billingMonth,
    readingDate
  );
  const targetBillingMonth = effectiveReadingDate.slice(0, 7);
  const monthRange = getBillingMonthDateRange(targetBillingMonth);

  // Prevent duplicate readings in Supabase for the same consumer & month using reading_date
  if (monthRange) {
    const { data: existingRows, error: existingError } = await supabase
      .from('meter_readings')
      .select('id, reading_date')
      .eq('consumer_id', consumerSupabaseId)
      .gte('reading_date', monthRange.monthStart)
      .lt('reading_date', monthRange.nextMonthStart)
      .limit(1);

    if (existingError) {
      return {
        data: null,
        error: formatDatabaseError(
          existingError,
          'Unable to verify existing meter readings before saving.'
        ),
      };
    }

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      return {
        data: null,
        error: new Error(
          `A meter reading already exists for ${targetBillingMonth}. Duplicate billing-period readings are prevented.`
        ),
      };
    }
  }

  const insertWithSelect = async (payload) => {
    let result = await supabase
      .from('meter_readings')
      .insert(payload)
      .select('*, consumers(*)')
      .single();

    if (result.error && isRelationshipLookupError(result.error)) {
      result = await supabase
        .from('meter_readings')
        .insert(payload)
        .select('*')
        .single();
    }

    return result;
  };

  let payload = {
    consumer_id: consumerSupabaseId,
    previous_reading: previousReading,
    current_reading: currentReading,
    units_consumed: currentReading - previousReading,
    reading_date: effectiveReadingDate,
  };

  let { data, error } = await insertWithSelect(payload);

  // Handle generated or omitted units_consumed column if applicable in Postgres
  if (
    error &&
    (error.code === '428C9' || error.code === '42703' || error.code === 'PGRST204') &&
    String(error.message || '').toLowerCase().includes('units_consumed')
  ) {
    const { units_consumed: _omitted, ...withoutUnits } = payload;
    payload = withoutUnits;
    const retry = await insertWithSelect(payload);
    data = retry.data;
    error = retry.error;
  }

  // Handle NOT NULL recorded_by column (23502) if required by schema
  if (
    error &&
    error.code === '23502' &&
    String(error.message || '').toLowerCase().includes('recorded_by')
  ) {
    const textRecordedBy =
      typeof input.recordedBy === 'string' && input.recordedBy.trim()
        ? input.recordedBy.trim()
        : session.user.email || 'Admin Portal';
    let retry = await insertWithSelect({ ...payload, recorded_by: textRecordedBy });
    if (retry.error && retry.error.code === '22P02') {
      retry = await insertWithSelect({ ...payload, recorded_by: session.user.id });
    }
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to save meter reading in Supabase.'),
    };
  }

  const fallbackMap = input.consumerNumber
    ? new Map([[consumerSupabaseId, { id: input.consumerNumber, supabaseId: consumerSupabaseId }]])
    : undefined;

  const mapped = mapSupabaseMeterReadingRow(data, fallbackMap);
  if (!mapped) {
    return {
      data: null,
      error: new Error('Saved reading returned an unexpected response.'),
    };
  }

  const { _embeddedConsumer: _unused, ...cleanReading } = mapped;
  return { data: cleanReading, error: null };
}

const MONTH_NAME_MAP = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

function toFiniteNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function addIsoDays(isoDate, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Normalizes database bill status strings ('unpaid'/'pending'/'due'/'paid'/'overdue')
 * into VOLTERRA's BillStatus union ('Pending' | 'Paid' | 'Overdue').
 *
 * @param {unknown} value
 * @returns {'Paid' | 'Pending' | 'Overdue'}
 */
export function normalizeBillStatus(value) {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (normalized === 'paid' || normalized === 'settled') return 'Paid';
  if (normalized === 'overdue') return 'Overdue';
  return 'Pending';
}

function normalizeBillMonth(rawMonth, billNumber, billDate) {
  const raw = typeof rawMonth === 'string' ? rawMonth.trim() : '';
  if (/^\d{4}-\d{2}/.test(raw)) {
    return raw.slice(0, 7);
  }

  const textMatch = /^([a-zA-Z]+)\s+(\d{4})$/.exec(raw);
  if (textMatch) {
    const mm = MONTH_NAME_MAP[textMatch[1].toLowerCase()];
    if (mm) return `${textMatch[2]}-${mm}`;
  }

  const billNumMatch = /VLT-(\d{4})(\d{2})-/i.exec(String(billNumber || ''));
  if (billNumMatch) {
    return `${billNumMatch[1]}-${billNumMatch[2]}`;
  }

  return typeof billDate === 'string' && billDate.length >= 7
    ? billDate.slice(0, 7)
    : new Date().toISOString().slice(0, 7);
}

function parseSlabBreakdown(raw) {
  let parsed = raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      label: typeof item.label === 'string' ? item.label : 'Tariff Slab',
      units: toFiniteNumber(item.units, 0),
      rate: toFiniteNumber(item.rate ?? item.ratePerUnit, 0),
      amount: toFiniteNumber(item.amount, 0),
    }));
}

const OMIT_STATUS_FOR_DB_DEFAULT = Symbol('OMIT_STATUS_FOR_DB_DEFAULT');

function getDatabaseBillStatusCandidates(status) {
  const normalized = normalizeBillStatus(status);
  if (normalized === 'Paid') {
    return ['paid', 'Paid', 'PAID', 'settled'];
  }
  if (normalized === 'Overdue') {
    return ['overdue', 'Overdue', 'OVERDUE', 'unpaid', 'Unpaid', 'due'];
  }
  return [
    'unpaid',
    'due',
    'open',
    'generated',
    'issued',
    'Unpaid',
    'PENDING',
    'Pending',
    'pending',
    OMIT_STATUS_FOR_DB_DEFAULT,
  ];
}

function toDatabaseBillStatus(status) {
  const firstCandidate = getDatabaseBillStatusCandidates(status)[0];
  return typeof firstCandidate === 'string' ? firstCandidate : 'unpaid';
}

function isMissingColumnError(error) {
  if (!error) return false;
  const code = typeof error.code === 'string' ? error.code : '';
  const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return (
    code === 'PGRST204' ||
    code === '42703' ||
    message.includes('schema cache') ||
    (message.includes('column') && message.includes('does not exist'))
  );
}

function extractColumnNameFromPgError(error) {
  const raw = `${error?.message || ''} ${error?.details || ''}`;
  const patterns = [
    /could not find the ['"]?([a-zA-Z0-9_]+)['"]? column/i,
    /column\s+["']?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)["']?\s+does not exist/i,
    /column\s+["']?([a-zA-Z0-9_]+)["']?\s+of relation/i,
    /null value in column\s+["']?([a-zA-Z0-9_]+)["']?/i,
    /non-default value into column\s+["']?([a-zA-Z0-9_]+)["']?/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(raw);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Maps a row from public.bills to the React Bill model without assuming
 * rigid optional column names, optionally enriching from an embedded or
 * looked-up meter_readings record via reading_id.
 *
 * @param {Record<string, any> | null} row
 * @param {{ id?: string; supabaseId?: string; category?: string } | Map<string, any> | null} [consumerLookup]
 * @param {Record<string, any> | Map<string, any> | null} [readingLookup]
 */
export function mapSupabaseBillRow(row, consumerLookup = null, readingLookup = null) {
  if (!row || typeof row !== 'object') return null;

  const rawEmbeddedConsumer = Array.isArray(row.consumers)
    ? row.consumers[0] || null
    : row.consumers && typeof row.consumers === 'object'
      ? row.consumers
      : null;

  const embeddedConsumer = rawEmbeddedConsumer
    ? mapSupabaseConsumerRow(rawEmbeddedConsumer)
    : null;

  const rawEmbeddedReading = Array.isArray(row.meter_readings)
    ? row.meter_readings[0] || null
    : row.meter_readings && typeof row.meter_readings === 'object'
      ? row.meter_readings
      : null;

  const consumerSupabaseId =
    typeof row.consumer_id === 'string' && row.consumer_id.trim()
      ? row.consumer_id.trim()
      : embeddedConsumer?.supabaseId;

  const lookupConsumer =
    consumerLookup instanceof Map
      ? (consumerSupabaseId ? consumerLookup.get(consumerSupabaseId) : undefined)
      : consumerLookup;

  const linkedConsumer = embeddedConsumer || lookupConsumer || null;

  const resolvedConsumerId =
    linkedConsumer?.id ||
    (typeof row.consumer_number === 'string' && row.consumer_number.trim()
      ? row.consumer_number.trim()
      : '') ||
    consumerSupabaseId ||
    '';

  const billNumber =
    typeof row.bill_number === 'string' && row.bill_number.trim()
      ? row.bill_number.trim()
      : typeof row.bill_no === 'string' && row.bill_no.trim()
        ? row.bill_no.trim()
        : typeof row.invoice_number === 'string' && row.invoice_number.trim()
          ? row.invoice_number.trim()
          : String(row.id || '');

  const rawBillDate =
    row.bill_date ?? row.generated_at ?? row.issued_at ?? row.created_at;
  const billDate =
    typeof rawBillDate === 'string' && rawBillDate.length >= 10
      ? rawBillDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  const dueDate =
    typeof row.due_date === 'string' && row.due_date.length >= 10
      ? row.due_date.slice(0, 10)
      : addIsoDays(billDate, 15);

  const billingMonth = normalizeBillMonth(
    row.billing_month ?? row.bill_month ?? row.period_start,
    billNumber,
    billDate
  );

  const readingId =
    typeof row.reading_id === 'string' && row.reading_id.trim()
      ? row.reading_id.trim()
      : typeof row.meter_reading_id === 'string' && row.meter_reading_id.trim()
        ? row.meter_reading_id.trim()
        : typeof rawEmbeddedReading?.id === 'string' && rawEmbeddedReading.id.trim()
          ? rawEmbeddedReading.id.trim()
          : '';

  const lookupReading =
    readingLookup instanceof Map
      ? (readingId ? readingLookup.get(readingId) : undefined)
      : readingLookup;

  const linkedReading = rawEmbeddedReading || lookupReading || null;

  const directPrev = row.previous_reading ?? row.prev_reading;
  const directCurr = row.current_reading ?? row.curr_reading;
  const hasDirectReadings =
    (directPrev !== undefined && directPrev !== null && toFiniteNumber(directPrev, 0) !== 0) ||
    (directCurr !== undefined && directCurr !== null && toFiniteNumber(directCurr, 0) !== 0);

  const previousReading = hasDirectReadings
    ? toFiniteNumber(directPrev, 0)
    : toFiniteNumber(
        linkedReading?.previous_reading ?? linkedReading?.previousReading ?? directPrev,
        0
      );
  const currentReading = hasDirectReadings
    ? toFiniteNumber(directCurr, 0)
    : toFiniteNumber(
        linkedReading?.current_reading ?? linkedReading?.currentReading ?? directCurr,
        0
      );
  const unitsConsumed = toFiniteNumber(
    row.units_consumed ??
      row.units ??
      linkedReading?.units_consumed ??
      linkedReading?.unitsConsumed,
    Math.max(0, currentReading - previousReading)
  );

  const energyCharge = toFiniteNumber(row.energy_charge ?? row.energy_amount, 0);
  const fixedCharge = toFiniteNumber(row.fixed_charge ?? row.fixed_amount, 0);
  const taxRate = toFiniteNumber(row.tax_rate, 0.05);
  const taxAmount = toFiniteNumber(row.tax_amount ?? row.tax, 0);
  const lateFee = toFiniteNumber(row.late_fee ?? row.penalty, 0);
  const computedSum = energyCharge + fixedCharge + taxAmount + lateFee;
  const totalAmount = toFiniteNumber(
    row.total_amount ?? row.amount ?? row.total,
    computedSum
  );

  const category = normalizeConnectionType(
    row.category ?? row.connection_type ?? linkedConsumer?.category
  );

  return {
    id: String(row.id || billNumber),
    supabaseId: typeof row.id === 'string' ? row.id : undefined,
    consumerSupabaseId,
    billNumber,
    consumerId: resolvedConsumerId,
    readingId,
    billingMonth,
    previousReading,
    currentReading,
    unitsConsumed,
    category,
    slabBreakdown: parseSlabBreakdown(row.slab_breakdown),
    energyCharge,
    fixedCharge,
    taxRate,
    taxAmount,
    lateFee,
    totalAmount,
    billDate,
    dueDate,
    status: normalizeBillStatus(row.status),
    paidAt:
      typeof row.paid_at === 'string' && row.paid_at.trim()
        ? row.paid_at.trim()
        : undefined,
  };
}

/**
 * Fetches all saved bills from public.bills (with associated consumer details)
 * for an authenticated Supabase Admin session.
 *
 * @param {Array<{ id: string; supabaseId?: string; category?: string }>} [knownConsumers]
 */
export async function fetchBillsForAdmin(knownConsumers = []) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, embeddedConsumers: [], error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, embeddedConsumers: [], error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      embeddedConsumers: [],
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  let { data, error } = await supabase
    .from('bills')
    .select('*, consumers(*), meter_readings(*)');

  if (error && isRelationshipLookupError(error)) {
    const fallbackWithConsumers = await supabase.from('bills').select('*, consumers(*)');
    data = fallbackWithConsumers.data;
    error = fallbackWithConsumers.error;
  }

  if (error && isRelationshipLookupError(error)) {
    const fallback = await supabase.from('bills').select('*');
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return {
      data: null,
      embeddedConsumers: [],
      error: formatDatabaseError(error, 'Failed to load electricity bills from Supabase.'),
    };
  }

  const consumerBySupabaseId = new Map();
  for (const consumer of Array.isArray(knownConsumers) ? knownConsumers : []) {
    if (consumer?.supabaseId) {
      consumerBySupabaseId.set(consumer.supabaseId, consumer);
    }
  }

  const embeddedConsumersByKey = new Map();
  const mappedBills = [];
  const seenKeys = new Set();

  for (const row of Array.isArray(data) ? data : []) {
    const rawEmbeddedConsumer = Array.isArray(row?.consumers)
      ? row.consumers[0] || null
      : row?.consumers && typeof row.consumers === 'object'
        ? row.consumers
        : null;
    const embeddedConsumer = rawEmbeddedConsumer
      ? mapSupabaseConsumerRow(rawEmbeddedConsumer)
      : null;

    if (embeddedConsumer) {
      const embeddedKey = embeddedConsumer.supabaseId || embeddedConsumer.id;
      if (embeddedKey && !embeddedConsumersByKey.has(embeddedKey)) {
        embeddedConsumersByKey.set(embeddedKey, embeddedConsumer);
      }
      if (embeddedConsumer.supabaseId && !consumerBySupabaseId.has(embeddedConsumer.supabaseId)) {
        consumerBySupabaseId.set(embeddedConsumer.supabaseId, embeddedConsumer);
      }
    }

    const mapped = mapSupabaseBillRow(row, embeddedConsumer || consumerBySupabaseId);
    if (!mapped) continue;

    const dedupeKey = mapped.supabaseId || mapped.id || mapped.billNumber;
    if (dedupeKey && seenKeys.has(dedupeKey)) continue;
    if (dedupeKey) seenKeys.add(dedupeKey);

    mappedBills.push(mapped);
  }

  mappedBills.sort(
    (a, b) =>
      b.billDate.localeCompare(a.billDate) ||
      b.billingMonth.localeCompare(a.billingMonth) ||
      b.billNumber.localeCompare(a.billNumber)
  );

  return {
    data: mappedBills,
    embeddedConsumers: Array.from(embeddedConsumersByKey.values()),
    error: null,
  };
}

async function findExistingBillInSupabase({
  readingSupabaseId,
  billNumber,
  consumerSupabaseId,
  billingMonth,
}) {
  if (!supabase) return { existing: null, matchedBy: null, error: getNotConfiguredError() };

  // 1. Check by reading_id (or meter_reading_id fallback)
  for (const readingCol of ['reading_id', 'meter_reading_id']) {
    const { data, error } = await supabase
      .from('bills')
      .select('*')
      .eq(readingCol, readingSupabaseId)
      .limit(1);

    if (!error) {
      if (Array.isArray(data) && data.length > 0) {
        return { existing: data[0], matchedBy: readingCol, error: null };
      }
      break;
    }

    if (!isMissingColumnError(error)) {
      return {
        existing: null,
        matchedBy: null,
        error: formatDatabaseError(error, 'Unable to verify existing bills by reading ID.'),
      };
    }
  }

  // 2. Check by bill_number (or bill_no fallback)
  if (billNumber) {
    for (const billNoCol of ['bill_number', 'bill_no']) {
      const { data, error } = await supabase
        .from('bills')
        .select('*')
        .eq(billNoCol, billNumber)
        .limit(1);

      if (!error) {
        if (Array.isArray(data) && data.length > 0) {
          return { existing: data[0], matchedBy: billNoCol, error: null };
        }
        break;
      }

      if (!isMissingColumnError(error)) {
        return {
          existing: null,
          matchedBy: null,
          error: formatDatabaseError(error, 'Unable to verify existing bills by bill number.'),
        };
      }
    }
  }

  // 3. Fallback check by consumer_id + derived billingMonth
  if (consumerSupabaseId && billingMonth) {
    const { data, error } = await supabase
      .from('bills')
      .select('*')
      .eq('consumer_id', consumerSupabaseId);

    if (error) {
      return {
        existing: null,
        matchedBy: null,
        error: formatDatabaseError(error, 'Unable to verify existing bills for consumer.'),
      };
    }

    const match = (Array.isArray(data) ? data : []).find((row) => {
      const mapped = mapSupabaseBillRow(row);
      return mapped?.billingMonth === billingMonth;
    });

    if (match) {
      return { existing: match, matchedBy: 'consumer_billing_month', error: null };
    }
  }

  return { existing: null, matchedBy: null, error: null };
}

const BILL_COLUMN_ALIASES = {
  reading_id: 'meter_reading_id',
  bill_number: 'bill_no',
  billing_month: 'bill_month',
  previous_reading: 'prev_reading',
  current_reading: 'curr_reading',
  units_consumed: 'units',
  category: 'connection_type',
  energy_charge: 'energy_amount',
  fixed_charge: 'fixed_amount',
  tax_amount: 'tax',
  late_fee: 'penalty',
  total_amount: 'amount',
  bill_date: 'issued_at',
};

/**
 * Inserts a generated electricity bill into public.bills with pre-insert duplicate protection
 * on reading_id (or fallback keys) and schema-adaptive column mapping.
 *
 * @param {{
 *   consumerSupabaseId: string;
 *   readingSupabaseId: string;
 *   consumerNumber?: string;
 *   billNumber: string;
 *   billingMonth: string;
 *   previousReading: number;
 *   currentReading: number;
 *   unitsConsumed: number;
 *   category: 'Domestic' | 'Commercial' | 'Industrial';
 *   slabBreakdown: Array<{ label: string; units: number; rate: number; amount: number }>;
 *   energyCharge: number;
 *   fixedCharge: number;
 *   taxRate: number;
 *   taxAmount: number;
 *   lateFee: number;
 *   totalAmount: number;
 *   billDate: string;
 *   dueDate: string;
 *   status: 'Pending' | 'Paid' | 'Overdue';
 * }} input
 */
export async function createBillInSupabase(input) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, alreadyExists: false, error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, alreadyExists: false, error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      alreadyExists: false,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  const consumerSupabaseId =
    typeof input.consumerSupabaseId === 'string' ? input.consumerSupabaseId.trim() : '';
  const readingSupabaseId =
    typeof input.readingSupabaseId === 'string' ? input.readingSupabaseId.trim() : '';

  if (!consumerSupabaseId) {
    return {
      data: null,
      alreadyExists: false,
      error: new Error('Selected consumer is missing a Supabase UUID (consumers.id).'),
    };
  }

  if (!readingSupabaseId) {
    return {
      data: null,
      alreadyExists: false,
      error: new Error('Selected meter reading is missing a Supabase UUID (meter_readings.id).'),
    };
  }

  const fallbackConsumer = input.consumerNumber
    ? {
        id: input.consumerNumber,
        supabaseId: consumerSupabaseId,
        category: input.category,
      }
    : { supabaseId: consumerSupabaseId, category: input.category };

  const duplicateCheck = await findExistingBillInSupabase({
    readingSupabaseId,
    billNumber: input.billNumber,
    consumerSupabaseId,
    billingMonth: input.billingMonth,
  });

  if (duplicateCheck.error) {
    return { data: null, alreadyExists: false, error: duplicateCheck.error };
  }

  if (duplicateCheck.existing) {
    const mappedExisting = mapSupabaseBillRow(duplicateCheck.existing, fallbackConsumer);
    return {
      data: mappedExisting,
      alreadyExists: true,
      error: null,
    };
  }

  const insertWithSelect = async (insertPayload) => {
    let result = await supabase
      .from('bills')
      .insert(insertPayload)
      .select('*, consumers(*)')
      .single();

    if (result.error && isRelationshipLookupError(result.error)) {
      result = await supabase
        .from('bills')
        .insert(insertPayload)
        .select('*')
        .single();
    }

    return result;
  };

  let payload = {
    consumer_id: consumerSupabaseId,
    reading_id: readingSupabaseId,
    bill_number: input.billNumber,
    billing_month: input.billingMonth,
    previous_reading: input.previousReading,
    current_reading: input.currentReading,
    units_consumed: input.unitsConsumed,
    category: toDatabaseConnectionType(input.category),
    slab_breakdown: input.slabBreakdown,
    energy_charge: input.energyCharge,
    fixed_charge: input.fixedCharge,
    tax_rate: input.taxRate,
    tax_amount: input.taxAmount,
    late_fee: input.lateFee,
    total_amount: input.totalAmount,
    bill_date: input.billDate,
    due_date: input.dueDate,
    status: toDatabaseBillStatus(input.status),
  };

  const notNullValueMap = {
    consumer_id: consumerSupabaseId,
    reading_id: readingSupabaseId,
    meter_reading_id: readingSupabaseId,
    bill_number: input.billNumber,
    bill_no: input.billNumber,
    billing_month: input.billingMonth,
    bill_month: input.billingMonth,
    previous_reading: input.previousReading,
    prev_reading: input.previousReading,
    current_reading: input.currentReading,
    curr_reading: input.currentReading,
    units_consumed: input.unitsConsumed,
    units: input.unitsConsumed,
    category: toDatabaseConnectionType(input.category),
    connection_type: toDatabaseConnectionType(input.category),
    slab_breakdown: input.slabBreakdown,
    energy_charge: input.energyCharge,
    energy_amount: input.energyCharge,
    fixed_charge: input.fixedCharge,
    fixed_amount: input.fixedCharge,
    tax_rate: input.taxRate,
    tax_amount: input.taxAmount,
    tax: input.taxAmount,
    late_fee: input.lateFee,
    penalty: input.lateFee,
    total_amount: input.totalAmount,
    amount: input.totalAmount,
    total: input.totalAmount,
    bill_date: input.billDate,
    issued_at: input.billDate,
    generated_at: input.billDate,
    due_date: input.dueDate,
    status: toDatabaseBillStatus(input.status),
    generated_by: session.user.id,
    created_by: session.user.id,
  };

  const statusCandidates = getDatabaseBillStatusCandidates(input.status);
  let statusCandidateIndex = 0;

  const triedAliases = new Set();
  let triedCategoryCaseFlip = false;
  let data = null;
  let error = null;

  for (let attempt = 0; attempt < 32; attempt += 1) {
    const res = await insertWithSelect(payload);
    data = res.data;
    error = res.error;

    if (!error) break;

    const code = typeof error.code === 'string' ? error.code : '';
    const combined = `${error.message || ''} ${error.details || ''}`.toLowerCase();

    if (code === '42501' || combined.includes('row-level security')) {
      break;
    }

    // Handle race-condition unique violation by returning the existing row
    if (code === '23505') {
      const refetch = await findExistingBillInSupabase({
        readingSupabaseId,
        billNumber: input.billNumber,
        consumerSupabaseId,
        billingMonth: input.billingMonth,
      });
      if (refetch.existing) {
        return {
          data: mapSupabaseBillRow(refetch.existing, fallbackConsumer),
          alreadyExists: true,
          error: null,
        };
      }
      break;
    }

    if (isMissingColumnError(error) || code === '428C9') {
      const col = extractColumnNameFromPgError(error);
      if (col && Object.prototype.hasOwnProperty.call(payload, col)) {
        if (col === 'consumer_id') {
          break;
        }
        const value = payload[col];
        const nextPayload = { ...payload };
        delete nextPayload[col];

        const alias = code !== '428C9' ? BILL_COLUMN_ALIASES[col] : undefined;
        if (alias && !triedAliases.has(alias) && !Object.prototype.hasOwnProperty.call(nextPayload, alias)) {
          triedAliases.add(alias);
          nextPayload[alias] = value;
        }
        payload = nextPayload;
        continue;
      }
    }

    if (code === '23502') {
      const col = extractColumnNameFromPgError(error);
      if (col && Object.prototype.hasOwnProperty.call(notNullValueMap, col)) {
        if (!Object.prototype.hasOwnProperty.call(payload, col)) {
          payload = { ...payload, [col]: notNullValueMap[col] };
          continue;
        }
      }
    }

    if (
      (code === '22007' || code === '22P02') &&
      typeof payload.billing_month === 'string' &&
      /^\d{4}-\d{2}$/.test(payload.billing_month)
    ) {
      payload = { ...payload, billing_month: `${payload.billing_month}-01` };
      continue;
    }

    if (
      (code === '22007' || code === '22P02') &&
      typeof payload.bill_month === 'string' &&
      /^\d{4}-\d{2}$/.test(payload.bill_month)
    ) {
      payload = { ...payload, bill_month: `${payload.bill_month}-01` };
      continue;
    }

    if (
      (code === '23514' || code === '22P02') &&
      (combined.includes('bills_status_check') || combined.includes('status')) &&
      statusCandidateIndex + 1 < statusCandidates.length
    ) {
      statusCandidateIndex += 1;
      const nextStatusCandidate = statusCandidates[statusCandidateIndex];
      const nextPayload = { ...payload };
      if (nextStatusCandidate === OMIT_STATUS_FOR_DB_DEFAULT) {
        delete nextPayload.status;
      } else {
        nextPayload.status = nextStatusCandidate;
      }
      payload = nextPayload;
      continue;
    }

    if (
      code === '23514' &&
      (combined.includes('category') || combined.includes('connection_type')) &&
      !triedCategoryCaseFlip
    ) {
      triedCategoryCaseFlip = true;
      const nextPayload = { ...payload };
      if (Object.prototype.hasOwnProperty.call(nextPayload, 'category')) {
        nextPayload.category = normalizeConnectionType(input.category);
      }
      if (Object.prototype.hasOwnProperty.call(nextPayload, 'connection_type')) {
        nextPayload.connection_type = normalizeConnectionType(input.category);
      }
      payload = nextPayload;
      continue;
    }

    break;
  }

  if (error) {
    return {
      data: null,
      alreadyExists: false,
      error: formatDatabaseError(error, 'Failed to save electricity bill in Supabase.'),
    };
  }

  const mapped = mapSupabaseBillRow(data, fallbackConsumer);
  if (!mapped) {
    return {
      data: null,
      alreadyExists: false,
      error: new Error('Saved bill returned an unexpected response from Supabase.'),
    };
  }

  return { data: mapped, alreadyExists: false, error: null };
}

/**
 * Fetches all bills belonging to an authenticated consumer using their linked
 * consumers.id UUID (`bills.consumer_id = consumerSupabaseId`), enriching each
 * bill with its associated meter_readings record via `reading_id`.
 * Respects existing Supabase RLS policies on public.bills and public.meter_readings.
 *
 * @param {string} consumerSupabaseId
 * @param {{ id?: string; supabaseId?: string; category?: string } | null} [linkedConsumer]
 */
export async function fetchBillsForConsumer(consumerSupabaseId, linkedConsumer = null) {
  const cleanConsumerSupabaseId =
    typeof consumerSupabaseId === 'string' ? consumerSupabaseId.trim() : '';

  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  if (!cleanConsumerSupabaseId) {
    return {
      data: null,
      error: new Error('Missing linked consumer Supabase ID for bill lookup.'),
    };
  }

  let { data, error } = await supabase
    .from('bills')
    .select('*, meter_readings(*)')
    .eq('consumer_id', cleanConsumerSupabaseId);

  if (error && isRelationshipLookupError(error)) {
    const fallback = await supabase
      .from('bills')
      .select('*')
      .eq('consumer_id', cleanConsumerSupabaseId);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load your electricity bills from Supabase.'),
    };
  }

  const rawRows = Array.isArray(data) ? data : [];
  const readingIdsToFetch = [];

  for (const row of rawRows) {
    const hasEmbeddedReading =
      (Array.isArray(row?.meter_readings) && row.meter_readings.length > 0) ||
      (row?.meter_readings && typeof row.meter_readings === 'object' && !Array.isArray(row.meter_readings));

    const rowReadingId =
      typeof row?.reading_id === 'string' && row.reading_id.trim()
        ? row.reading_id.trim()
        : typeof row?.meter_reading_id === 'string' && row.meter_reading_id.trim()
          ? row.meter_reading_id.trim()
          : '';

    if (!hasEmbeddedReading && rowReadingId && !readingIdsToFetch.includes(rowReadingId)) {
      readingIdsToFetch.push(rowReadingId);
    }
  }

  const readingById = new Map();
  if (readingIdsToFetch.length > 0) {
    const { data: readingsData, error: readingsErr } = await supabase
      .from('meter_readings')
      .select('id, consumer_id, previous_reading, current_reading, units_consumed, reading_date')
      .in('id', readingIdsToFetch);

    if (!readingsErr && Array.isArray(readingsData)) {
      for (const readingRow of readingsData) {
        if (typeof readingRow?.id === 'string' && readingRow.id.trim()) {
          readingById.set(readingRow.id.trim(), readingRow);
        }
      }
    }
  }

  const seenKeys = new Set();
  const mappedBills = [];

  for (const row of rawRows) {
    const mapped = mapSupabaseBillRow(row, linkedConsumer, readingById);
    if (!mapped) continue;

    const dedupeKey = mapped.supabaseId || mapped.id || mapped.billNumber;
    if (dedupeKey && seenKeys.has(dedupeKey)) continue;
    if (dedupeKey) seenKeys.add(dedupeKey);

    mappedBills.push(mapped);
  }

  mappedBills.sort(
    (a, b) =>
      b.billingMonth.localeCompare(a.billingMonth) ||
      b.billDate.localeCompare(a.billDate) ||
      b.billNumber.localeCompare(a.billNumber)
  );

  return { data: mappedBills, error: null };
}

/**
 * Normalizes database payment method strings into VOLTERRA's PaymentMethod union.
 *
 * @param {unknown} value
 * @returns {'UPI — SIMULATED' | 'Debit card — SIMULATED' | 'Credit card — SIMULATED' | 'Net banking — SIMULATED'}
 */
export function normalizePaymentMethod(value) {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (normalized.includes('debit')) return 'Debit card — SIMULATED';
  if (normalized.includes('credit')) return 'Credit card — SIMULATED';
  if (normalized.includes('net') || normalized.includes('bank')) {
    return 'Net banking — SIMULATED';
  }
  return 'UPI — SIMULATED';
}

function getDatabasePaymentMethodCandidates(method) {
  const normalized = normalizePaymentMethod(method);
  if (normalized === 'Debit card — SIMULATED') {
    return [
      'Debit card — SIMULATED',
      'debit_card',
      'debit',
      'Debit Card',
      'DEBIT_CARD',
      'Debit card - SIMULATED',
    ];
  }
  if (normalized === 'Credit card — SIMULATED') {
    return [
      'Credit card — SIMULATED',
      'credit_card',
      'credit',
      'Credit Card',
      'CREDIT_CARD',
      'Credit card - SIMULATED',
    ];
  }
  if (normalized === 'Net banking — SIMULATED') {
    return [
      'Net banking — SIMULATED',
      'net_banking',
      'netbanking',
      'Net Banking',
      'NET_BANKING',
      'Net banking - SIMULATED',
    ];
  }
  return ['UPI — SIMULATED', 'upi', 'UPI', 'UPI - SIMULATED'];
}

function getDatabasePaymentStatusCandidates() {
  return [
    'success',
    'completed',
    'paid',
    'Success',
    'Completed',
    'Paid',
    'SUCCESS',
    'COMPLETED',
    'PAID',
    OMIT_STATUS_FOR_DB_DEFAULT,
  ];
}

/**
 * Maps a row from public.payments (with optional embedded or looked-up consumer/bill)
 * to the React PaymentRecord model.
 *
 * @param {Record<string, any> | null} row
 * @param {Record<string, any> | Map<string, any> | null} [consumerLookup]
 * @param {Record<string, any> | Map<string, any> | null} [billLookup]
 */
export function mapSupabasePaymentRow(row, consumerLookup = null, billLookup = null) {
  if (!row || typeof row !== 'object') return null;

  const rawEmbeddedConsumer = Array.isArray(row.consumers)
    ? row.consumers[0] || null
    : row.consumers && typeof row.consumers === 'object'
      ? row.consumers
      : null;

  const embeddedConsumer = rawEmbeddedConsumer
    ? mapSupabaseConsumerRow(rawEmbeddedConsumer)
    : null;

  const rawEmbeddedBill = Array.isArray(row.bills)
    ? row.bills[0] || null
    : row.bills && typeof row.bills === 'object'
      ? row.bills
      : null;

  const embeddedBill = rawEmbeddedBill ? mapSupabaseBillRow(rawEmbeddedBill, embeddedConsumer) : null;

  const consumerSupabaseId =
    (typeof row.consumer_id === 'string' && row.consumer_id.trim()
      ? row.consumer_id.trim()
      : '') ||
    embeddedConsumer?.supabaseId ||
    embeddedBill?.consumerSupabaseId ||
    undefined;

  const lookupConsumer =
    consumerLookup instanceof Map
      ? (consumerSupabaseId ? consumerLookup.get(consumerSupabaseId) : undefined)
      : consumerLookup;

  const linkedConsumer = embeddedConsumer || lookupConsumer || null;

  const billSupabaseId =
    (typeof row.bill_id === 'string' && row.bill_id.trim() ? row.bill_id.trim() : '') ||
    embeddedBill?.supabaseId ||
    undefined;

  const lookupBill =
    billLookup instanceof Map
      ? (billSupabaseId ? billLookup.get(billSupabaseId) : undefined)
      : billLookup;

  const linkedBill = embeddedBill || lookupBill || null;

  const resolvedConsumerId =
    linkedConsumer?.id ||
    linkedBill?.consumerId ||
    (typeof row.consumer_number === 'string' && row.consumer_number.trim()
      ? row.consumer_number.trim()
      : '') ||
    consumerSupabaseId ||
    '';

  const resolvedConsumerName =
    linkedConsumer?.fullName ||
    (typeof row.consumer_name === 'string' && row.consumer_name.trim()
      ? row.consumer_name.trim()
      : '') ||
    resolvedConsumerId ||
    'Consumer';

  const resolvedBillId = linkedBill?.id || billSupabaseId || String(row.bill_id || '');
  const billNumber =
    (typeof row.bill_number === 'string' && row.bill_number.trim()
      ? row.bill_number.trim()
      : '') ||
    (typeof row.bill_no === 'string' && row.bill_no.trim() ? row.bill_no.trim() : '') ||
    linkedBill?.billNumber ||
    resolvedBillId;

  const rawDate =
    row.payment_date ?? row.paid_at ?? row.transaction_date ?? row.created_at;
  const paymentDate =
    typeof rawDate === 'string' && rawDate.trim()
      ? rawDate.trim()
      : new Date().toISOString();

  const billingMonth = normalizeBillMonth(
    row.billing_month ?? row.bill_month ?? linkedBill?.billingMonth,
    billNumber,
    paymentDate
  );

  const transactionRef =
    (typeof row.transaction_ref === 'string' && row.transaction_ref.trim()
      ? row.transaction_ref.trim()
      : '') ||
    (typeof row.transaction_reference === 'string' && row.transaction_reference.trim()
      ? row.transaction_reference.trim()
      : '') ||
    (typeof row.reference_number === 'string' && row.reference_number.trim()
      ? row.reference_number.trim()
      : '') ||
    (typeof row.txn_ref === 'string' && row.txn_ref.trim() ? row.txn_ref.trim() : '') ||
    (typeof row.receipt_number === 'string' && row.receipt_number.trim()
      ? row.receipt_number.trim()
      : '') ||
    String(row.id || '');

  const amount = toFiniteNumber(
    row.amount ?? row.amount_paid ?? row.total_amount ?? linkedBill?.totalAmount,
    0
  );

  const method = normalizePaymentMethod(
    row.payment_method ?? row.method ?? row.payment_channel ?? row.channel
  );

  const note =
    (typeof row.note === 'string' && row.note.trim() ? row.note.trim() : '') ||
    (typeof row.notes === 'string' && row.notes.trim() ? row.notes.trim() : '') ||
    (typeof row.remarks === 'string' && row.remarks.trim() ? row.remarks.trim() : '') ||
    'DEMO PAYMENT — NO REAL MONEY TRANSFERRED';

  return {
    id: String(row.id || transactionRef),
    supabaseId: typeof row.id === 'string' ? row.id : undefined,
    billSupabaseId,
    consumerSupabaseId,
    transactionRef,
    billId: resolvedBillId,
    billNumber,
    consumerId: resolvedConsumerId,
    consumerName: resolvedConsumerName,
    billingMonth,
    amount,
    method,
    paymentDate,
    status: 'Success',
    note,
  };
}

async function enrichMissingBillsForPayments(rawRows, billBySupabaseId, consumerBySupabaseId) {
  if (!supabase || !Array.isArray(rawRows) || rawRows.length === 0) return;

  const missingBillIds = [];
  for (const row of rawRows) {
    const hasEmbeddedBill =
      (Array.isArray(row?.bills) && row.bills.length > 0) ||
      (row?.bills && typeof row.bills === 'object' && !Array.isArray(row.bills));

    const billId =
      typeof row?.bill_id === 'string' && row.bill_id.trim() ? row.bill_id.trim() : '';

    if (
      !hasEmbeddedBill &&
      billId &&
      !billBySupabaseId.has(billId) &&
      !missingBillIds.includes(billId)
    ) {
      missingBillIds.push(billId);
    }
  }

  if (missingBillIds.length === 0) return;

  const { data: billsData, error: billsErr } = await supabase
    .from('bills')
    .select('*')
    .in('id', missingBillIds);

  if (!billsErr && Array.isArray(billsData)) {
    for (const billRow of billsData) {
      const mapped = mapSupabaseBillRow(billRow, consumerBySupabaseId);
      if (mapped?.supabaseId) {
        billBySupabaseId.set(mapped.supabaseId, mapped);
      }
    }
  }
}

/**
 * Fetches all payment records from public.payments (with associated consumer & bill details)
 * for an authenticated Supabase Admin session.
 *
 * @param {Array<{ id: string; supabaseId?: string; fullName?: string }>} [knownConsumers]
 * @param {Array<{ id: string; supabaseId?: string; billNumber?: string; billingMonth?: string; totalAmount?: number }>} [knownBills]
 */
export async function fetchPaymentsForAdmin(knownConsumers = [], knownBills = []) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  let { data, error } = await supabase
    .from('payments')
    .select('*, consumers(*), bills(*)');

  if (error && isRelationshipLookupError(error)) {
    const withBills = await supabase.from('payments').select('*, bills(*)');
    data = withBills.data;
    error = withBills.error;
  }

  if (error && isRelationshipLookupError(error)) {
    const withConsumers = await supabase.from('payments').select('*, consumers(*)');
    data = withConsumers.data;
    error = withConsumers.error;
  }

  if (error && isRelationshipLookupError(error)) {
    const plain = await supabase.from('payments').select('*');
    data = plain.data;
    error = plain.error;
  }

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load payment records from Supabase.'),
    };
  }

  const consumerBySupabaseId = new Map();
  for (const consumer of Array.isArray(knownConsumers) ? knownConsumers : []) {
    if (consumer?.supabaseId) {
      consumerBySupabaseId.set(consumer.supabaseId, consumer);
    }
  }

  const billBySupabaseId = new Map();
  for (const bill of Array.isArray(knownBills) ? knownBills : []) {
    if (bill?.supabaseId) {
      billBySupabaseId.set(bill.supabaseId, bill);
    }
  }

  const rawRows = Array.isArray(data) ? data : [];
  await enrichMissingBillsForPayments(rawRows, billBySupabaseId, consumerBySupabaseId);

  const seenKeys = new Set();
  const mappedPayments = [];

  for (const row of rawRows) {
    const mapped = mapSupabasePaymentRow(row, consumerBySupabaseId, billBySupabaseId);
    if (!mapped) continue;

    const dedupeKey = mapped.supabaseId || mapped.id || mapped.transactionRef;
    if (dedupeKey && seenKeys.has(dedupeKey)) continue;
    if (dedupeKey) seenKeys.add(dedupeKey);

    mappedPayments.push(mapped);
  }

  mappedPayments.sort(
    (a, b) =>
      b.paymentDate.localeCompare(a.paymentDate) ||
      b.transactionRef.localeCompare(a.transactionRef)
  );

  return { data: mappedPayments, error: null };
}

/**
 * Fetches all payments belonging to an authenticated consumer using their linked
 * consumers.id UUID (`payments.consumer_id = consumerSupabaseId`, with fallback via
 * known bill UUIDs if consumer_id column is absent), respecting Supabase RLS.
 *
 * @param {string} consumerSupabaseId
 * @param {{ id?: string; supabaseId?: string; fullName?: string } | null} [linkedConsumer]
 * @param {Array<{ id: string; supabaseId?: string; billNumber?: string; billingMonth?: string; totalAmount?: number }>} [knownBills]
 */
export async function fetchPaymentsForConsumer(
  consumerSupabaseId,
  linkedConsumer = null,
  knownBills = []
) {
  const cleanConsumerSupabaseId =
    typeof consumerSupabaseId === 'string' ? consumerSupabaseId.trim() : '';

  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: getNotConfiguredError() };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, error: sessionError };
  }

  if (!session?.user) {
    return {
      data: null,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  if (!cleanConsumerSupabaseId) {
    return {
      data: null,
      error: new Error('Missing linked consumer Supabase ID for payment lookup.'),
    };
  }

  const billBySupabaseId = new Map();
  const knownBillIds = [];
  for (const bill of Array.isArray(knownBills) ? knownBills : []) {
    if (bill?.supabaseId) {
      billBySupabaseId.set(bill.supabaseId, bill);
      knownBillIds.push(bill.supabaseId);
    }
  }

  let { data, error } = await supabase
    .from('payments')
    .select('*, bills(*)')
    .eq('consumer_id', cleanConsumerSupabaseId);

  if (error && isRelationshipLookupError(error)) {
    const plain = await supabase
      .from('payments')
      .select('*')
      .eq('consumer_id', cleanConsumerSupabaseId);
    data = plain.data;
    error = plain.error;
  }

  // Fallback only if public.payments links exclusively via bill_id (no consumer_id column)
  if (
    error &&
    isMissingColumnError(error) &&
    extractColumnNameFromPgError(error) === 'consumer_id'
  ) {
    if (knownBillIds.length === 0) {
      return { data: [], error: null };
    }
    let byBill = await supabase
      .from('payments')
      .select('*, bills(*)')
      .in('bill_id', knownBillIds);
    if (byBill.error && isRelationshipLookupError(byBill.error)) {
      byBill = await supabase
        .from('payments')
        .select('*')
        .in('bill_id', knownBillIds);
    }
    data = byBill.data;
    error = byBill.error;
  }

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load your payment records from Supabase.'),
    };
  }

  const rawRows = Array.isArray(data) ? data : [];
  const consumerMap = linkedConsumer?.supabaseId
    ? new Map([[linkedConsumer.supabaseId, linkedConsumer]])
    : linkedConsumer;

  await enrichMissingBillsForPayments(rawRows, billBySupabaseId, consumerMap);

  const seenKeys = new Set();
  const mappedPayments = [];

  for (const row of rawRows) {
    const mapped = mapSupabasePaymentRow(row, consumerMap, billBySupabaseId);
    if (!mapped) continue;

    const dedupeKey = mapped.supabaseId || mapped.id || mapped.transactionRef;
    if (dedupeKey && seenKeys.has(dedupeKey)) continue;
    if (dedupeKey) seenKeys.add(dedupeKey);

    mappedPayments.push(mapped);
  }

  mappedPayments.sort(
    (a, b) =>
      b.paymentDate.localeCompare(a.paymentDate) ||
      b.transactionRef.localeCompare(a.transactionRef)
  );

  return { data: mappedPayments, error: null };
}

async function findExistingPaymentInSupabase({ billSupabaseId, transactionRef }) {
  if (!supabase) return { existing: null, error: getNotConfiguredError() };

  if (billSupabaseId) {
    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .eq('bill_id', billSupabaseId)
      .limit(1);

    if (error) {
      if (!isMissingColumnError(error)) {
        return {
          existing: null,
          error: formatDatabaseError(error, 'Unable to verify existing bill payments in Supabase.'),
        };
      }
    } else if (Array.isArray(data) && data.length > 0) {
      return { existing: data[0], error: null };
    }
  }

  if (transactionRef) {
    for (const refCol of ['transaction_ref', 'transaction_reference', 'receipt_number']) {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq(refCol, transactionRef)
        .limit(1);

      if (!error) {
        if (Array.isArray(data) && data.length > 0) {
          return { existing: data[0], error: null };
        }
        break;
      }

      if (!isMissingColumnError(error)) {
        return {
          existing: null,
          error: formatDatabaseError(error, 'Unable to verify existing transaction references.'),
        };
      }
    }
  }

  return { existing: null, error: null };
}

async function markBillAsPaidInSupabase(billSupabaseId) {
  if (!supabase) {
    return { updated: false, row: null, error: getNotConfiguredError() };
  }

  const paidStatusCandidates = getDatabaseBillStatusCandidates('Paid').filter(
    (item) => typeof item === 'string'
  );

  let lastError = null;
  let sawEmptyResultWithoutError = false;

  for (let i = 0; i < paidStatusCandidates.length; i += 1) {
    const candidateStatus = paidStatusCandidates[i];
    const { data, error } = await supabase
      .from('bills')
      .update({ status: candidateStatus })
      .eq('id', billSupabaseId)
      .select('*');

    if (!error) {
      if (Array.isArray(data) && data.length > 0) {
        return { updated: true, row: data[0], error: null };
      }
      sawEmptyResultWithoutError = true;
      break;
    }

    lastError = error;
    const code = typeof error.code === 'string' ? error.code : '';
    const combined = `${error.message || ''} ${error.details || ''}`.toLowerCase();

    if (code === '42501' || combined.includes('row-level security')) {
      break;
    }

    if (
      (code === '23514' || code === '22P02') &&
      (combined.includes('bills_status_check') || combined.includes('status'))
    ) {
      continue;
    }

    break;
  }

  // Verify whether a database trigger already transitioned the bill to Paid
  const { data: refetchedBill, error: refetchErr } = await supabase
    .from('bills')
    .select('*')
    .eq('id', billSupabaseId)
    .maybeSingle();

  if (!refetchErr && refetchedBill && normalizeBillStatus(refetchedBill.status) === 'Paid') {
    return { updated: true, row: refetchedBill, error: null };
  }

  if (lastError) {
    return {
      updated: false,
      row: refetchedBill || null,
      error: formatDatabaseError(
        lastError,
        'Failed to update bill status to Paid in public.bills.'
      ),
    };
  }

  if (sawEmptyResultWithoutError) {
    return {
      updated: false,
      row: refetchedBill || null,
      error: new Error(
        'Database permission denied: Supabase RLS blocked updating public.bills.status to Paid (0 rows updated).'
      ),
    };
  }

  return {
    updated: false,
    row: refetchedBill || null,
    error: new Error('Unable to update bill status to Paid in Supabase.'),
  };
}

async function reconcileExistingPaymentForBill({
  existingRow,
  currentBillRow,
  billSupabaseId,
  consumerSupabaseId,
  fallbackConsumer,
  fallbackBill,
}) {
  const existingRowBillId =
    typeof existingRow?.bill_id === 'string' ? existingRow.bill_id.trim() : '';
  const existingRowConsumerId =
    typeof existingRow?.consumer_id === 'string' ? existingRow.consumer_id.trim() : '';
  const billOwnerConsumerId =
    typeof currentBillRow?.consumer_id === 'string'
      ? currentBillRow.consumer_id.trim()
      : '';

  const billMatches = existingRowBillId === billSupabaseId;
  const consumerMatches =
    (!existingRowConsumerId || existingRowConsumerId === consumerSupabaseId) &&
    (!billOwnerConsumerId || billOwnerConsumerId === consumerSupabaseId);

  if (!billMatches || !consumerMatches) {
    return {
      data: null,
      alreadyExists: true,
      partialBillUpdateFailed: false,
      error: new Error(
        'Existing payment record does not belong to the selected bill and consumer. Bill status was not updated.'
      ),
    };
  }

  const mappedExisting = mapSupabasePaymentRow(
    existingRow,
    fallbackConsumer,
    fallbackBill
  );

  if (!mappedExisting) {
    return {
      data: null,
      alreadyExists: true,
      partialBillUpdateFailed: false,
      error: new Error('Existing payment record could not be mapped from Supabase.'),
    };
  }

  const billUpdateRes = await markBillAsPaidInSupabase(billSupabaseId);
  if (!billUpdateRes.updated) {
    const billErrorMsg =
      billUpdateRes.error?.message ||
      'Unable to update the electricity bill status to Paid in public.bills.';
    return {
      data: mappedExisting,
      alreadyExists: true,
      partialBillUpdateFailed: true,
      error: new Error(
        `Existing payment ${mappedExisting.transactionRef} is recorded in public.payments, but updating the bill in public.bills failed: ${billErrorMsg}`
      ),
    };
  }

  return {
    data: mappedExisting,
    alreadyExists: true,
    partialBillUpdateFailed: false,
    updatedBillRow: billUpdateRes.row,
    error: null,
  };
}

const PAYMENT_COLUMN_ALIASES = {
  payment_method: 'method',
  payment_status: 'status',
  transaction_ref: 'transaction_reference',
  payment_date: 'paid_at',
  notes: 'note',
};

/**
 * Inserts a simulated payment record into public.payments (blocking duplicates)
 * and updates the corresponding public.bills row to Paid ONLY after payment
 * insertion succeeds.
 *
 * @param {{
 *   billSupabaseId: string;
 *   consumerSupabaseId: string;
 *   billNumber: string;
 *   consumerNumber?: string;
 *   consumerName?: string;
 *   billingMonth: string;
 *   amount: number;
 *   method: 'UPI — SIMULATED' | 'Debit card — SIMULATED' | 'Credit card — SIMULATED' | 'Net banking — SIMULATED';
 *   transactionRef: string;
 *   paymentDate?: string;
 *   note?: string;
 * }} input
 */
export async function createSimulatedPaymentInSupabase(input) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: getNotConfiguredError(),
    };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: sessionError,
    };
  }

  if (!session?.user) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: new Error('No active authenticated Supabase session.'),
    };
  }

  const billSupabaseId =
    typeof input.billSupabaseId === 'string' ? input.billSupabaseId.trim() : '';
  const consumerSupabaseId =
    typeof input.consumerSupabaseId === 'string' ? input.consumerSupabaseId.trim() : '';

  if (!billSupabaseId) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: new Error('Selected bill is missing a Supabase UUID (bills.id).'),
    };
  }

  if (!consumerSupabaseId) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: new Error('Associated consumer is missing a Supabase UUID (consumers.id).'),
    };
  }

  const paymentDateIso =
    typeof input.paymentDate === 'string' && input.paymentDate.trim()
      ? input.paymentDate.trim()
      : new Date().toISOString();

  // 1. Check current bill status in Supabase before attempting payment
  const { data: currentBillRow, error: billCheckError } = await supabase
    .from('bills')
    .select('*')
    .eq('id', billSupabaseId)
    .maybeSingle();

  if (billCheckError) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: formatDatabaseError(
        billCheckError,
        'Unable to verify bill payment eligibility in Supabase.'
      ),
    };
  }

  if (!currentBillRow) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: new Error('Bill record not found or inaccessible under current permissions.'),
    };
  }

  if (normalizeBillStatus(currentBillRow.status) === 'Paid') {
    return {
      data: null,
      alreadyExists: true,
      partialBillUpdateFailed: false,
      error: new Error('This bill is already marked Paid in Supabase. Duplicate payments are blocked.'),
    };
  }

  // 2. Prevent duplicate payment records for the same bill
  const duplicateCheck = await findExistingPaymentInSupabase({
    billSupabaseId,
    transactionRef: input.transactionRef,
  });

  if (duplicateCheck.error) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: duplicateCheck.error,
    };
  }

  const fallbackConsumer = {
    id: input.consumerNumber || consumerSupabaseId,
    supabaseId: consumerSupabaseId,
    fullName: input.consumerName || input.consumerNumber || 'Consumer',
  };
  const fallbackBill = {
    id: billSupabaseId,
    supabaseId: billSupabaseId,
    billNumber: input.billNumber,
    billingMonth: input.billingMonth,
    totalAmount: Number(input.amount),
  };

  if (duplicateCheck.existing) {
    return reconcileExistingPaymentForBill({
      existingRow: duplicateCheck.existing,
      currentBillRow,
      billSupabaseId,
      consumerSupabaseId,
      fallbackConsumer,
      fallbackBill,
    });
  }

  const insertWithSelect = async (insertPayload) => {
    let result = await supabase
      .from('payments')
      .insert(insertPayload)
      .select('*, consumers(*), bills(*)')
      .single();

    if (result.error && isRelationshipLookupError(result.error)) {
      result = await supabase
        .from('payments')
        .insert(insertPayload)
        .select('*')
        .single();
    }

    return result;
  };

  const methodCandidates = getDatabasePaymentMethodCandidates(input.method);
  const statusCandidates = getDatabasePaymentStatusCandidates();
  let methodCandidateIndex = 0;
  let statusCandidateIndex = 0;

  const amountPaid = Number(input.amount);
  const cleanNote =
    typeof input.note === 'string' && input.note.trim()
      ? input.note.trim()
      : 'DEMO PAYMENT — NO REAL MONEY TRANSFERRED';

  let payload = {
    bill_id: billSupabaseId,
    consumer_id: consumerSupabaseId,
    amount: amountPaid,
    payment_method: methodCandidates[0],
    payment_status: statusCandidates[0],
    transaction_ref: input.transactionRef,
    payment_date: paymentDateIso,
  };

  const notNullValueMap = {
    bill_id: billSupabaseId,
    consumer_id: consumerSupabaseId,
    user_id: session.user.id,
    paid_by: session.user.id,
    created_by: session.user.id,
    amount: amountPaid,
    amount_paid: amountPaid,
    total_amount: amountPaid,
    payment_method: methodCandidates[0],
    method: methodCandidates[0],
    payment_channel: methodCandidates[0],
    channel: methodCandidates[0],
    payment_status: statusCandidates[0],
    status: statusCandidates[0],
    transaction_ref: input.transactionRef,
    transaction_reference: input.transactionRef,
    reference_number: input.transactionRef,
    txn_ref: input.transactionRef,
    receipt_number: input.transactionRef,
    payment_date: paymentDateIso,
    paid_at: paymentDateIso,
    bill_number: input.billNumber,
    bill_no: input.billNumber,
    billing_month: input.billingMonth,
    consumer_number: input.consumerNumber || consumerSupabaseId,
    consumer_name: input.consumerName || input.consumerNumber || 'Consumer',
    notes: cleanNote,
    note: cleanNote,
    remarks: cleanNote,
  };

  const triedAliases = new Set();
  let data = null;
  let error = null;

  for (let attempt = 0; attempt < 32; attempt += 1) {
    const res = await insertWithSelect(payload);
    data = res.data;
    error = res.error;

    if (!error) break;

    const code = typeof error.code === 'string' ? error.code : '';
    const combined = `${error.message || ''} ${error.details || ''}`.toLowerCase();

    if (code === '42501' || combined.includes('row-level security')) {
      break;
    }

    if (code === '23505') {
      const refetch = await findExistingPaymentInSupabase({
        billSupabaseId,
        transactionRef: input.transactionRef,
      });
      if (refetch.existing) {
        return reconcileExistingPaymentForBill({
          existingRow: refetch.existing,
          currentBillRow,
          billSupabaseId,
          consumerSupabaseId,
          fallbackConsumer,
          fallbackBill,
        });
      }
      break;
    }

    if (isMissingColumnError(error) || code === '428C9') {
      const col = extractColumnNameFromPgError(error);
      if (col && Object.prototype.hasOwnProperty.call(payload, col)) {
        if (col === 'bill_id') {
          break;
        }
        const value = payload[col];
        const nextPayload = { ...payload };
        delete nextPayload[col];

        const alias = code !== '428C9' ? PAYMENT_COLUMN_ALIASES[col] : undefined;
        if (
          alias &&
          !triedAliases.has(alias) &&
          !Object.prototype.hasOwnProperty.call(nextPayload, alias)
        ) {
          triedAliases.add(alias);
          nextPayload[alias] = value;
        }
        payload = nextPayload;
        continue;
      }
    }

    if (code === '23502') {
      const col = extractColumnNameFromPgError(error);
      if (col && Object.prototype.hasOwnProperty.call(notNullValueMap, col)) {
        if (!Object.prototype.hasOwnProperty.call(payload, col)) {
          payload = { ...payload, [col]: notNullValueMap[col] };
          continue;
        }
      }
    }

    if (
      (code === '22007' || code === '22P02') &&
      typeof payload.billing_month === 'string' &&
      /^\d{4}-\d{2}$/.test(payload.billing_month)
    ) {
      payload = { ...payload, billing_month: `${payload.billing_month}-01` };
      continue;
    }

    if (
      (code === '23514' || code === '22P02') &&
      (combined.includes('payment_status') || combined.includes('status')) &&
      statusCandidateIndex + 1 < statusCandidates.length
    ) {
      statusCandidateIndex += 1;
      const nextStatus = statusCandidates[statusCandidateIndex];
      const nextPayload = { ...payload };
      const statusCol = Object.prototype.hasOwnProperty.call(nextPayload, 'payment_status')
        ? 'payment_status'
        : Object.prototype.hasOwnProperty.call(nextPayload, 'status')
          ? 'status'
          : null;
      if (statusCol) {
        if (nextStatus === OMIT_STATUS_FOR_DB_DEFAULT) {
          delete nextPayload[statusCol];
        } else {
          nextPayload[statusCol] = nextStatus;
        }
        payload = nextPayload;
        continue;
      }
    }

    if (
      (code === '23514' || code === '22P02') &&
      (combined.includes('payment_method') ||
        combined.includes('method') ||
        combined.includes('channel')) &&
      methodCandidateIndex + 1 < methodCandidates.length
    ) {
      methodCandidateIndex += 1;
      const nextMethod = methodCandidates[methodCandidateIndex];
      const nextPayload = { ...payload };
      for (const mCol of ['payment_method', 'method', 'payment_channel', 'channel']) {
        if (Object.prototype.hasOwnProperty.call(nextPayload, mCol)) {
          nextPayload[mCol] = nextMethod;
        }
      }
      payload = nextPayload;
      continue;
    }

    break;
  }

  if (error || !data) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: formatDatabaseError(
        error,
        'Failed to persist simulated payment in Supabase public.payments.'
      ),
    };
  }

  const mappedPayment = mapSupabasePaymentRow(data, fallbackConsumer, fallbackBill);
  if (!mappedPayment) {
    return {
      data: null,
      alreadyExists: false,
      partialBillUpdateFailed: false,
      error: new Error('Saved payment returned an unexpected response from Supabase.'),
    };
  }

  // 3. Only after payment insertion succeeds, update the bill status to Paid in public.bills
  const billUpdateRes = await markBillAsPaidInSupabase(billSupabaseId);
  if (!billUpdateRes.updated) {
    const billErrorMsg =
      billUpdateRes.error?.message ||
      'Unable to update the electricity bill status to Paid in public.bills.';
    return {
      data: mappedPayment,
      alreadyExists: false,
      partialBillUpdateFailed: true,
      error: new Error(
        `Payment ${mappedPayment.transactionRef} was recorded in public.payments, but updating the bill in public.bills failed: ${billErrorMsg}`
      ),
    };
  }

  return {
    data: mappedPayment,
    alreadyExists: false,
    partialBillUpdateFailed: false,
    updatedBillRow: billUpdateRes.row,
    error: null,
  };
}
