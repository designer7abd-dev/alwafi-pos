import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

// عند كل تحديث جديد مستقبلاً: غيّر هذا الرقم فقط (مثلاً 1.0.1 ثم 1.0.2)
export const APP_VERSION = '1.0.3';

interface OtaManifest {
  version: string;
  url: string;
  notes?: string;
}

function isNewerVersion(remote: string, local: string): boolean {
  const r = remote.split('.').map((n) => Number(n) || 0);
  const l = local.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    const rv = r[i] || 0;
    const lv = l[i] || 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

/* يُستدعى تلقائياً عند فتح التطبيق: يثبت النسخة الحالية ويسحب أي تحديث بالخلفية بصمت */
export async function initOtaUpdater(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // تجاهل إذا لم يكن على جهاز أندرويد
  }

  const manifestUrl = import.meta.env.VITE_OTA_MANIFEST_URL as string | undefined;
  if (!manifestUrl || !navigator.onLine) return;

  try {
    const res = await fetch(`${manifestUrl}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const manifest = (await res.json()) as OtaManifest;
    if (!manifest?.version || !manifest?.url) return;

    const currentInfo = await CapacitorUpdater.current();
    const currentVer =
      currentInfo.bundle.version && currentInfo.bundle.version !== 'builtin'
        ? currentInfo.bundle.version
        : APP_VERSION;

    if (isNewerVersion(manifest.version, currentVer)) {
      const downloaded = await CapacitorUpdater.download({
        url: manifest.url,
        version: manifest.version,
      });
      // يُطبّق التحديث تلقائياً في الفتحة القادمة للتطبيق حتى لا يُقاطع الكاشير أثناء البيع
      await CapacitorUpdater.next({ id: downloaded.id });
    }
  } catch {
    // في حال ضعف الإنترنت أو عدم توفره، يستمر التطبيق أوفلاين بدون أي إزعاج
  }
}

/* فحص وتطبيق التحديث يدوياً من صفحة "المحل" */
export async function checkAndApplyOtaUpdate(): Promise<{ ok: boolean; msg: string }> {
  if (!Capacitor.isNativePlatform()) {
    return { ok: true, msg: `أنت تستخدم النسخة الحالية (${APP_VERSION}) عبر المتصفح` };
  }

  const manifestUrl = import.meta.env.VITE_OTA_MANIFEST_URL as string | undefined;
  if (!manifestUrl) {
    return { ok: true, msg: `نسختك الحالية (${APP_VERSION}) هي الأحدث حالياً` };
  }
  if (!navigator.onLine) {
    return { ok: false, msg: 'لا يوجد اتصال بالإنترنت للتحقق من التحديثات' };
  }

  try {
    const res = await fetch(`${manifestUrl}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { ok: false, msg: 'تعذر الاتصال بسيرفر التحديثات حالياً' };
    const manifest = (await res.json()) as OtaManifest;

    const currentInfo = await CapacitorUpdater.current();
    const currentVer =
      currentInfo.bundle.version && currentInfo.bundle.version !== 'builtin'
        ? currentInfo.bundle.version
        : APP_VERSION;

    if (!isNewerVersion(manifest.version, currentVer)) {
      return { ok: true, msg: `تطبيق «الوافي» محدّث لآخر إصدار (${currentVer})` };
    }

    const downloaded = await CapacitorUpdater.download({
      url: manifest.url,
      version: manifest.version,
    });
    await CapacitorUpdater.set({ id: downloaded.id });
    return { ok: true, msg: `تم التحديث بنجاح إلى الإصدار ${manifest.version}!` };
  } catch {
    return { ok: false, msg: 'حدث خطأ أثناء تحميل التحديث — حاول لاحقاً' };
  }
}