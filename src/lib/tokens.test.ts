import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  signGuestDemoToken,
  verifyGuestDemoToken,
  generateLicenseKey,
  generateInvoiceNumber,
  verifyMidtransSignature,
  enforceTwoDeviceLimit,
} from './tokens';

test('HMAC guest demo token signs and verifies validly, and rejects tampering', () => {
  const secret = 'test_secret_key_for_unit_tests';
  const now = Date.now();
  const token = signGuestDemoToken(
    {
      sub: 'guest',
      appSlug: 'notamanis',
      deviceFingerprint: 'fp_abc',
      exp: now + 60_000,
    },
    secret
  );

  assert.ok(token.startsWith('demo.'));
  const verified = verifyGuestDemoToken(token, secret, now);
  assert.ok(verified);
  assert.equal(verified?.appSlug, 'notamanis');

  // Tamper payload
  const parts = token.split('.');
  const tampered = `${parts[0]}.${parts[1]}x.${parts[2]}`;
  assert.equal(verifyGuestDemoToken(tampered, secret, now), null);

  // Expired
  assert.equal(verifyGuestDemoToken(token, secret, now + 120_000), null);
});

test('License key and invoice number follow required formats', () => {
  const key = generateLicenseKey();
  assert.match(key, /^FULL-[0-9A-F]{4}-[0-9A-F]{4}$/);

  const inv = generateInvoiceNumber(new Date('2026-12-04T10:00:00Z'));
  assert.match(inv, /^INV-20261204-[0-9A-F]{4}$/);
});

test('verifyMidtransSignature validates SHA-512 signature securely', () => {
  const orderId = 'INV-20261204-ABCD';
  const statusCode = '200';
  const grossAmount = '149000.00';
  const serverKey = 'SB-Mid-server-test';
  const sig = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');

  assert.equal(verifyMidtransSignature(orderId, statusCode, grossAmount, serverKey, sig), true);
  assert.equal(verifyMidtransSignature(orderId, statusCode, grossAmount, serverKey, 'bad_sig'), false);
});

test('enforceTwoDeviceLimit evicts oldest device when 3rd device enters', () => {
  const future = new Date(Date.now() + 3600_000).toISOString();
  const sessions = [
    {
      id: 's1',
      user_id: 'u1',
      app_id: 'a1',
      device_fingerprint: 'fp_1',
      launch_token: 'tok_1',
      expires_at: future,
      last_ping_at: '2026-12-04T08:00:00.000Z',
    },
    {
      id: 's2',
      user_id: 'u1',
      app_id: 'a1',
      device_fingerprint: 'fp_2',
      launch_token: 'tok_2',
      expires_at: future,
      last_ping_at: '2026-12-04T09:00:00.000Z',
    },
  ];

  const remaining = enforceTwoDeviceLimit(sessions, 'u1', 'a1', 'fp_3');
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].device_fingerprint, 'fp_2');
});
