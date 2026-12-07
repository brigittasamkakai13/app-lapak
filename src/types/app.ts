export type BillingType = 'one_time' | 'monthly' | 'yearly';
export type AppType = 'hosted_web' | 'external_gated';
export type OrderStatus = 'pending' | 'paid' | 'expired' | 'failed' | 'refunded';
export type LicenseStatus = 'active' | 'expired' | 'revoked';
export type PaymentMethod = 'qris' | 'gopay' | 'dana_ovo' | 'va_bank';

export interface DemoLimits {
  mode: 'feature_gated' | 'session_limited' | 'time_limited';
  max_trial_sessions: number;
  preview_duration_seconds: number;
  locked_features: string[];
  demo_banner_text: string;
}

export interface FeatureComparisonRow {
  feature: string;
  demo_value: string;
  full_value: string;
}

export interface AppChangelog {
  id: string;
  app_id: string;
  version: string;
  release_notes: string;
  released_at: string;
}

export interface ReviewItem {
  id: string;
  app_id: string;
  user_id: string;
  author_name: string;
  rating: number;
  comment: string;
  verified_buyer: boolean;
  created_at: string;
}

export interface AppProduct {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  thumbnail_url: string;
  screenshots: string[];
  app_type: AppType;
  app_entry_url: string;
  demo_limits: DemoLimits;
  feature_comparison: FeatureComparisonRow[];
  price: number;
  discount_price: number | null;
  billing_type: BillingType;
  version: string;
  is_published: boolean;
  total_sales: number;
  average_rating: number;
  created_at: string;
  updated_at: string;
}

export interface PromoCode {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_uses: number;
  used_count: number;
  valid_until: string | null;
  is_active: boolean;
}

export interface OrderRecord {
  id: string;
  invoice_number: string;
  user_id: string;
  buyer_name: string;
  buyer_email: string;
  app_id: string;
  app_title?: string;
  app_slug?: string;
  app_thumbnail?: string;
  promo_code_id: string | null;
  amount_subtotal: number;
  discount_amount: number;
  amount_total: number;
  payment_method: PaymentMethod;
  payment_gateway_ref: string | null;
  payment_url: string | null;
  status: OrderStatus;
  paid_at: string | null;
  created_at: string;
}

export interface UserLicense {
  id: string;
  user_id: string;
  app_id: string;
  order_id: string;
  license_key: string;
  status: LicenseStatus;
  expires_at: string | null;
  activated_at: string;
  app?: AppProduct;
}

export interface LaunchResponse {
  launch_token: string;
  mode: 'demo' | 'full';
  is_full: boolean;
  app: AppProduct;
  license_key?: string;
  expires_at?: string | null;
}

export interface VerifyTokenResponse {
  valid: boolean;
  isFull: boolean;
  mode: 'demo' | 'full';
  appSlug: string;
  lockedFeatures: string[];
  expiresAt?: string | null;
}
