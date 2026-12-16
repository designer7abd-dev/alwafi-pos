import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Barcode, Camera, CheckCircle, WarningCircle, X } from '@phosphor-icons/react';

export interface ScanFeedback {
  ok: boolean;
  label: string;
}

function playScanBeep(success = true) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(success ? 1480 : 320, ctx.currentTime);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (success ? 0.12 : 0.24));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.12 : 0.24));
  } catch {
    // تجاهل إذا المتصفح منع الصوت
  }
}

export function BarcodeScannerModal({
  title = 'ماسح الباركود بالكاميرا',
  continuous = false,
  onScan,
  onClose,
}: {
  title?: string;
  continuous?: boolean;
  onScan: (code: string) => ScanFeedback | void;
  onClose: () => void;
}) {
  const readerId = useRef(`wafi-qr-${Math.random().toString(36).slice(2, 8)}`).current;
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  const [camError, setCamError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onScan, onClose]);

  useEffect(() => {
    let active = true;
    let running = false;

    const scanner = new Html5Qrcode(readerId, {
      formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.QR_CODE,
      ],
      verbose: false,
    });

    const handleDecoded = (decodedText: string) => {
      const code = decodedText.trim();
      const now = Date.now();
      // منع تكرار مسح نفس العلبة بالخطأ خلال 1.3 ثانية
      if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1300) {
        return;
      }
      lastScanRef.current = { code, time: now };

      navigator.vibrate?.(70);
      const res = onScanRef.current(code);
      const fb: ScanFeedback = res || { ok: true, label: `تم مسح الباركود: ${code}` };
      playScanBeep(fb.ok);
      setFeedback(fb);

      if (!continuous) {
        setTimeout(() => {
          if (active) onCloseRef.current();
        }, 280);
      }
    };

    const config = {
      fps: 12,
      qrbox: { width: 260, height: 150 },
      aspectRatio: 1.333,
    };

    async function startCamera() {
      try {
        await scanner.start({ facingMode: 'environment' }, config, handleDecoded, () => {});
        running = true;
        if (active) setStarting(false);
      } catch {
        // محاولة بديلة لكاميرا اللابتوب أو الكاميرا المتاحة
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras.length) {
            throw new Error('لم يتم العثور على كاميرا في هذا الجهاز');
          }
          await scanner.start(cameras[0].id, config, handleDecoded, () => {});
          running = true;
          if (active) setStarting(false);
        } catch (err) {
          if (active) {
            setStarting(false);
            const msg = err instanceof Error ? err.message : '';
            if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
              setCamError(
                'المتصفح يمنع تشغيل الكاميرا على رابط HTTP شبكي بدون شهادة أمان؛ ستعمل الكاميرا مباشرة عند فتح التطبيق على localhost أو بعد تحويله لتطبيق APK على الجوال.'
              );
            } else {
              setCamError(`تعذر فتح الكاميرا — تأكد من منح صلاحية الكاميرا للتطبيق. ${msg}`);
            }
          }
        }
      }
    }

    startCamera();

    return () => {
      active = false;
      if (running) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
      }
    };
  }, [readerId, continuous]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.94, y: 18 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 18 }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-md w-full space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <Camera size={20} weight="duotone" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm">{title}</h3>
              <p className="text-[11px] text-slate-400">
                {continuous
                  ? 'وضع المسح المتواصل — مرّر البضائع ورا بعض'
                  : 'وجّه الكاميرا نحو باركود المنتج'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* منطقة عرض الكاميرا */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 min-h-[250px] flex items-center justify-center">
          <div id={readerId} className="w-full" />

          {starting && !camError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-xs gap-2 bg-slate-950/80">
              <Barcode size={34} weight="duotone" className="text-emerald-400 animate-pulse" />
              <span>جاري تشغيل الكاميرا...</span>
            </div>
          )}

          {camError && (
            <div className="p-5 text-center space-y-2 text-rose-300 text-xs leading-relaxed">
              <WarningCircle size={36} weight="duotone" className="mx-auto text-rose-400" />
              <p className="font-bold">{camError}</p>
            </div>
          )}
        </div>

        {/* نتيجة آخر مسح بشكل حي */}
        {feedback && (
          <div
            className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 ${
              feedback.ok
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle size={18} weight="fill" className="shrink-0" />
            ) : (
              <WarningCircle size={18} weight="fill" className="shrink-0" />
            )}
            <span>{feedback.label}</span>
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full py-3 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
        >
          {continuous ? 'إنهاء المسح والعودة للسلة' : 'إغلاق الكاميرا'}
        </button>
      </motion.div>
    </motion.div>
  );
}