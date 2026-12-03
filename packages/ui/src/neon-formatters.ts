/**
 * @panoptesh/ui — Neon Hospitality Display Formatters & Code-Junk Purifiers
 *
 * Ensures zero raw PostgreSQL identifiers, unrendered Markdown, raw 36-char UUIDs,
 * or raw SNAKE_CASE system enums ever leak into guest or operator UI surfaces.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KNOWN_ENUM_LABELS: Record<string, string> = {
  // Housekeeping & Room Conditions
  VACANT: 'Vacant',
  OCCUPIED_STAYOVER: 'Occupied',
  OCCUPIED: 'Occupied',
  DUE_OUT: 'Due Out',
  DUE_IN: 'Arrival Due',
  CHECKED_OUT: 'Checked Out',
  DIRTY: 'Dirty',
  CLEANING_IN_PROGRESS: 'Cleaning',
  CLEAN_STARTED: 'Cleaning Started',
  STRIP_DONE: 'Linen Stripped',
  CLEAN_DONE: 'Clean',
  CLEAN: 'Clean',
  INSPECTED: 'Inspected',
  OUT_OF_ORDER: 'Out of Order',
  OUT_OF_SERVICE: 'Out of Service',
  READY: 'Ready',

  // Reservation & Payment
  PAY_AT_HOTEL: 'Pay at Hotel',
  PREPAID: 'Prepaid',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked In',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-Show',
  PENDING: 'Pending',
  PENDING_FRONT_DESK_ENCODER: 'Issued at Front Desk',
  SETTLED: 'Settled',
  POSTED: 'Posted',
  VOIDED: 'Voided',
  REVERSED: 'Reversed',

  // Ownership / Timeshare
  NAMA_YAZILI: 'Registered Owner',
  HAMILINE: 'Bearer',
  COOLING_OFF: 'Cooling-Off',
  ACTIVE: 'Active',

  // Tickets & Visibility
  DEPARTMENT_ALL: 'Department Wide',
  DEPT_LEAD_ONLY: 'Department Lead Only',
  INTERNAL_ONLY: 'Internal Staff Only',
  GUEST_VISIBLE: 'Guest Visible',
  FRONT_DESK: 'Front Desk',
  HOUSEKEEPING: 'Housekeeping',
  ENGINEERING: 'Engineering',
  CONCIERGE: 'Concierge',
  GUEST_APP: 'Guest App',
  POS_TERMINAL: 'POS Terminal',
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
  CRITICAL: 'Critical',

  // Roles
  D01_PLATFORM_SYSTEM_ADMINISTRATOR: 'Superadmin',
  SUPER_ADMIN: 'Superadmin',
  GENERAL_MANAGER: 'General Manager',
  FRONT_OFFICE_MANAGER: 'Front Office Manager',
  FRONT_DESK_AGENT: 'Front Desk Agent',
  HOUSEKEEPING_MANAGER: 'Housekeeping Manager',
  ROOM_ATTENDANT: 'Room Attendant',
  FINANCE_DIRECTOR: 'Finance Director',
  NIGHT_AUDITOR: 'Night Auditor',
  SPA_MANAGER: 'Spa Manager',
  FB_MANAGER: 'F&B Manager',
  WAITER: 'Waiter',
  CHEF: 'Chef',
  SECURITY_OFFICER: 'Security',
  ENGINEERING_TECH: 'Engineering',
  GUEST: 'Guest',
  CO_OWNER: 'Co-Owner',
};

const PRESERVE_ACRONYMS = new Set(['VIP', 'PNR', 'POS', 'KDS', 'TRY', 'EUR', 'USD', 'GBP', 'VAT', 'KDV', 'KV', 'OTA', 'GDS', 'CRS', 'PMS', 'SPA', 'HOA', 'VKN', 'ÖKC', 'BLE', 'NFC', 'SLA', 'AI', 'BI', 'HR', 'IT', 'F&B']);

/**
 * Strips literal markdown syntax (`*...*`, `` `...` ``, `**...**`) and internal benchmark annotations.
 */
export function stripMarkdownSyntax(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s*\(Benchmark:[^)]*\)/gi, '')
    .replace(/\s*Benchmark:.*$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts a raw SNAKE_CASE or uppercase enum into clean Sentence/Title Case human text.
 */
export function humanizeEnum(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  // Handle composite orthogonal badges like "VACANT × INSPECTED"
  if (trimmed.includes('×')) {
    return trimmed
      .split('×')
      .map((part) => humanizeEnum(part.trim()))
      .join(' · ');
  }

  const upper = trimmed.toUpperCase();
  const knownDirect = KNOWN_ENUM_LABELS[upper];
  if (knownDirect) {
    return knownDirect;
  }

  // Strip D01_ / D02_ role prefixes
  const cleaned = trimmed.replace(/^D\d{2}_/i, '');
  const knownCleaned = KNOWN_ENUM_LABELS[cleaned.toUpperCase()];
  if (knownCleaned) {
    return knownCleaned;
  }

  // If it looks like SNAKE_CASE or ALL_CAPS_WORDS
  if (/^[A-Z0-9_]+$/.test(cleaned)) {
    return cleaned
      .split('_')
      .filter(Boolean)
      .map((word) => {
        if (PRESERVE_ACRONYMS.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }

  return trimmed;
}

/**
 * Converts a role code into a short human-readable role pill label.
 */
export function humanizeRole(roleCode: string | undefined | null): string {
  if (!roleCode) return 'Staff';
  const upper = String(roleCode).trim().toUpperCase();
  if (KNOWN_ENUM_LABELS[upper]) return KNOWN_ENUM_LABELS[upper];
  if (upper.includes('SUPER_ADMIN') || upper.includes('SYSTEM_ADMINISTRATOR')) return 'Superadmin';
  return humanizeEnum(upper);
}

/**
 * Detects a raw 36-character UUID string.
 */
export function isRawUuid(value: string | undefined | null): boolean {
  if (!value) return false;
  return UUID_REGEX.test(String(value).trim());
}

/**
 * Replaces raw 36-character UUIDs with a clean human label or short reference.
 */
export function formatDisplayRef(value: string | undefined | null, fallbackLabel?: string): string {
  if (!value) return fallbackLabel ?? '—';
  const trimmed = String(value).trim();
  if (isRawUuid(trimmed)) {
    return fallbackLabel ?? `Ref #${trimmed.slice(0, 6).toUpperCase()}`;
  }
  // Strip parenthesized UUIDs like "Room 101 (efca7af3-ef1c-5731-ad47-7d5c17071b9d)"
  return trimmed.replace(/\s*\([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\)/gi, '').trim();
}

/**
 * Cleans up test copy and internal prefixes from visible labels.
 */
export function sanitizeOperationalText(text: string | undefined | null): string {
  if (!text) return '';
  let out = stripMarkdownSyntax(text);
  // Remove raw "public.table_name" references
  out = out.replace(/\bpublic\.[a-z0-9_]+\b/gi, '').replace(/\s{2,}/g, ' ').trim();
  // Remove DEED-S2-TEST style artifacts in parentheses
  out = out.replace(/\s*\([A-Z0-9-]*TEST[A-Z0-9-]*\)/gi, '');
  // Remove Sprint N Reconciliation Test text
  out = out.replace(/Double-entry contra leg for Sprint \d+ Reconciliation Test/gi, 'Ledger reconciliation entry');
  // Scrub database / infra jargon from front-line operational text
  out = out
    .replace(/\bLIVE SQL\s*·\s*ZERO MOCK KPIs\b/gi, 'Live Operations')
    .replace(/\bPostgreSQL\s*[\d.]*\b/gi, 'Property Ledger')
    .replace(/\bGIST Overlap Lock Active\b/gi, 'Conflict Protection Active')
    .replace(/\bHLC Offline Sync Ready\b/gi, 'Synced')
    .replace(/\bHLC SYNC ONLINE\b/gi, 'Synced')
    .replace(/\bPort\s*:\s*\d{4}\b/gi, '')
    .replace(/\b433MHz\s*\/\s*BLE\s*5\.2\s*Direct\s*Proximity\s*·\s*AES-128\s*Encrypted\s*Sector\b/gi, 'Near your door · Ready')
    .replace(/\bPENDING_FRONT_DESK_ENCODER\b/gi, 'Ready at Front Desk')
    .replace(/\s{2,}/g, ' ');
  return out.trim();
}

/**
 * Prevents "Staff ()" by returning a real name or clean fallback.
 */
export function formatStaffName(fullName: string | undefined | null, fallback = 'Attendant'): string {
  const cleaned = String(fullName ?? '').replace(/\(\s*\)/g, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'staff') {
    return fallback;
  }
  return cleaned;
}

/**
 * Returns 2-letter initials for an avatar badge.
 */
export function getInitials(name: string | undefined | null, fallback = 'ST'): string {
  const cleaned = formatStaffName(name, '');
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}
