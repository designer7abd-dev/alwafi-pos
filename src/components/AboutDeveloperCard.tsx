import { useState } from 'react';
import {
  ArrowsClockwise,
  Code,
  Copy,
  PhoneCall,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { APP_VERSION, checkAndApplyOtaUpdate } from '../lib/otaUpdater';

const DEV_NAME = 'م. عبدالرحمن عبود';
const DEV_PHONE = '0994390221';
const DEV_WHATSAPP = '963994390221';

export function AboutDeveloperCard({ onToast }: { onToast: (msg: string) => void }) {
  const [checking, setChecking] = useState(false);

  const handleCheckUpdate = async () => {
    setChecking(true);
    const res = await checkAndApplyOtaUpdate();
    setChecking(false);
    onToast(res.msg);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
            <Code size={22} weight="bold" />
          </div>
          <div>
            <h3 className="font-extrabold text-base">عن تطبيق «الوافي» والدعم الفني</h3>
            <p className="text-xs text-slate-400">
              برمجة وتطوير: <strong className="text-slate-700 dark:text-slate-200">{DEV_NAME}</strong> • الإصدار{' '}
              <span dir="ltr" className="font-bold">v{APP_VERSION}</span>
            </p>
          </div>
        </div>

        <button
          disabled={checking}
          onClick={handleCheckUpdate}
          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <ArrowsClockwise size={15} className={checking ? 'animate-spin text-emerald-500' : 'text-emerald-600'} />
          {checking ? 'جاري الفحص...' : 'التحقق من التحديثات'}
        </button>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
            للدعم الفني، شراء أكواد الاشتراك، أو استعادة كلمة المرور:
          </div>
          <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-1" dir="ltr">
            {DEV_PHONE}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`https://wa.me/${DEV_WHATSAPP}?text=${encodeURIComponent('مرحباً م. عبدالرحمن، أتواصل معك بخصوص تطبيق الوافي')}`}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <WhatsappLogo size={17} weight="fill" /> واتساب مباشر
          </a>

          <a
            href={`tel:${DEV_PHONE}`}
            className="px-3.5 py-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center gap-1.5"
          >
            <PhoneCall size={16} weight="duotone" /> اتصال
          </a>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(DEV_PHONE);
              onToast(`تم نسخ رقم التواصل: ${DEV_PHONE}`);
            }}
            className="p-2.5 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            title="نسخ الرقم"
          >
            <Copy size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}