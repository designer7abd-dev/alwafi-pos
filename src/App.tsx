import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowsClockwise,
  ChartBar,
  CheckCircle,
  CloudArrowUp,
  CloudCheck,
  CloudSlash,
  GearSix,
  House,
  LockSimple,
  Moon,
  Notebook,
  Package,
  ShoppingCart,
  SignOut,
  Sun,
} from '@phosphor-icons/react';
import type { CloudShopRecord, NavTab } from './types';
import { supabase } from './lib/supabase';
import { initOtaUpdater } from './lib/otaUpdater';
import { useWafiStore } from './store/useWafiStore';
import { AlWafiLogo, PrivacyEyeIcon, VipCrownIcon } from './components/WafiIcons';
import { PosView } from './components/PosAndPayment';
import { DashboardView, InventoryView, SettingsView } from './components/ModulesViews';
import { DebtsView } from './components/DebtsView';
import { ReportsView } from './components/ReportsView';
import { AboutDeveloperCard } from './components/AboutDeveloperCard';
import { AuthAndOnboarding } from './components/AuthAndOnboarding';
import { AdminPanel } from './components/AdminPanel';

const CACHED_SESSION_KEY = 'alwafi_saved_identity_v1';

interface CachedIdentity {
  userId: string;
  isAdmin: boolean;
  shop: CloudShopRecord | null;
}

function readCachedIdentity(): CachedIdentity | null {
  try {
    const raw = localStorage.getItem(CACHED_SESSION_KEY);
    return raw ? (JSON.parse(raw) as CachedIdentity) : null;
  } catch {
    return null;
  }
}

function writeCachedIdentity(data: CachedIdentity | null) {
  try {
    if (!data) localStorage.removeItem(CACHED_SESSION_KEY);
    else localStorage.setItem(CACHED_SESSION_KEY, JSON.stringify(data));
  } catch {
    // تجاهل
  }
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof House }[] = [
  { id: 'dashboard', label: 'النبض', icon: House },
  { id: 'pos', label: 'الكاشير', icon: ShoppingCart },
  { id: 'inventory', label: 'المستودع', icon: Package },
  { id: 'debts', label: 'الديون', icon: Notebook },
  { id: 'reports', label: 'التقارير', icon: ChartBar },
  { id: 'settings', label: 'المحل', icon: GearSix },
];

function ShopWorkspace({
  userId,
  cloudShop,
  dark,
  onToggleDark,
  onLogout,
}: {
  userId: string;
  cloudShop: CloudShopRecord;
  dark: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}) {
  const store = useWafiStore(userId, cloudShop);
  const [tab, setTab] = useState<NavTab>('dashboard');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const locked = !store.isSubscriptionActive;
  const activeTab: NavTab = locked ? 'settings' : tab;

  return (
    <div className="min-h-screen pb-24 lg:pb-8 transition-colors duration-300">
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#070B14]/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlWafiLogo size={42} />
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-extrabold leading-none">الوافي</h1>
                {store.state.settings.plan === 'vip' && <VipCrownIcon size={16} />}
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold">
                  {store.daysRemaining} يوم
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{store.state.settings.shopName}</span>
                <span className="text-[10px] inline-flex items-center gap-1 text-slate-400">
                  {store.syncStatus === 'syncing' && <><CloudArrowUp size={13} className="text-indigo-500 animate-pulse" /> مزامنة...</>}
                  {store.syncStatus === 'synced' && <><CloudCheck size={13} className="text-emerald-500" /> محفوظ سحابياً</>}
                  {store.syncStatus === 'offline' && <><CloudSlash size={13} className="text-amber-500" /> أوفلاين</>}
                </span>
              </div>
            </div>
          </div>

          {!locked && (
            <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-800">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badgeCount = item.id === 'inventory' ? store.lowStockProducts.length : 0;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`relative px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktopNavPill"
                        className="absolute inset-0 bg-gradient-to-l from-emerald-600 to-teal-500 rounded-xl shadow-md shadow-emerald-600/20"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Icon size={17} weight={active ? 'fill' : 'duotone'} />
                      {item.label}
                      {badgeCount > 0 && (
                        <span className={`text-[10px] px-1.5 rounded-full ${active ? 'bg-white/25 text-white' : 'bg-amber-500 text-white'}`}>
                          {badgeCount}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2">
            {!locked && (
              <>
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  <ArrowsClockwise size={15} weight="bold" className="text-emerald-500" />
                  <span className="text-[11px] text-slate-400 hidden sm:inline">الصرف:</span>
                  <input
                    type="number"
                    value={store.state.settings.exchangeRate}
                    onChange={(e) => store.updateSettings({ exchangeRate: Number(e.target.value) || 0 })}
                    className="w-14 bg-transparent text-xs font-extrabold text-emerald-600 dark:text-emerald-400 focus:outline-none text-left"
                    dir="ltr"
                  />
                </div>

                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setPrivacyMode(!privacyMode);
                    showToast(!privacyMode ? 'تم تفعيل عين الخصوصية — أرباحك محمية' : 'تم إظهار الأرقام');
                  }}
                  title="عين الخصوصية"
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                    privacyMode ? 'bg-amber-500/20 border-amber-500/50 text-amber-600 dark:text-amber-400' : 'bg-slate-100 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <PrivacyEyeIcon hidden={privacyMode} size={19} />
                </motion.button>
              </>
            )}

            <motion.button whileTap={{ scale: 0.9 }} onClick={onToggleDark} title="الوضع النهاري / الليلي" className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-amber-300 cursor-pointer">
              {dark ? <Sun size={19} weight="duotone" /> : <Moon size={19} weight="duotone" />}
            </motion.button>

            <motion.button whileTap={{ scale: 0.9 }} onClick={onLogout} title="تسجيل خروج" className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 border border-rose-500/20 cursor-pointer">
              <SignOut size={19} weight="duotone" />
            </motion.button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {locked && (
          <div className="mb-6 p-5 rounded-3xl bg-rose-500/10 border-2 border-rose-500/35 flex items-center gap-3 text-rose-700 dark:text-rose-300">
            <LockSimple size={28} weight="duotone" className="shrink-0" />
            <div>
              <h2 className="font-extrabold text-sm">
                {store.state.settings.isSuspended ? 'تم إيقاف الحساب مؤقتاً من الإدارة' : 'انتهت الفترة التجريبية أو الاشتراك الحالي'}
              </h2>
              <p className="text-xs opacity-90 mt-0.5">بياناتك محفوظة بأمان تام — جدّد اشتراكك بالأسفل عبر شام كاش أو بكود شحن للعودة فوراً.</p>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            {activeTab === 'dashboard' && (
              <DashboardView
                safeTotals={store.safeTotals}
                transactions={store.state.transactions}
                lowStockProducts={store.lowStockProducts}
                expiringProducts={store.expiringProducts}
                settings={store.state.settings}
                privacyMode={privacyMode}
                hasProducts={store.state.products.length > 0}
                onLoadDemo={store.loadDemoSamples}
                onClearDemo={store.clearDemoSamples}
                onNavigate={(t) => setTab(t)}
                onToast={showToast}
              />
            )}

            {activeTab === 'pos' && (
              <PosView
                products={store.state.products}
                customers={store.state.debts.filter((d) => d.role === 'customer')}
                heldCarts={store.state.heldCarts}
                settings={store.state.settings}
                privacyMode={privacyMode}
                onCompleteSale={store.completeSale}
                onQuickAddCustomer={(name, phone) =>
                  store.addDebtParty({ name, phone, role: 'customer', balanceSyp: 0, creditLimitSyp: 3000 })
                }
                onHoldCart={store.holdCart}
                onPopHeldCart={store.popHeldCart}
                onToast={showToast}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryView
                products={store.state.products}
                lowStockProducts={store.lowStockProducts}
                adjustments={store.state.adjustments}
                rate={store.rate}
                onAddProduct={store.addProduct}
                onAdjustStock={store.adjustStock}
                onToast={showToast}
              />
            )}

            {activeTab === 'debts' && (
              <DebtsView
                debts={store.state.debts}
                rate={store.rate}
                onAddParty={store.addDebtParty}
                onPayDebt={store.payDebt}
                onAddManualDebt={store.addManualDebt}
                onToast={showToast}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                invoices={store.state.invoices}
                transactions={store.state.transactions}
                products={store.state.products}
                debts={store.state.debts}
                adjustments={store.state.adjustments}
                rate={store.rate}
                privacyMode={privacyMode}
              />
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6">
                <SettingsView
                  settings={store.state.settings}
                  daysRemaining={store.daysRemaining}
                  syncStatus={store.syncStatus}
                  onSyncNow={store.pushBackupNow}
                  onUpdateSettings={store.updateSettings}
                  onSubmitShamRequest={store.submitShamCashRequest}
                  onRedeemCode={store.redeemCode}
                  onToast={showToast}
                />
                <AboutDeveloperCard onToast={showToast} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {!locked && (
        <nav className="lg:hidden fixed bottom-3 inset-x-2 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl p-1.5 shadow-2xl grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`relative py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold cursor-pointer ${
                  active ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileNavPill"
                    className="absolute inset-0 bg-gradient-to-t from-emerald-600 to-teal-500 rounded-2xl"
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  />
                )}
                <Icon size={19} weight={active ? 'fill' : 'duotone'} className="relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 dark:bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-2 whitespace-nowrap"
          >
            <CheckCircle size={18} weight="fill" className="text-emerald-400 dark:text-white" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  const initialCached = readCachedIdentity();

  // إذا كان هناك دخول محفوظ مسبقاً، نفتح مباشرة بدون شاشة انتظار أو إعادة تسجيل دخول
  const [booting, setBooting] = useState(!initialCached);
  const [dark, setDark] = useState(false);
  const [isAdmin, setIsAdmin] = useState(Boolean(initialCached?.isAdmin));
  const [userId, setUserId] = useState<string | null>(initialCached?.userId || null);
  const [cloudShop, setCloudShop] = useState<CloudShopRecord | null>(initialCached?.shop || null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    initOtaUpdater();
  }, []);

  const syncSessionInBackground = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session;

      if (!session?.user) {
        // إذا كان أوفلاين ولدينا هوية محفوظة مسبقاً، نبقي المستخدم داخل محله ولا نطرده!
        if (!navigator.onLine && readCachedIdentity()) return;
        return;
      }

      const { data: adminFlag, error: adminErr } = await supabase.rpc('is_wafi_admin');
      if (!adminErr && adminFlag) {
        setIsAdmin(true);
        setUserId(session.user.id);
        writeCachedIdentity({ userId: session.user.id, isAdmin: true, shop: null });
        return;
      }

      const { data: shopRow } = await supabase
        .from('shops')
        .select('*')
        .eq('owner_id', session.user.id)
        .maybeSingle();

      if (shopRow) {
        const shop = shopRow as CloudShopRecord;
        setUserId(session.user.id);
        setCloudShop(shop);
        setIsAdmin(false);
        writeCachedIdentity({ userId: session.user.id, isAdmin: false, shop });
      }
    } finally {
      setTimeout(() => setBooting(false), 450);
    }
  }, []);

  useEffect(() => {
    syncSessionInBackground();
  }, [syncSessionInBackground]);

  const handleLogout = async () => {
    writeCachedIdentity(null);
    await supabase.auth.signOut();
    setIsAdmin(false);
    setUserId(null);
    setCloudShop(null);
  };

  if (booting) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-[#070B14] via-[#0B1526] to-[#062825] flex flex-col items-center justify-center text-white gap-4">
        <AlWafiLogo size={84} animated />
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">الوافي</h1>
          <p className="text-xs text-emerald-300/90 mt-1">وافي بالكيل.. وافي بالحساب</p>
          <p className="text-[10px] text-slate-400 mt-4">م. عبدالرحمن عبود</p>
        </div>
      </div>
    );
  }

  if (isAdmin) return <AdminPanel onLogout={handleLogout} />;

  if (!userId || !cloudShop) {
    return (
      <AuthAndOnboarding
        onShopReady={(uid, shop) => {
          setUserId(uid);
          setCloudShop(shop);
          setIsAdmin(false);
          writeCachedIdentity({ userId: uid, isAdmin: false, shop });
        }}
        onAdminLoginSuccess={async () => {
          const { data } = await supabase.auth.getSession();
          const uid = data.session?.user?.id || 'admin';
          setUserId(uid);
          setIsAdmin(true);
          writeCachedIdentity({ userId: uid, isAdmin: true, shop: null });
        }}
      />
    );
  }

  return (
    <ShopWorkspace
      key={userId}
      userId={userId}
      cloudShop={cloudShop}
      dark={dark}
      onToggleDark={() => setDark((d) => !d)}
      onLogout={handleLogout}
    />
  );
}