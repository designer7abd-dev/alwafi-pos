export type NavTab = 'dashboard' | 'pos' | 'inventory' | 'debts' | 'reports' | 'settings';
export type SafeType = 'cash_syp' | 'cash_usd' | 'sham_cash' | 'debt';
export type SubscriptionPlan = 'trial' | 'basic' | 'vip';
export type BillingCycle = 'monthly' | 'yearly';

export interface Product {
  id: string;
  name: string;
  barcode: string;
  category: string;
  costUsd: number;
  priceUsd: number;
  stock: number;
  minStock: number;
  unit: string;
  supplier: string;
  expiryDate?: string;
  quickTap?: boolean;
}

export interface CartItem {
  product: Product;
  qty: number;
}

export interface HeldCart {
  id: string;
  label: string;
  time: string;
  items: CartItem[];
}

export interface SafeTransaction {
  id: string;
  safe: SafeType;
  amountSyp: number;
  amountUsd: number;
  title: string;
  subtitle?: string;
  timestamp: string;
  createdAt?: string;
  type: 'in' | 'out';
  reference?: string;
  realizedProfitUsd?: number; // الربح المحقق عند تحصيل دفعة دين
}

export interface Invoice {
  id: string;
  timestamp: string;
  createdAt?: string;
  items: { productId: string; name: string; qty: number; priceUsd: number }[];
  totalUsd: number;
  totalSyp: number;
  profitUsd: number;
  realizedProfitUsd?: number; // الربح المقبوض فوراً من الكاش وشام كاش
  pendingProfitUsd?: number;  // الربح المعلّق بانتظار سداد الدين
  paidCashSyp: number;
  paidCashUsd: number;
  paidShamCashSyp: number;
  paidDebtSyp: number;
  customerName?: string;
}

export interface DebtLedgerEntry {
  id: string;
  date: string;
  note: string;
  amountSyp: number;
  kind: 'charge' | 'payment';
  via?: 'cash_syp' | 'sham_cash';
}

export interface DebtParty {
  id: string;
  name: string;
  phone: string;
  role: 'customer' | 'supplier';
  balanceSyp: number;
  pendingProfitUsd?: number; // الربح المعلّق داخل رصيد هذا الزبون
  lockedUsd?: number;
  creditLimitSyp: number;
  history: DebtLedgerEntry[];
}

export interface StockAdjustment {
  id: string;
  productName: string;
  diff: number;
  reason: 'audit' | 'damaged' | 'personal';
  valueUsd: number;
  timestamp: string;
  createdAt?: string;
}

export interface CloudShopRecord {
  id: string;
  owner_id: string;
  owner_email: string;
  shop_name: string;
  owner_name: string;
  phone: string;
  plan: SubscriptionPlan;
  billing_cycle: BillingCycle;
  expires_at: string;
  trust_unlock_until: string | null;
  is_suspended: boolean;
  created_at: string;
  last_sync_at: string;
}

export interface ShopSettings {
  shopName: string;
  ownerName: string;
  phone: string;
  exchangeRate: number;
  shopShamCashId: string;
  shopShamCashQr: string | null;
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
  expiresAt: string;
  trustUnlockUntil: string | null;
  isSuspended: boolean;
  lastCloudSync?: string;
}