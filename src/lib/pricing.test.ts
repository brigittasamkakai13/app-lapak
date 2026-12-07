import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRupiah,
  getDiscountPercent,
  getEffectivePrice,
  calculateCheckoutTotals,
} from './pricing';
import type { PromoCode } from '../types/app';

test('formatRupiah formats Indonesian currency cleanly', () => {
  assert.equal(formatRupiah(149000), 'Rp 149.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('getDiscountPercent and getEffectivePrice handle promo prices', () => {
  assert.equal(getDiscountPercent(200000, 150000), 25);
  assert.equal(getDiscountPercent(200000, null), 0);
  assert.equal(getEffectivePrice({ price: 200000, discount_price: 150000 }), 150000);
  assert.equal(getEffectivePrice({ price: 200000, discount_price: null }), 200000);
});

test('calculateCheckoutTotals applies percentage and fixed promo codes accurately', () => {
  const app = { price: 200000, discount_price: 150000 };
  const pctPromo: PromoCode = {
    id: 'p1',
    code: 'MANIS20',
    discount_type: 'percentage',
    discount_value: 20,
    max_uses: 100,
    used_count: 2,
    valid_until: null,
    is_active: true,
  };
  const resPct = calculateCheckoutTotals(app, pctPromo);
  assert.equal(resPct.subtotal, 150000);
  assert.equal(resPct.discountAmount, 30000);
  assert.equal(resPct.total, 120000);
  assert.equal(resPct.promoValid, true);

  const fixedPromo: PromoCode = {
    id: 'p2',
    code: 'VELVET10K',
    discount_type: 'fixed',
    discount_value: 10000,
    max_uses: 100,
    used_count: 5,
    valid_until: null,
    is_active: true,
  };
  const resFixed = calculateCheckoutTotals(app, fixedPromo);
  assert.equal(resFixed.discountAmount, 10000);
  assert.equal(resFixed.total, 140000);
  assert.equal(resFixed.promoValid, true);
});

test('calculateCheckoutTotals rejects expired or exhausted promo codes', () => {
  const app = { price: 100000, discount_price: null };
  const expiredPromo: PromoCode = {
    id: 'p3',
    code: 'EXPIRED',
    discount_type: 'percentage',
    discount_value: 50,
    max_uses: 10,
    used_count: 1,
    valid_until: '2020-01-01T00:00:00.000Z',
    is_active: true,
  };
  const res = calculateCheckoutTotals(app, expiredPromo, new Date('2026-06-01T00:00:00.000Z'));
  assert.equal(res.promoValid, false);
  assert.equal(res.total, 100000);
});
