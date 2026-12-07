import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { calculateCheckoutTotals, formatRupiah, getBillingLabel } from './src/lib/pricing';
import { sendLicenseReceiptEmail } from './src/lib/send-license-email';
import {
  enforceTwoDeviceLimit,
  generateInvoiceNumber,
  generateLicenseKey,
  signGuestDemoToken,
  verifyGuestDemoToken,
  verifyMidtransSignature,
} from './src/lib/tokens';
import { getDb, hashPasswordScrypt, saveDb, verifyPasswordScrypt } from './src/server/db';
import type { AppProduct, PaymentMethod } from './src/types/app';

const PORT = Number(process.env.PORT) || 3000;
const APP_LAUNCH_SECRET = process.env.APP_LAUNCH_SECRET || crypto.randomBytes(32).toString('hex');

interface SessionEntry {
  userId: string;
  email: string;
  role: 'buyer' | 'admin';
  expiresAt: number;
}

interface MagicLinkPending {
  email: string;
  otp: string;
  token: string;
  expiresAt: number;
}

const activeAuthSessions = new Map<string, SessionEntry>();
const pendingMagicLinks = new Map<string, MagicLinkPending>();

function issueAuthToken(entry: Omit<SessionEntry, 'expiresAt'>): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeAuthSessions.set(token, {
    ...entry,
    expiresAt: Date.now() + 12 * 60 * 60 * 1000,
  });
  return token;
}

function resolveBearerSession(req: Request): SessionEntry | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = activeAuthSessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    activeAuthSessions.delete(token);
    return null;
  }
  return session;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = resolveBearerSession(req);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ error: 'Akses ditolak. Silakan login sebagai Admin.' });
    return;
  }
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getOrCreateBuyerProfile(email: string, fullName?: string) {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  let profile = db.profiles.find((p) => p.email.toLowerCase() === normalized);
  if (!profile) {
    profile = {
      id: `buyer_${crypto.randomUUID()}`,
      email: normalized,
      full_name: fullName?.trim() || normalized.split('@')[0],
      role: 'buyer',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    db.profiles.push(profile);
    saveDb();
  } else if (fullName?.trim() && profile.full_name !== fullName.trim()) {
    profile.full_name = fullName.trim();
    profile.updated_at = new Date().toISOString();
    saveDb();
  }
  return profile;
}

function detectImageExtension(buffer: Buffer, mimeType: string): string | null {
  if (buffer.length < 4) return null;
  // JPEG FF D8 FF
  if (mimeType === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG 89 50 4E 47
  if (mimeType === 'image/png' && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  // GIF 47 49 46 38
  if (mimeType === 'image/gif' && buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'gif';
  }
  // WEBP RIFF....WEBP
  if (
    mimeType === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

async function fulfillPaidOrderAtomic(invoiceNumber: string, gatewayRef: string) {
  const db = getDb();
  const order = db.orders.find((o) => o.invoice_number === invoiceNumber);
  if (!order) {
    throw new Error(`Order ${invoiceNumber} tidak ditemukan`);
  }

  const app = db.apps.find((a) => a.id === order.app_id);
  if (!app) {
    throw new Error('Aplikasi untuk pesanan ini tidak ditemukan');
  }

  const existingLicense = db.user_licenses.find(
    (l) => l.user_id === order.user_id && l.app_id === order.app_id
  );

  if (order.status === 'paid' && existingLicense) {
    return {
      alreadyPaid: true,
      order,
      license: existingLicense,
      app,
    };
  }

  const now = new Date();
  let expiresAt: string | null = null;
  if (app.billing_type === 'monthly') {
    expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  } else if (app.billing_type === 'yearly') {
    expiresAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
  }

  order.status = 'paid';
  order.paid_at = now.toISOString();
  order.payment_gateway_ref = gatewayRef || order.payment_gateway_ref;

  let license = existingLicense;
  if (license) {
    license.order_id = order.id;
    license.status = 'active';
    license.expires_at = expiresAt;
    license.activated_at = now.toISOString();
  } else {
    license = {
      id: `lic_${crypto.randomUUID()}`,
      user_id: order.user_id,
      app_id: order.app_id,
      order_id: order.id,
      license_key: generateLicenseKey(),
      status: 'active',
      expires_at: expiresAt,
      activated_at: now.toISOString(),
    };
    db.user_licenses.push(license);
  }

  app.total_sales += 1;
  app.updated_at = now.toISOString();

  if (order.promo_code_id) {
    const promo = db.promo_codes.find((p) => p.id === order.promo_code_id);
    if (promo) {
      promo.used_count += 1;
    }
  }

  saveDb();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || `http://localhost:${PORT}`;
  const emailResult = await sendLicenseReceiptEmail({
    buyerName: order.buyer_name,
    buyerEmail: order.buyer_email,
    appTitle: app.title,
    appSlug: app.slug,
    invoiceNumber: order.invoice_number,
    licenseKey: license.license_key,
    amountTotalFormatted: formatRupiah(order.amount_total),
    validityLabel: license.expires_at
      ? `Aktif hingga ${new Date(license.expires_at).toLocaleDateString('id-ID')}`
      : getBillingLabel(app.billing_type),
    launchUrl: `${baseUrl.replace(/\/$/, '')}/run/${app.slug}`,
    paidAtFormatted: now.toLocaleString('id-ID'),
  });

  db.email_logs.unshift({
    id: emailResult.id,
    to: order.buyer_email,
    subject: emailResult.subject,
    html: emailResult.html,
    delivered_via: emailResult.deliveredVia,
    sent_at: now.toISOString(),
  });
  if (db.email_logs.length > 50) db.email_logs.length = 50;
  saveDb();

  return {
    alreadyPaid: false,
    order,
    license,
    app,
    emailLog: emailResult,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  const uploadDir = path.resolve(process.cwd(), 'public', 'uploads', 'app-media');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'public', 'uploads')));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  // =========================================================================
  // PUBLIC CATALOG & DETAIL ROUTES
  // =========================================================================
  app.get('/api/apps', (_req, res) => {
    const db = getDb();
    const published = db.apps.filter((a) => a.is_published);
    res.json({ apps: published });
  });

  app.get('/api/apps/:slug', (req, res) => {
    const db = getDb();
    const product = db.apps.find((a) => a.slug === req.params.slug);
    if (!product || (!product.is_published && resolveBearerSession(req)?.role !== 'admin')) {
      res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
      return;
    }
    const changelogs = db.app_changelogs
      .filter((c) => c.app_id === product.id)
      .sort((a, b) => new Date(b.released_at).getTime() - new Date(a.released_at).getTime());
    const reviews = db.reviews
      .filter((r) => r.app_id === product.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const session = resolveBearerSession(req);
    const hasLicense = session
      ? db.user_licenses.some(
          (l) =>
            l.user_id === session.userId &&
            l.app_id === product.id &&
            l.status === 'active' &&
            (!l.expires_at || new Date(l.expires_at).getTime() > Date.now())
        )
      : false;

    res.json({ app: product, changelogs, reviews, hasLicense });
  });

  app.post('/api/reviews', (req, res) => {
    const session = resolveBearerSession(req);
    if (!session) {
      res.status(401).json({ error: 'Silakan verifikasi email pembelian terlebih dahulu untuk memberi ulasan.' });
      return;
    }
    const { appSlug, rating, comment } = req.body as {
      appSlug?: string;
      rating?: number;
      comment?: string;
    };
    if (!appSlug || typeof rating !== 'number' || rating < 1 || rating > 5 || !comment?.trim()) {
      res.status(400).json({ error: 'Rating (1-5) dan ulasan wajib diisi.' });
      return;
    }

    const db = getDb();
    const product = db.apps.find((a) => a.slug === appSlug);
    if (!product) {
      res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
      return;
    }

    const hasLicense = db.user_licenses.some(
      (l) => l.user_id === session.userId && l.app_id === product.id && l.status === 'active'
    );
    if (!hasLicense) {
      res.status(403).json({ error: 'Hanya pembeli berlisensi aktif yang dapat menulis ulasan terverifikasi.' });
      return;
    }

    const profile = db.profiles.find((p) => p.id === session.userId);
    const existing = db.reviews.find((r) => r.user_id === session.userId && r.app_id === product.id);
    if (existing) {
      existing.rating = Math.round(rating);
      existing.comment = comment.trim();
      existing.created_at = new Date().toISOString();
    } else {
      db.reviews.unshift({
        id: `rev_${crypto.randomUUID()}`,
        app_id: product.id,
        user_id: session.userId,
        author_name: profile?.full_name || session.email.split('@')[0],
        rating: Math.round(rating),
        comment: comment.trim(),
        verified_buyer: true,
        created_at: new Date().toISOString(),
      });
    }

    const appReviews = db.reviews.filter((r) => r.app_id === product.id);
    const avg = appReviews.reduce((sum, r) => sum + r.rating, 0) / appReviews.length;
    product.average_rating = Math.round(avg * 10) / 10;
    saveDb();

    res.json({ reviews: appReviews, averageRating: product.average_rating });
  });

  // =========================================================================
  // LAUNCH, VERIFY TOKEN, AND CLOUD PROGRESS STORAGE
  // =========================================================================
  app.post('/api/apps/launch', (req, res) => {
    const { appSlug, deviceFingerprint } = req.body as {
      appSlug?: string;
      deviceFingerprint?: string;
    };
    if (!appSlug || !deviceFingerprint) {
      res.status(400).json({ error: 'appSlug dan deviceFingerprint wajib dikirim.' });
      return;
    }

    const db = getDb();
    const product = db.apps.find((a) => a.slug === appSlug);
    if (!product || (!product.is_published && resolveBearerSession(req)?.role !== 'admin')) {
      res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
      return;
    }

    const session = resolveBearerSession(req);
    const now = Date.now();
    const activeLicense = session
      ? db.user_licenses.find(
          (l) =>
            l.user_id === session.userId &&
            l.app_id === product.id &&
            l.status === 'active' &&
            (!l.expires_at || new Date(l.expires_at).getTime() > now)
        )
      : undefined;

    if (session && (activeLicense || session.role === 'admin')) {
      const launchToken = `full.${crypto.randomBytes(24).toString('hex')}`;
      const expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString();

      db.active_app_sessions = enforceTwoDeviceLimit(
        db.active_app_sessions,
        session.userId,
        product.id,
        deviceFingerprint,
        now
      );

      db.active_app_sessions.push({
        id: `sess_${crypto.randomUUID()}`,
        user_id: session.userId,
        app_id: product.id,
        device_fingerprint: deviceFingerprint,
        launch_token: launchToken,
        expires_at: expiresAt,
        last_ping_at: new Date(now).toISOString(),
      });

      // Migrate guest storage into user storage if user doesn't have cloud progress yet
      const guestOwnerKey = `guest:${deviceFingerprint}`;
      const guestProgress = db.user_app_data.filter(
        (d) => d.owner_key === guestOwnerKey && d.app_id === product.id
      );
      for (const gp of guestProgress) {
        const already = db.user_app_data.find(
          (d) =>
            d.owner_key === session.userId &&
            d.app_id === product.id &&
            d.storage_key === gp.storage_key
        );
        if (!already) {
          db.user_app_data.push({
            id: `data_${crypto.randomUUID()}`,
            owner_key: session.userId,
            app_id: product.id,
            storage_key: gp.storage_key,
            data_payload: gp.data_payload,
            updated_at: new Date(now).toISOString(),
          });
        }
      }

      saveDb();

      res.json({
        launch_token: launchToken,
        mode: 'full',
        is_full: true,
        app: product,
        license_key: activeLicense?.license_key ?? 'ADMIN-STUDIO-PASS',
        expires_at: activeLicense?.expires_at ?? null,
      });
      return;
    }

    // Guest Demo Mode (No login required!)
    const demoToken = signGuestDemoToken(
      {
        sub: 'guest',
        appSlug: product.slug,
        deviceFingerprint,
        exp: now + 4 * 60 * 60 * 1000,
      },
      APP_LAUNCH_SECRET
    );

    const existingLog = db.trial_usage_logs.find(
      (log) => log.guest_device_id === deviceFingerprint && log.app_id === product.id
    );
    if (existingLog) {
      existingLog.sessions_used += 1;
      existingLog.last_accessed_at = new Date(now).toISOString();
    } else {
      db.trial_usage_logs.push({
        id: `trial_${crypto.randomUUID()}`,
        user_id: session?.userId ?? null,
        guest_device_id: deviceFingerprint,
        app_id: product.id,
        sessions_used: 1,
        seconds_used: 0,
        last_accessed_at: new Date(now).toISOString(),
      });
    }
    saveDb();

    res.json({
      launch_token: demoToken,
      mode: 'demo',
      is_full: false,
      app: product,
    });
  });

  app.post('/api/apps/verify-token', (req, res) => {
    const { launchToken, deviceFingerprint, appSlug } = req.body as {
      launchToken?: string;
      deviceFingerprint?: string;
      appSlug?: string;
    };
    if (!launchToken || !deviceFingerprint || !appSlug) {
      res.status(400).json({ valid: false, isFull: false, error: 'Parameter verifikasi tidak lengkap.' });
      return;
    }

    const db = getDb();
    const product = db.apps.find((a) => a.slug === appSlug);
    if (!product) {
      res.status(404).json({ valid: false, isFull: false, error: 'Aplikasi tidak ditemukan.' });
      return;
    }

    const now = Date.now();

    if (launchToken.startsWith('full.')) {
      const session = db.active_app_sessions.find(
        (s) =>
          s.launch_token === launchToken &&
          s.app_id === product.id &&
          s.device_fingerprint === deviceFingerprint &&
          new Date(s.expires_at).getTime() > now
      );
      if (!session) {
        res.status(401).json({
          valid: false,
          isFull: false,
          mode: 'demo',
          appSlug: product.slug,
          lockedFeatures: product.demo_limits.locked_features,
        });
        return;
      }

      session.last_ping_at = new Date(now).toISOString();
      session.expires_at = new Date(now + 24 * 60 * 60 * 1000).toISOString();
      saveDb();

      res.json({
        valid: true,
        isFull: true,
        mode: 'full',
        appSlug: product.slug,
        lockedFeatures: [],
        expiresAt: session.expires_at,
      });
      return;
    }

    const demoPayload = verifyGuestDemoToken(launchToken, APP_LAUNCH_SECRET, now);
    if (
      !demoPayload ||
      demoPayload.appSlug !== product.slug ||
      demoPayload.deviceFingerprint !== deviceFingerprint
    ) {
      res.status(401).json({
        valid: false,
        isFull: false,
        mode: 'demo',
        appSlug: product.slug,
        lockedFeatures: product.demo_limits.locked_features,
      });
      return;
    }

    res.json({
      valid: true,
      isFull: false,
      mode: 'demo',
      appSlug: product.slug,
      lockedFeatures: product.demo_limits.locked_features,
      expiresAt: new Date(demoPayload.exp).toISOString(),
    });
  });

  app.post('/api/apps/storage', (req, res) => {
    const { action, launchToken, appSlug, storageKey = 'default_state', dataPayload } = req.body as {
      action?: 'load' | 'save';
      launchToken?: string;
      appSlug?: string;
      storageKey?: string;
      dataPayload?: unknown;
    };

    if (!launchToken || !appSlug || !action) {
      res.status(400).json({ error: 'Parameter storage tidak valid.' });
      return;
    }

    const db = getDb();
    const product = db.apps.find((a) => a.slug === appSlug);
    if (!product) {
      res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
      return;
    }

    let ownerKey: string | null = null;
    const now = Date.now();

    if (launchToken.startsWith('full.')) {
      const session = db.active_app_sessions.find(
        (s) => s.launch_token === launchToken && s.app_id === product.id && new Date(s.expires_at).getTime() > now
      );
      if (session) {
        ownerKey = session.user_id;
      }
    } else {
      const demo = verifyGuestDemoToken(launchToken, APP_LAUNCH_SECRET, now);
      if (demo && demo.appSlug === product.slug) {
        ownerKey = `guest:${demo.deviceFingerprint}`;
      }
    }

    if (!ownerKey) {
      res.status(401).json({ error: 'Token sesi aplikasi tidak valid.' });
      return;
    }

    if (action === 'load') {
      const record = db.user_app_data.find(
        (d) => d.owner_key === ownerKey && d.app_id === product.id && d.storage_key === storageKey
      );
      res.json({ dataPayload: record ? record.data_payload : null });
      return;
    }

    const existing = db.user_app_data.find(
      (d) => d.owner_key === ownerKey && d.app_id === product.id && d.storage_key === storageKey
    );
    if (existing) {
      existing.data_payload = dataPayload;
      existing.updated_at = new Date(now).toISOString();
    } else {
      db.user_app_data.push({
        id: `data_${crypto.randomUUID()}`,
        owner_key: ownerKey,
        app_id: product.id,
        storage_key: storageKey,
        data_payload: dataPayload,
        updated_at: new Date(now).toISOString(),
      });
    }
    saveDb();
    res.json({ ok: true });
  });

  // =========================================================================
  // CHECKOUT, PROMO VALIDATION, AND MIDTRANS WEBHOOKS
  // =========================================================================
  app.post('/api/checkout/validate-promo', (req, res) => {
    const { appSlug, promoCode } = req.body as { appSlug?: string; promoCode?: string };
    if (!appSlug) {
      res.status(400).json({ error: 'appSlug wajib diisi.' });
      return;
    }
    const db = getDb();
    const product = db.apps.find((a) => a.slug === appSlug && a.is_published);
    if (!product) {
      res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
      return;
    }
    const normalizedCode = (promoCode || '').trim().toUpperCase();
    const promo = normalizedCode
      ? db.promo_codes.find((p) => p.code.toUpperCase() === normalizedCode)
      : undefined;

    if (normalizedCode && !promo) {
      const base = calculateCheckoutTotals(product, null);
      res.json({ ...base, promoValid: false, promoMessage: 'Kode promo tidak ditemukan.' });
      return;
    }

    res.json(calculateCheckoutTotals(product, promo));
  });

  app.post('/api/checkout/create', (req, res) => {
    const { appSlug, buyerName, buyerEmail, paymentMethod, promoCode } = req.body as {
      appSlug?: string;
      buyerName?: string;
      buyerEmail?: string;
      paymentMethod?: PaymentMethod;
      promoCode?: string;
    };

    if (!appSlug || !buyerName?.trim() || !buyerEmail?.trim() || !isValidEmail(buyerEmail.trim())) {
      res.status(400).json({ error: 'Nama lengkap dan alamat email aktif wajib diisi dengan benar.' });
      return;
    }

    const allowedMethods: PaymentMethod[] = ['qris', 'gopay', 'dana_ovo', 'va_bank'];
    const method: PaymentMethod = allowedMethods.includes(paymentMethod as PaymentMethod)
      ? (paymentMethod as PaymentMethod)
      : 'qris';

    const db = getDb();
    const product = db.apps.find((a) => a.slug === appSlug && a.is_published);
    if (!product) {
      res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
      return;
    }

    const profile = getOrCreateBuyerProfile(buyerEmail.trim(), buyerName.trim());

    const normalizedCode = (promoCode || '').trim().toUpperCase();
    const promo = normalizedCode
      ? db.promo_codes.find((p) => p.code.toUpperCase() === normalizedCode)
      : undefined;

    const calc = calculateCheckoutTotals(product, promo);
    const invoiceNumber = generateInvoiceNumber();
    const checkoutToken = crypto.randomBytes(24).toString('hex');

    const order = {
      id: `ord_${crypto.randomUUID()}`,
      invoice_number: invoiceNumber,
      user_id: profile.id,
      buyer_name: profile.full_name,
      buyer_email: profile.email,
      app_id: product.id,
      app_title: product.title,
      app_slug: product.slug,
      app_thumbnail: product.thumbnail_url,
      promo_code_id: calc.promoValid && promo ? promo.id : null,
      amount_subtotal: calc.subtotal,
      discount_amount: calc.discountAmount,
      amount_total: calc.total,
      payment_method: method,
      payment_gateway_ref: `MID-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      payment_url: null,
      status: 'pending' as const,
      paid_at: null,
      created_at: new Date().toISOString(),
      checkout_token: checkoutToken,
    };

    db.orders.unshift(order);
    saveDb();

    const { checkout_token: _omit, ...publicOrder } = order;
    res.json({
      order: publicOrder,
      checkoutToken,
      calculation: calc,
    });
  });

  app.post('/api/checkout/simulate-paid', async (req, res) => {
    const { invoiceNumber, checkoutToken } = req.body as {
      invoiceNumber?: string;
      checkoutToken?: string;
    };

    if (!invoiceNumber || !checkoutToken) {
      res.status(400).json({ error: 'Data simulasi pembayaran tidak lengkap.' });
      return;
    }

    const db = getDb();
    const order = db.orders.find((o) => o.invoice_number === invoiceNumber);
    if (!order || order.checkout_token !== checkoutToken) {
      res.status(403).json({ error: 'Token transaksi tidak valid.' });
      return;
    }

    try {
      const result = await fulfillPaidOrderAtomic(invoiceNumber, `SIM-PAID-${Date.now()}`);
      const buyerToken = issueAuthToken({
        userId: result.order.user_id,
        email: result.order.buyer_email,
        role: 'buyer',
      });

      const { checkout_token: _omit, ...publicOrder } = result.order;
      res.json({
        ok: true,
        order: publicOrder,
        license: result.license,
        buyerToken,
        emailPreview: result.emailLog ?? null,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memproses pembayaran.' });
    }
  });

  app.post('/api/webhooks/midtrans', async (req, res) => {
    const {
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      signature_key: signatureKey,
      transaction_status: txStatus,
      transaction_id: gatewayRef,
      fraud_status: fraudStatus,
    } = req.body as Record<string, string>;

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      res.status(503).json({ error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi.' });
      return;
    }

    if (!verifyMidtransSignature(orderId, statusCode, grossAmount, serverKey, signatureKey)) {
      res.status(403).json({ error: 'Invalid Midtrans signature_key.' });
      return;
    }

    const db = getDb();
    const order = db.orders.find((o) => o.invoice_number === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order tidak ditemukan.' });
      return;
    }

    if (txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept')) {
      const result = await fulfillPaidOrderAtomic(orderId, gatewayRef || 'MIDTRANS-PAID');
      res.json({ ok: true, status: 'paid', license_key: result.license.license_key });
      return;
    }

    if (txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny') {
      order.status = txStatus === 'expire' ? 'expired' : 'failed';
      saveDb();
      res.json({ ok: true, status: order.status });
      return;
    }

    if (txStatus === 'refund') {
      order.status = 'refunded';
      const lic = db.user_licenses.find((l) => l.order_id === order.id);
      if (lic) lic.status = 'revoked';
      saveDb();
      res.json({ ok: true, status: 'refunded' });
      return;
    }

    res.json({ ok: true, status: order.status });
  });

  // =========================================================================
  // BUYER MAGIC LINK & LIBRARY
  // =========================================================================
  app.post('/api/auth/magic-link', async (req, res) => {
    const { email } = req.body as { email?: string };
    if (!email?.trim() || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
      return;
    }

    const normalized = email.trim().toLowerCase();
    const db = getDb();
    const profile = db.profiles.find((p) => p.email.toLowerCase() === normalized);

    const otp = String(crypto.randomInt(100000, 999999));
    const token = crypto.randomBytes(20).toString('hex');
    pendingMagicLinks.set(normalized, {
      email: normalized,
      otp,
      token,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey && profile) {
      try {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || 'AppLapak <noreply@applapak.id>',
            to: [normalized],
            subject: `Kode Akses Koleksi AppLapak: ${otp}`,
            html: `<p>Gunakan kode OTP berikut untuk membuka koleksi aplikasi AppLapak Anda: <strong>${otp}</strong> (berlaku 10 menit).</p>`,
          }),
        });
      } catch {
        // ignore network error in sandbox
      }
    }

    res.json({
      ok: true,
      message: 'Kode verifikasi telah dikirim ke email Anda.',
      previewOtp: resendKey ? undefined : otp,
    });
  });

  app.post('/api/auth/magic-link/verify', (req, res) => {
    const { email, otp } = req.body as { email?: string; otp?: string };
    if (!email?.trim() || !otp?.trim()) {
      res.status(400).json({ error: 'Email dan kode verifikasi wajib diisi.' });
      return;
    }
    const normalized = email.trim().toLowerCase();
    const pending = pendingMagicLinks.get(normalized);
    if (!pending || pending.expiresAt <= Date.now() || pending.otp !== otp.trim()) {
      res.status(401).json({ error: 'Kode verifikasi salah atau sudah kedaluwarsa.' });
      return;
    }
    pendingMagicLinks.delete(normalized);

    const profile = getOrCreateBuyerProfile(normalized);
    const buyerToken = issueAuthToken({
      userId: profile.id,
      email: profile.email,
      role: 'buyer',
    });

    res.json({
      ok: true,
      buyerToken,
      buyer: { email: profile.email, fullName: profile.full_name },
    });
  });

  app.get('/api/library', (req, res) => {
    const session = resolveBearerSession(req);
    if (!session) {
      res.status(401).json({ error: 'Belum terverifikasi.' });
      return;
    }

    const db = getDb();
    const licenses = db.user_licenses
      .filter((l) => l.user_id === session.userId)
      .map((l) => ({
        ...l,
        app: db.apps.find((a) => a.id === l.app_id),
      }));

    const orders = db.orders
      .filter((o) => o.user_id === session.userId)
      .map(({ checkout_token: _omit, ...o }) => o);

    res.json({
      email: session.email,
      licenses,
      orders,
    });
  });

  // =========================================================================
  // ADMIN AUTH & STUDIO ROUTES
  // =========================================================================
  app.get('/api/auth/admin/status', (_req, res) => {
    const db = getDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const needsBootstrap = !envPasscode && !db.admin_password_hash;
    res.json({ needsBootstrap });
  });

  app.post('/api/auth/admin/bootstrap', (req, res) => {
    const db = getDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode || db.admin_password_hash) {
      res.status(409).json({ error: 'Akun Admin sudah diklaim sebelumnya.' });
      return;
    }

    const { password } = req.body as { password?: string };
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Kata sandi Admin minimal 8 karakter.' });
      return;
    }

    db.admin_password_hash = hashPasswordScrypt(password);
    saveDb();

    const adminProfile = db.profiles.find((p) => p.role === 'admin')!;
    const adminToken = issueAuthToken({
      userId: adminProfile.id,
      email: adminProfile.email,
      role: 'admin',
    });

    res.json({ ok: true, adminToken, email: adminProfile.email });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!password) {
      res.status(400).json({ error: 'Kata sandi wajib diisi.' });
      return;
    }

    const db = getDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;

    if (envPasscode) {
      const a = Buffer.from(password, 'utf8');
      const b = Buffer.from(envPasscode, 'utf8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.admin_password_hash) {
      valid = verifyPasswordScrypt(password, db.admin_password_hash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Kredensial Admin tidak valid.' });
      return;
    }

    const adminProfile = db.profiles.find((p) => p.role === 'admin')!;
    if (email && email.trim() && email.trim().toLowerCase() !== adminProfile.email.toLowerCase()) {
      res.status(401).json({ error: 'Email bukan akun pengelola Admin.' });
      return;
    }

    const adminToken = issueAuthToken({
      userId: adminProfile.id,
      email: adminProfile.email,
      role: 'admin',
    });

    res.json({ ok: true, adminToken, email: adminProfile.email });
  });

  app.get('/api/admin/apps', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      apps: db.apps,
      orders: db.orders.map(({ checkout_token: _omit, ...o }) => o),
      emailLogs: db.email_logs.slice(0, 10),
    });
  });

  app.post('/api/admin/apps', requireAdmin, (req, res) => {
    const body = req.body as Partial<AppProduct>;
    if (!body.title?.trim() || !body.slug?.trim() || typeof body.price !== 'number') {
      res.status(400).json({ error: 'Judul, slug, dan harga wajib diisi.' });
      return;
    }

    const cleanSlug = body.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-');

    const db = getDb();
    const now = new Date().toISOString();
    const existing = db.apps.find((a) => a.id === body.id || a.slug === cleanSlug);

    if (existing && !body.id) {
      res.status(409).json({ error: 'Slug aplikasi sudah digunakan.' });
      return;
    }

    if (existing) {
      Object.assign(existing, {
        title: body.title.trim(),
        slug: cleanSlug,
        tagline: body.tagline?.trim() || existing.tagline,
        description: body.description?.trim() || existing.description,
        category: body.category || existing.category,
        thumbnail_url: body.thumbnail_url || existing.thumbnail_url,
        screenshots: Array.isArray(body.screenshots) ? body.screenshots : existing.screenshots,
        app_type: body.app_type || existing.app_type,
        app_entry_url: body.app_entry_url || existing.app_entry_url,
        demo_limits: body.demo_limits || existing.demo_limits,
        feature_comparison: Array.isArray(body.feature_comparison)
          ? body.feature_comparison
          : existing.feature_comparison,
        price: Math.max(0, body.price),
        discount_price: body.discount_price && body.discount_price > 0 ? body.discount_price : null,
        billing_type: body.billing_type || existing.billing_type,
        version: body.version || existing.version,
        is_published: typeof body.is_published === 'boolean' ? body.is_published : existing.is_published,
        updated_at: now,
      });
      saveDb();
      res.json({ app: existing });
      return;
    }

    const created: AppProduct = {
      id: `app_${crypto.randomUUID()}`,
      slug: cleanSlug,
      title: body.title.trim(),
      tagline: body.tagline?.trim() || 'Aplikasi web interaktif siap pakai di browser.',
      description: body.description?.trim() || 'Aplikasi web interaktif dari AppLapak Studio.',
      category: body.category || 'Produktivitas',
      thumbnail_url: body.thumbnail_url || '/src/assets/images/app_notamanis_pos_1796402854783.jpg',
      screenshots: Array.isArray(body.screenshots) && body.screenshots.length > 0
        ? body.screenshots
        : [body.thumbnail_url || '/src/assets/images/app_notamanis_pos_1796402854783.jpg'],
      app_type: body.app_type || 'hosted_web',
      app_entry_url: body.app_entry_url || `/embedded-app/notamanis`,
      demo_limits: body.demo_limits || {
        mode: 'feature_gated',
        max_trial_sessions: 99,
        preview_duration_seconds: 0,
        locked_features: ['export_csv'],
        demo_banner_text: 'Mode Demo gratis aktif. Upgrade ke Full Version untuk membuka semua fitur.',
      },
      feature_comparison: Array.isArray(body.feature_comparison) ? body.feature_comparison : [],
      price: Math.max(0, body.price),
      discount_price: body.discount_price && body.discount_price > 0 ? body.discount_price : null,
      billing_type: body.billing_type || 'one_time',
      version: body.version || '1.0.0',
      is_published: typeof body.is_published === 'boolean' ? body.is_published : true,
      total_sales: 0,
      average_rating: 5.0,
      created_at: now,
      updated_at: now,
    };

    db.apps.unshift(created);
    db.app_changelogs.unshift({
      id: `cl_${crypto.randomUUID()}`,
      app_id: created.id,
      version: created.version,
      release_notes: 'Rilis perdana di AppLapak Storefront.',
      released_at: now,
    });
    saveDb();

    res.status(201).json({ app: created });
  });

  app.post('/api/admin/upload', requireAdmin, upload.single('file'), (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Berkas gambar tidak ditemukan.' });
      return;
    }

    const ext = detectImageExtension(file.buffer, file.mimetype);
    if (!ext) {
      res.status(400).json({ error: 'Format file tidak didukung. Gunakan JPEG, PNG, WebP, atau GIF maksimal 5 MB.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(uploadDir, filename);
    if (!targetPath.startsWith(uploadDir + path.sep)) {
      res.status(400).json({ error: 'Path file tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, file.buffer);
    res.json({ url: `/uploads/app-media/${filename}` });
  });

  // =========================================================================
  // VITE / PRODUCTION STATIC SERVING
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AppLapak server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

// Tambahkan di bagian paling bawah server.ts:
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server berjalan di port ${PORT}`);
  });
}

export default app;
