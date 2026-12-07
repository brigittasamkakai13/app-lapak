import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppChangelog,
  AppProduct,
  OrderRecord,
  PromoCode,
  ReviewItem,
  UserLicense,
} from '../types/app';
import type { ActiveAppSession } from '../lib/store-types';
import { SEED_APPS, SEED_CHANGELOGS, SEED_PROMOS, SEED_REVIEWS } from './seed-data';

export interface ProfileRecord {
  id: string;
  email: string;
  full_name: string;
  role: 'buyer' | 'admin';
  created_at: string;
  updated_at: string;
}

export interface UserAppDataRecord {
  id: string;
  owner_key: string; // either user_id or guest:<device_fp>
  app_id: string;
  storage_key: string;
  data_payload: unknown;
  updated_at: string;
}

export interface TrialUsageLog {
  id: string;
  user_id: string | null;
  guest_device_id: string;
  app_id: string;
  sessions_used: number;
  seconds_used: number;
  last_accessed_at: string;
}

export interface EmailLogItem {
  id: string;
  to: string;
  subject: string;
  html: string;
  delivered_via: 'resend' | 'preview_log';
  sent_at: string;
}

export interface DatabaseState {
  profiles: ProfileRecord[];
  apps: AppProduct[];
  promo_codes: PromoCode[];
  orders: (OrderRecord & { checkout_token?: string })[];
  user_licenses: UserLicense[];
  trial_usage_logs: TrialUsageLog[];
  reviews: ReviewItem[];
  user_app_data: UserAppDataRecord[];
  active_app_sessions: ActiveAppSession[];
  app_changelogs: AppChangelog[];
  email_logs: EmailLogItem[];
  admin_password_hash: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'applapak-db.json');

function createInitialState(): DatabaseState {
  return {
    profiles: [
      {
        id: 'admin-studio-1',
        email: 'admin@applapak.id',
        full_name: 'Pengelola Studio AppLapak',
        role: 'admin',
        created_at: '2026-09-01T00:00:00.000Z',
        updated_at: '2026-09-01T00:00:00.000Z',
      },
    ],
    apps: structuredClone(SEED_APPS),
    promo_codes: structuredClone(SEED_PROMOS),
    orders: [],
    user_licenses: [],
    trial_usage_logs: [],
    reviews: structuredClone(SEED_REVIEWS),
    user_app_data: [],
    active_app_sessions: [],
    app_changelogs: structuredClone(SEED_CHANGELOGS),
    email_logs: [],
    admin_password_hash: null,
  };
}

let cachedState: DatabaseState | null = null;

export function getDb(): DatabaseState {
  if (cachedState) return cachedState;

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const base = createInitialState();
      cachedState = {
        ...base,
        ...parsed,
        apps: Array.isArray(parsed.apps) && parsed.apps.length > 0 ? parsed.apps : base.apps,
        promo_codes: Array.isArray(parsed.promo_codes) && parsed.promo_codes.length > 0 ? parsed.promo_codes : base.promo_codes,
        app_changelogs: Array.isArray(parsed.app_changelogs) && parsed.app_changelogs.length > 0 ? parsed.app_changelogs : base.app_changelogs,
        reviews: Array.isArray(parsed.reviews) && parsed.reviews.length > 0 ? parsed.reviews : base.reviews,
      };
      return cachedState;
    }
  } catch {
    // Fallback to initial seeded state if file corrupted
  }

  cachedState = createInitialState();
  saveDb();
  return cachedState;
}

export function saveDb(): void {
  if (!cachedState) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(cachedState, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function hashPasswordScrypt(password: string, existingSalt?: string): string {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derivedHex = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(derivedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
