import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  Barcode,
  Camera,
  CheckCircle,
  Flashlight,
  WarningCircle,
  X,
} from '@phosphor-icons/react';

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
    osc.frequency.setValueAtTime(success ? 1560 : 310, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (success ? 0.11 : 0.24));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.11 : 0.24));
  } catch {
    // تجاهل
  }
}

export function BarcodeScannerModal({
  title = 'ماسح الباركود السريع',
  continuous = false,
  onScan,
  onClose,
}: {
  title?: string;
  continuous?: boolean;
  onScan: (code: string) => ScanFeedback | void;
  onClose: () => void;
}) {
  const isNative = Capacitor.isNativePlatform();
  const readerId = useRef(`wafi-qr-${Math.random().toString(36).slice(2, 8)}`).current;
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  const [camError, setCamError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [starting, setStarting] = useState(true);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onScan, onClose]);

  const toggleTorch = async () => {
    const next = !torchOn;
    try {
      if (isNative) {
        await BarcodeScanner.toggleTorch();
        setTorchOn(next);
        return;
      }
      const track = trackRef.current;
      if (!track) return;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // تجاهل
    }
  };

  useEffect(() => {
    let active = true;
    let webRunning = false;
    let webScanner: Html5Qrcode | null = null;

    const triggerCode = (raw: string) => {
      const code = raw.trim();
      if (!code) return;
      const now = Date.now();
      if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1300) return;
      lastScanRef.current = { code, time: now };

      navigator.vibrate?.(65);
      const res = onScanRef.current(code);
      const fb: ScanFeedback = res || { ok: true, label: `تم مسح الباركود: ${code}` };
      playScanBeep(fb.ok);
      setFeedback(fb);

      if (!continuous) {
        setTimeout(() => {
          if (active) onCloseRef.current();
        }, 200);
      }
    };

    const startNativeScanner = async () => {
      try {
        const perm = await BarcodeScanner.requestPermissions();
        if (perm.camera !== 'granted' && perm.camera !== 'limited') {
          if (active) {
            setStarting(false);
            setCamError('يرجى منح صلاحية الكاميرا للتطبيق من إعدادات الجوال.');
          }
          return;
        }

        // التأكد من جاهزية محرك ML Kit على الأندرويد (يشتغل أوفلاين بعد ذلك)
        try {
          const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
          if (!available) {
            await BarcodeScanner.installGoogleBarcodeScannerModule();
          }
        } catch {
          // تجاهل في حال عدم توفر متجر غوغل — المتابعة بـ scan المباشر
        }

        if (!active) return;

        if (!continuous) {
          // مسح سريع فوري عبر واجهة Google ML Kit الأصلية
          setStarting(false);
          const { barcodes } = await BarcodeScanner.scan({
            formats: [
              BarcodeFormat.Ean13,
              BarcodeFormat.Ean8,
              BarcodeFormat.UpcA,
              BarcodeFormat.UpcE,
              BarcodeFormat.Code128,
              BarcodeFormat.Code39,
              BarcodeFormat.Itf,
              BarcodeFormat.QrCode,
              BarcodeFormat.DataMatrix,
            ],
          });

          if (!active) return;
          if (barcodes.length > 0 && barcodes[0].rawValue) {
            triggerCode(barcodes[0].rawValue);
          } else {
            onCloseRef.current();
          }
          return;
        }

        // مسح متواصل (للكاشير)
        document.body.classList.add('barcode-scanner-active');
        try {
          const { available: hasTorch } = await BarcodeScanner.isTorchAvailable();
          if (active) setTorchSupported(hasTorch);
        } catch {
          // تجاهل
        }

        await BarcodeScanner.addListener('barcodesScanned', (event) => {
          if (event.barcodes.length > 0 && event.barcodes[0].rawValue) {
            triggerCode(event.barcodes[0].rawValue);
          }
        });

        await BarcodeScanner.startScan({
          formats: [
            BarcodeFormat.Ean13,
            BarcodeFormat.Ean8,
            BarcodeFormat.UpcA,
            BarcodeFormat.UpcE,
            BarcodeFormat.Code128,
            BarcodeFormat.Code39,
            BarcodeFormat.Itf,
            BarcodeFormat.QrCode,
            BarcodeFormat.DataMatrix,
          ],
        });

        if (active) setStarting(false);
      } catch (err) {
        if (active) {
          setStarting(false);
          const msg = err instanceof Error ? err.message : '';
          if (msg.toLowerCase().includes('cancel')) {
            onCloseRef.current();
            return;
          }
          setCamError(`تعذر تشغيل ماسح ML Kit: ${msg || 'تأكد من صلاحية الكاميرا'}`);
        }
      }
    };

    const startWebScanner = async () => {
      webScanner = new Html5Qrcode(readerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.ITF,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
        ],
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: false,
        },
        verbose: false,
      });

      try {
        await webScanner.start(
          { facingMode: 'environment' },
          {
            fps: 15,
            videoConstraints: {
              facingMode: 'environment',
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          (decodedText) => triggerCode(decodedText),
          () => {}
        );

        webRunning = true;
        if (!active) {
          webScanner.stop().then(() => webScanner?.clear()).catch(() => {});
          return;
        }
        setStarting(false);

        const videoEl = document.querySelector(`#${readerId} video`) as HTMLVideoElement | null;
        const stream = videoEl?.srcObject as MediaStream | null;
        const track = stream?.getVideoTracks?.()[0] || null;
        if (track) {
          trackRef.current = track;
          try {
            const caps = track.getCapabilities?.() as MediaTrackCapabilities & {
              torch?: boolean;
              focusMode?: string[];
            };
            if (caps?.torch) setTorchSupported(true);
            if (caps?.focusMode?.includes('continuous')) {
              await track.applyConstraints({
                advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
              });
            }
          } catch {
            // تجاهل
          }
        }
      } catch (err) {
        if (active) {
          setStarting(false);
          const msg = err instanceof Error ? err.message : '';
          setCamError(`تعذر تشغيل الكاميرا — تأكد من منح صلاحية الكاميرا. ${msg}`);
        }
      }
    };

    if (isNative) {
      startNativeScanner();
    } else {
      startWebScanner();
    }

    return () => {
      active = false;
      trackRef.current = null;
      if (isNative) {
        document.body.classList.remove('barcode-scanner-active');
        BarcodeScanner.removeAllListeners().catch(() => {});
        if (continuous) {
          BarcodeScanner.stopScan().catch(() => {});
        }
      } else if (webScanner && webRunning) {
        webScanner
          .stop()
          .then(() => webScanner?.clear())
          .catch(() => {});
      }
    };
  }, [isNative, readerId, continuous]);

  // عند استخدام المسح الفوري الأصلي بالأندرويد، واجهة الكاميرا الأصلية هي اللي بتظهر
  if (isNative && !continuous && !camError) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`fixed inset-0 z-[70] flex items-center justify-center p-4 ${
        isNative && continuous ? 'bg-transparent' : 'bg-slate-950/90 backdrop-blur-md'
      }`}
    >
      <motion.div
        initial={{ scale: 0.94, y: 18 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 18 }}
        className={`border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-md w-full space-y-4 shadow-2xl ${
          isNative && continuous ? 'bg-white/95 dark:bg-slate-900/95' : 'bg-white dark:bg-slate-900'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <Camera size={20} weight="duotone" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm">{title}</h3>
              <p className="text-[11px] text-slate-400">
                {continuous ? 'مسح صاروخي متواصل — وجّه الكاميرا على الباركود أو الـ QR' : 'يدعم الباركود العادي والـ QR'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-2 rounded-xl cursor-pointer transition-colors ${
                  torchOn
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
                title="تشغيل / إطفاء الفلاش"
              >
                <Flashlight size={18} weight={torchOn ? 'fill' : 'duotone'} />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-slate-950/20 h-64 flex items-center justify-center">
          {!isNative && (
            <div
              id={readerId}
              className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover"
            />
          )}

          {!starting && !camError && (
            <>
              <div className="pointer-events-none absolute inset-x-10 inset-y-8 border-2 border-emerald-400/70 rounded-2xl flex items-center justify-center">
                <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_10px_#f43f5e] animate-pulse" />
              </div>
              <span className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-emerald-600/85 text-white text-[10px] font-bold">
                الماسح نشط
              </span>
            </>
          )}

          {starting && !camError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-xs gap-2 bg-slate-950/85">
              <Barcode size={34} weight="duotone" className="text-emerald-400 animate-pulse" />
              <span>جاري تشغيل محرك Google ML Kit...</span>
            </div>
          )}

          {camError && (
            <div className="p-5 text-center space-y-2 text-rose-300 text-xs leading-relaxed bg-slate-950/90 rounded-2xl">
              <WarningCircle size={36} weight="duotone" className="mx-auto text-rose-400" />
              <p className="font-bold">{camError}</p>
            </div>
          )}
        </div>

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