'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  suffixClassName?: string;
  shrinkLastDigitsThreshold?: number;
  locale?: string;
  className?: string;
  isLoading?: boolean;
  hasError?: boolean;
  pendingMaxHint?: number;
  maxWaitMs?: number;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 2000,
  decimals = 0,
  prefix = '',
  suffix = '',
  suffixClassName = '',
  shrinkLastDigitsThreshold,
  locale = 'en-IN',
  className = '',
  isLoading = false,
  hasError = false,
  pendingMaxHint,
  maxWaitMs = 3000,
}) => {
  const numericTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(0);
  const currentRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const waitTimedOutRef = useRef<boolean>(false);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    // Immediate reset to 0 if backend failed
    if (hasError) {
      waitTimedOutRef.current = false;
      currentRef.current = 0;
      setDisplay(0);
      return;
    }

    // Case 1: Waiting for backend when no real value is present yet -> roll optimistically up to 3s max
    if (isLoading && numericTarget === 0) {
      waitTimedOutRef.current = false;
      const startTime = performance.now();
      const previewCeiling =
        pendingMaxHint ??
        (prefix.includes('₹') ? 240000 : suffix.includes('%') ? 78 : suffix.includes('x') ? 1.65 : 140);

      const waitTick = (now: number) => {
        const elapsed = now - startTime;
        if (elapsed >= maxWaitMs) {
          // 3 seconds passed without backend data -> drop back cleanly to 0
          waitTimedOutRef.current = true;
          currentRef.current = 0;
          setDisplay(0);
          return;
        }
        const progress = elapsed / maxWaitMs;
        // Smooth wave climb toward previewCeiling over first 2.5s, easing slightly near 3s
        const eased = 1 - Math.pow(1 - Math.min(1, progress / 0.9), 2.2);
        const val = previewCeiling * eased;
        currentRef.current = val;
        setDisplay(val);
        rafRef.current = requestAnimationFrame(waitTick);
      };

      rafRef.current = requestAnimationFrame(waitTick);
      return () => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
        }
      };
    }

    // Case 2: Backend responded (or reconnected after 3s timeout!) -> glide smoothly onto exact DB value
    const startVal = waitTimedOutRef.current ? 0 : currentRef.current;
    waitTimedOutRef.current = false;
    const endVal = numericTarget;

    if (Math.abs(endVal - startVal) < 0.0001) {
      currentRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    const startTime = performance.now();
    const animDur = endVal === 0 ? 500 : duration;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / animDur);
      const eased = t === 1 ? 1 : 1 - Math.pow(1 - t, 3.2);
      const next = startVal + (endVal - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentRef.current = endVal;
        setDisplay(endVal);
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [numericTarget, isLoading, hasError, duration, maxWaitMs, pendingMaxHint, prefix, suffix]);

  const rounded =
    decimals > 0
      ? Number(display.toFixed(decimals))
      : Math.round(display);

  const formatted = rounded.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const shouldShrinkTail =
    shrinkLastDigitsThreshold !== undefined &&
    Math.abs(rounded) >= shrinkLastDigitsThreshold &&
    formatted.length > 3;
  const mainPart = shouldShrinkTail ? formatted.slice(0, -3) : formatted;
  const tailPart = shouldShrinkTail ? formatted.slice(-3) : '';

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {mainPart}
      {tailPart && <span className="text-[0.68em] font-semibold opacity-90">{tailPart}</span>}
      {suffix && (suffixClassName ? <span className={suffixClassName}>{suffix}</span> : suffix)}
    </span>
  );
};
