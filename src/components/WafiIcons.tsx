import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

/* شعار الوافي: كفّتا ميزان هندسي + نجمة دقة */
export function AlWafiLogo({ size = 40, animated = false }: { size?: number; animated?: boolean }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      initial={animated ? { scale: 0.7, rotate: -10, opacity: 0 } : false}
      animate={animated ? { scale: 1, rotate: 0, opacity: 1 } : false}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
    >
      <defs>
        <linearGradient id="wafiGrad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10B981" />
          <stop offset="0.55" stopColor="#0D9488" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#wafiGrad)" />
      <rect x="4.75" y="4.75" width="54.5" height="54.5" rx="17.25" stroke="white" strokeOpacity="0.25" strokeWidth="1.5" />
      {/* عمود الميزان والقاعدة */}
      <motion.path
        d="M32 16V46M22 46H42"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        initial={animated ? { pathLength: 0 } : false}
        animate={animated ? { pathLength: 1 } : false}
        transition={{ duration: 0.6 }}
      />
      {/* ذراع الميزان المتوازن */}
      <motion.path
        d="M17 24H47"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        initial={animated ? { rotate: -12, originX: '32px', originY: '24px' } : false}
        animate={animated ? { rotate: 0 } : false}
        transition={{ type: 'spring', stiffness: 180, damping: 12, delay: 0.25 }}
      />
      {/* الكفتين */}
      <path d="M17 24L13 34H21L17 24Z" fill="white" fillOpacity="0.3" stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M47 24L43 34H51L47 24Z" fill="white" fillOpacity="0.3" stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      {/* جوهرة الدقة بالأعلى */}
      <circle cx="32" cy="16" r="3.5" fill="#FDE68A" />
    </motion.svg>
  );
}

/* أيقونة محفظة شام كاش المخصصة */
export function ShamCashIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect x="2" y="5" width="28" height="22" rx="7" fill="url(#shamGrad)" />
      <path d="M9 12.5H17M9 16.5H14" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <rect x="19" y="11" width="7" height="7" rx="2" fill="white" fillOpacity="0.9" />
      <rect x="21" y="13" width="3" height="3" rx="0.6" fill="#4F46E5" />
      <circle cx="24" cy="22" r="1.5" fill="#38BDF8" />
      <defs>
        <linearGradient id="shamGrad" x1="2" y1="5" x2="30" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* أيقونة رادار الوافي النابض */
export function RadarPulseIcon({ size = 22 }: { size?: number }) {
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <motion.span
        className="absolute inset-0 rounded-full bg-amber-400/40"
        animate={{ scale: [1, 1.85], opacity: [0.7, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
      />
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="relative">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.35" />
        <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.7" />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      </svg>
    </div>
  );
}

/* عين الخصوصية التفاعلية (بترمّش وتغمّض) */
export function PrivacyEyeIcon({ hidden, size = 22 }: { hidden: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <motion.path
        d={
          hidden
            ? 'M3 12C5.5 15.5 8.5 17 12 17C15.5 17 18.5 15.5 21 12'
            : 'M2.5 12C5 7.5 8.3 5.5 12 5.5C15.7 5.5 19 7.5 21.5 12C19 16.5 15.7 18.5 12 18.5C8.3 18.5 5 16.5 2.5 12Z'
        }
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        transition={{ duration: 0.25 }}
      />
      {!hidden && (
        <motion.circle
          cx="12"
          cy="12"
          r="3.2"
          fill="currentColor"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
        />
      )}
      {hidden && (
        <motion.path
          d="M4 4L20 20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.22 }}
        />
      )}
    </svg>
  );
}

/* تاج VIP ذهبي متوهج */
export function VipCrownIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M3 18L5 8L10 12L12 5L14 12L19 8L21 18H3Z"
        fill="url(#vipGold)"
        stroke="#F59E0B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="vipGold" x1="3" y1="5" x2="21" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE68A" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* عداد أرقام سلس (Rolling Number) */
export function AnimatedNumber({
  value,
  suffix = '',
  prefix = '',
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (Math.abs(diff) < 0.01) {
      setDisplay(value);
      return;
    }
    const duration = 360;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + diff * eased);
      if (progress < 1) frameId = requestAnimationFrame(step);
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
      : Math.round(display).toLocaleString('en-US');

  return (
    <span dir="ltr" className="inline-block tabular-nums">
      {prefix}
      {formatted}
      {suffix ? ` ${suffix}` : ''}
    </span>
  );
}