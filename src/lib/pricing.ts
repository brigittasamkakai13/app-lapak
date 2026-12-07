import type { AppProduct, BillingType, PromoCode } from '../types/app';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return 'Rp ' + safe.toLocaleString('id-ID');
}

export function getDiscountPercent(price: number, discountPrice: number | null): number {
  if (!discountPrice || discountPrice <= 0 || discountPrice >= price || price <= 0) {
    return 0;
  }
  return Math.round(((price - discountPrice) / price) * 100);
}

export function getEffectivePrice(app: Pick<AppProduct, 'price' | 'discount_price'>): number {
  if (app.discount_price !== null && app.discount_price > 0 && app.discount_price < app.price) {
    return app.discount_price;
  }
  return app.price;
}

export function getBillingLabel(billingType: BillingType): string {
  switch (billingType) {
    case 'one_time':
      return 'Akses Selamanya';
    case 'monthly':
      return 'Langganan Bulanan';
    case 'yearly':
      return 'Langganan Tahunan';
  }
}

export interface CheckoutCalculation {
  subtotal: number;
  discountAmount: number;
  total: number;
  promoValid: boolean;
  promoMessage?: string;
}

export function calculateCheckoutTotals(
  app: Pick<AppProduct, 'price' | 'discount_price'>,
  promo: PromoCode | null | undefined,
  now: Date = new Date()
): CheckoutCalculation {
  const subtotal = getEffectivePrice(app);

  if (!promo) {
    return {
      subtotal,
      discountAmount: 0,
      total: subtotal,
      promoValid: false,
    };
  }

  if (!promo.is_active) {
    return {
      subtotal,
      discountAmount: 0,
      total: subtotal,
      promoValid: false,
      promoMessage: 'Kode promo sudah tidak aktif.',
    };
  }

  if (promo.valid_until && new Date(promo.valid_until).getTime() < now.getTime()) {
    return {
      subtotal,
      discountAmount: 0,
      total: subtotal,
      promoValid: false,
      promoMessage: 'Masa berlaku kode promo telah berakhir.',
    };
  }

  if (promo.used_count >= promo.max_uses) {
    return {
      subtotal,
      discountAmount: 0,
      total: subtotal,
      promoValid: false,
      promoMessage: 'Kuota penggunaan kode promo sudah habis.',
    };
  }

  let discountAmount = 0;
  if (promo.discount_type === 'percentage') {
    discountAmount = Math.round((subtotal * promo.discount_value) / 100);
  } else {
    discountAmount = Math.round(promo.discount_value);
  }

  discountAmount = Math.min(subtotal, Math.max(0, discountAmount));
  const total = Math.max(0, subtotal - discountAmount);

  return {
    subtotal,
    discountAmount,
    total,
    promoValid: true,
    promoMessage: `Kode promo ${promo.code} berhasil diterapkan.`,
  };
}
