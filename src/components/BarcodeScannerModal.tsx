import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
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

interface NativeBarcodeResult {
  rawValue: string;
}

interface NativeBarcodeDetector {
  detect(source: HTMLVideoElement): Promise<NativeBarcodeResult[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeBarcodeDetector;
  }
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const fallbackId = useRef(`wafi-fb-${Math.random().toString(36).slice(2, 8)}`).current;

  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  const [camError, setCamError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [starting, setStarting] = useState(true);
  const [useFallback, setUseFallback] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onScan, onClose]);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    try {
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
    let stream: MediaStream | null = null;
    let rafId = 0;
    let fbScanner: Html5Qrcode | null = null;
    let fbRunning = false;

    const triggerCode = (raw: string) => {
      const code = raw.trim();
      if (!code) return;
      const now = Date.now();
      if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1200) return;
      lastScanRef.current = { code, time: now };

      navigator.vibrate?.(65);
      const res = onScanRef.current(code);
      const fb: ScanFeedback = res || { ok: true, label: `تم مسح الباركود: ${code}` };
      playScanBeep(fb.ok);
      setFeedback(fb);

      if (!continuous) {
        setTimeout(() => {
          if (active) onCloseRef.current();
        }, 220);
      }
    };

    async function startNativeFastScanner() {
      // 1) استخدام محرك الأندرويد/كروم المدمج عالي السرعة (Hardware / ML Kit) إذا كان مدعوماً
      if (typeof window.BarcodeDetector === 'function') {
        try {
          const detector = new window.BarcodeDetector({
            formats: [
              'ean_13',
              'ean_8',
              'upc_a',
              'upc_e',
              'code_128',
              'code_39',
              'code_93',
              'itf',
              'qr_code',
            ],
          });

          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1920, min: 1280 },
              height: { ideal: 1080, min: 720 },
            },
          });

          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }

          const track = stream.getVideoTracks()[0];
          trackRef.current = track;

          // تفعيل التركيز المستمر (Continuous Autofocus) وفحص دعم الفلاش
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

          const video = videoRef.current;
          if (video) {
            video.srcObject = stream;
            await video.play();
            setStarting(false);

            let busy = false;
            const scanLoop = async () => {
              if (!active) return;
              if (!busy && video.readyState >= 2) {
                busy = true;
                try {
                  const codes = await detector.detect(video);
                  if (codes.length > 0 && codes[0].rawValue) {
                    triggerCode(codes[0].rawValue);
                  }
                } catch {
                  // تجاهل إطار مفرد
                } finally {
                  busy = false;
                }
              }
              rafId = requestAnimationFrame(scanLoop);
            };
            rafId = requestAnimationFrame(scanLoop);
            return;
          }
        } catch {
          // الانتقال للمحرك الاحتياطي
        }
      }

      // 2) المحرك الاحتياطي لأي جهاز لا يدعم BarcodeDetector
      if (!active) return;
      setUseFallback(true);
      await new Promise((r) => setTimeout(r, 60));

      try {
        fbScanner = new Html5Qrcode(fallbackId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        });

        await fbScanner.start(
          { facingMode: 'environment' },
          {
            fps: 20,
            videoConstraints: {
              facingMode: 'environment',
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          (txt) => triggerCode(txt),
          () => {}
        );
        fbRunning = true;
        if (active) setStarting(false);
      } catch (err) {
        if (active) {
          setStarting(false);
          const msg = err instanceof Error ? err.message : '';
          setCamError(`تعذر تشغيل الكاميرا — تأكد من منح صلاحية الكاميرا للتطبيق. ${msg}`);
        }
      }
    }

    startNativeFastScanner();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (fbScanner && fbRunning) {
        fbScanner
          .stop()
          .then(() => fbScanner?.clear())
          .catch(() => {});
      }
    };
  }, [fallbackId, continuous]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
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
                {continuous ? 'مسح صاروخي متواصل — مرّر البضائع بسرعة' : 'وجّه الكاميرا على الباركود من أي زاوية'}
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

        {/* شاشة الكاميرا عالية الدقة مع خط ليزر توجيهي */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 h-64 flex items-center justify-center">
          {!useFallback ? (
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <div id={fallbackId} className="w-full" />
          )}

          {/* خط مسح ليزري بصري في المنتصف */}
          {!starting && !camError && (
            <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 border-2 border-emerald-400/70 rounded-2xl flex items-center justify-center">
              <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_10px_#f43f5e] animate-pulse" />
            </div>
          )}

          {starting && !camError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-xs gap-2 bg-slate-950/85">
              <Barcode size={34} weight="duotone" className="text-emerald-400 animate-pulse" />
              <span>جاري تشغيل الكاميرا عالية الدقة...</span>
            </div>
          )}

          {camError && (
            <div className="p-5 text-center space-y-2 text-rose-300 text-xs leading-relaxed">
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