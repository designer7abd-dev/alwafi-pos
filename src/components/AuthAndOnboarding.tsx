import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  LockKey,
  Phone,
  ShieldStar,
  Storefront,
  User,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { phoneToInternalEmail, supabase } from '../lib/supabase';
import type { CloudShopRecord } from '../types';
import { AlWafiLogo } from './WafiIcons';

export function AuthAndOnboarding({
  onShopReady,
  onAdminLoginSuccess,
}: {
  onShopReady: (userId: string, shop: CloudShopRecord) => void;
  onAdminLoginSuccess: () => void;
}) {
  const [mode, setMode] = useState<'register' | 'login' | 'admin'>('register');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      if (mode === 'admin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: adminEmail.trim(),
          password,
        });
        if (error || !data.user) throw new Error(error?.message || 'بيانات الإدارة غير صحيحة');

        const { data: isAdmin } = await supabase.rpc('is_wafi_admin');
        if (!isAdmin) {
          await supabase.auth.signOut();
          throw new Error('هذا الحساب غير مصرح له بدخول لوحة الإدارة');
        }
        onAdminLoginSuccess();
        return;
      }

      const cleanDigits = phone.replace(/\D/g, '');
      if (cleanDigits.length < 8) {
        throw new Error('أدخل رقم جوال صحيح (8 أرقام على الأقل)');
      }
      if (password.length < 6) {
        throw new Error('كلمة السر يجب أن تكون 6 أحرف أو أرقام على الأقل');
      }

      const internalEmail = phoneToInternalEmail(cleanDigits);

      if (mode === 'register') {
        if (!shopName.trim() || !ownerName.trim()) {
          throw new Error('أدخل اسم الماركت واسمك الكريم');
        }
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: internalEmail,
          password,
        });
        if (signUpErr) {
          if (signUpErr.message.includes('already registered')) {
            throw new Error('رقم الجوال مسجل مسبقاً — انتقل لتبويب "لدي حساب"');
          }
          throw new Error(signUpErr.message);
        }
        if (!signUpData.user) throw new Error('تعذر إنشاء الحساب');

        const { data: shopData, error: shopErr } = await supabase.rpc('create_my_shop', {
          p_shop_name: shopName.trim(),
          p_owner_name: ownerName.trim(),
          p_phone: cleanDigits,
        });
        if (shopErr || !shopData) throw new Error(shopErr?.message || 'تعذر تأسيس بيانات المحل');

        onShopReady(signUpData.user.id, shopData as CloudShopRecord);
      } else {
        const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password,
        });
        if (loginErr || !loginData.user) {
          throw new Error('رقم الجوال أو كلمة السر غير صحيحة');
        }

        const { data: existingShop } = await supabase
          .from('shops')
          .select('*')
          .eq('owner_id', loginData.user.id)
          .maybeSingle();

        if (!existingShop) {
          const { data: created } = await supabase.rpc('create_my_shop', {
            p_shop_name: 'محلي',
            p_owner_name: 'المالك',
            p_phone: cleanDigits,
          });
          onShopReady(loginData.user.id, created as CloudShopRecord);
        } else {
          onShopReady(loginData.user.id, existingShop as CloudShopRecord);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#F6F8FB] via-emerald-50/40 to-indigo-50/40 dark:from-[#070B14] dark:via-[#0A1324] dark:to-[#071C1B]">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-7 shadow-2xl space-y-5"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <AlWafiLogo size={64} animated />
          </div>
          <h1 className="text-2xl font-extrabold">أهلاً بك في «الوافي»</h1>
          <p className="text-xs text-slate-500">
            {mode === 'register' && 'أسّس محلك الآن واحصل على 7 أيام مجانية كاملة + نسخ سحابي يحفظ تعبك'}
            {mode === 'login' && 'سجّل دخول برقم جوالك لاستعادة محلك وبياناتك فوراً'}
            {mode === 'admin' && 'بوابة الإدارة المركزية للمشروع'}
          </p>
        </div>

        {mode !== 'admin' && (
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => { setMode('register'); setErrorMsg(null); }}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'register' ? 'bg-emerald-600 text-white shadow' : 'text-slate-500'
              }`}
            >
              تأسيس محل جديد
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setErrorMsg(null); }}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'login' ? 'bg-emerald-600 text-white shadow' : 'text-slate-500'
              }`}
            >
              لدي حساب (استعادة)
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div className="relative">
                <Storefront size={18} weight="duotone" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="اسم الماركت أو المحل*"
                  className="w-full pr-11 pl-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="relative">
                <User size={18} weight="duotone" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="اسم صاحب المحل*"
                  className="w-full pr-11 pl-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </>
          )}

          {mode !== 'admin' ? (
            <div className="relative">
              <Phone size={18} weight="duotone" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="رقم الجوال (مثلاً 0933123456)*"
                dir="ltr"
                className="w-full pr-11 pl-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-left focus:border-emerald-500 focus:outline-none"
              />
            </div>
          ) : (
            <div className="relative">
              <ShieldStar size={18} weight="duotone" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-indigo-500" />
              <input
                required
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="البريد الإلكتروني للمدير"
                dir="ltr"
                className="w-full pr-11 pl-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-left focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="relative">
            <LockKey size={18} weight="duotone" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة السر (6 خانات أو أكثر)*"
              dir="ltr"
              className="w-full pr-11 pl-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-left focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          <button
            disabled={loading}
            type="submit"
            className={`w-full py-3.5 rounded-2xl text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 ${
              mode === 'admin'
                ? 'bg-gradient-to-l from-indigo-600 to-purple-600 shadow-indigo-600/25'
                : 'bg-gradient-to-l from-emerald-600 to-teal-500 shadow-emerald-600/25'
            }`}
          >
            {loading
              ? 'جاري الاتصال الآمن...'
              : mode === 'register'
              ? 'ابدأ الآن (7 أيام مجانية)'
              : mode === 'login'
              ? 'دخول واستعادة بيانات المحل'
              : 'دخول لوحة الإدارة'}
            <ArrowLeft size={16} weight="bold" />
          </button>
        </form>

        {/* شريط التواصل والدعم + توقيع المبرمج */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-[11px] text-slate-400">
          <div className="flex items-center justify-between gap-2">
            <a
              href={`https://wa.me/963994390221?text=${encodeURIComponent('مرحباً م. عبدالرحمن، نسيت بيانات الدخول لتطبيق الوافي')}`}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <WhatsappLogo size={15} weight="fill" /> نسيت كلمة السر؟ تواصل للدعم
            </a>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'admin' ? 'register' : 'admin');
                setErrorMsg(null);
              }}
              className="font-bold text-indigo-500 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <ShieldStar size={14} weight="duotone" />
              {mode === 'admin' ? 'عودة للمحلات' : 'دخول الإدارة'}
            </button>
          </div>

          <div className="text-center text-[10.5px] text-slate-400 pt-1">
            تطوير: <strong className="text-slate-600 dark:text-slate-300">م. عبدالرحمن عبود</strong> • للتواصل:{' '}
            <a href="tel:0994390221" dir="ltr" className="font-bold text-emerald-600 dark:text-emerald-400">
              0994390221
            </a>
          </div>
        </div>
      </motion.div>
    </div>
  );
}