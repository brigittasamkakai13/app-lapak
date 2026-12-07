import crypto from 'node:crypto';
import type { ActiveAppSession } from './store-types';

export interface GuestTokenPayload {
  sub: 'guest';
  appSlug: string;
  deviceFingerprint: string;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signGuestDemoToken(payload: GuestTokenPayload, secret: string): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();
  return `demo.${encodedPayload}.${base64UrlEncode(sig)}`;
}

export function verifyGuestDemoToken(
  token: string,
  secret: string,
  nowMs: number = Date.now()
): GuestTokenPayload | null {
  if (!token || !token.startsWith('demo.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(encodedPayload).digest()
  );

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as GuestTokenPayload;
    if (parsed.sub !== 'guest' || !parsed.appSlug || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= nowMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateLicenseKey(): string {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `FULL-${part1}-${part2}`;
}

export function generateInvoiceNumber(now: Date = new Date()): string {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `INV-${yyyy}${mm}${dd}-${suffix}`;
}

export function verifyMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string,
  incomingSignature: string
): boolean {
  if (!orderId || !statusCode || !grossAmount || !serverKey || !incomingSignature) {
    return false;
  }
  const expected = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(incomingSignature.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function enforceTwoDeviceLimit(
  sessions: ActiveAppSession[],
  userId: string,
  appId: string,
  deviceFingerprint: string,
  nowMs: number = Date.now()
): ActiveAppSession[] {
  // Remove expired sessions first
  const active = sessions.filter((s) => new Date(s.expires_at).getTime() > nowMs);

  // Separate sessions belonging to this user + app vs others
  const others = active.filter((s) => !(s.user_id === userId && s.app_id === appId));
  const mine = active
    .filter((s) => s.user_id === userId && s.app_id === appId && s.device_fingerprint !== deviceFingerprint)
    .sort((a, b) => new Date(a.last_ping_at).getTime() - new Date(b.last_ping_at).getTime());

  // Allow at most 1 other device so adding the current device yields max 2 devices
  const keptMine = mine.length >= 2 ? mine.slice(mine.length - 1) : mine;

  return [...others, ...keptMine];
}
