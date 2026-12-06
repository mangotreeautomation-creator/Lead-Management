'use client';

import React, { useState } from 'react';

export interface MiniBarDetail {
  period: string;
  value: string;
  previousValue?: string;
  change?: string;
  height: number;
}

interface MiniBarChartProps {
  bars?: number[];
  details?: MiniBarDetail[];
  variant: 'green' | 'orange' | 'purple' | 'rose';
}

export const MiniBarChart: React.FC<MiniBarChartProps> = ({
  bars = [42, 92, 16, 54],
  details,
  variant,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const isGreen = variant === 'green';
  const isOrange = variant === 'orange';
  const isRose = variant === 'rose';

  // Solid saturated top cap color matching reference screenshot
  const capColor = isGreen ? '#10b981' : isOrange ? '#f59e0b' : isRose ? '#f43f5e' : '#7c3aed';

  // Soft atmospheric glow around the substantial bars
  const shadowGlow = isGreen
    ? '0 4px 12px rgba(16, 185, 129, 0.28)'
    : isOrange
    ? '0 4px 12px rgba(245, 158, 11, 0.28)'
    : isRose
    ? '0 4px 12px rgba(244, 63, 94, 0.28)'
    : '0 4px 12px rgba(124, 58, 237, 0.28)';

  // Multi-stop vertical gradient: starts strong at top, softly fades into translucent near baseline
  const backgroundGradient = isGreen
    ? 'linear-gradient(180deg, rgba(16, 185, 129, 0.85) 0%, rgba(16, 185, 129, 0.35) 50%, rgba(16, 185, 129, 0.08) 100%)'
    : isOrange
    ? 'linear-gradient(180deg, rgba(245, 158, 11, 0.85) 0%, rgba(245, 158, 11, 0.35) 50%, rgba(245, 158, 11, 0.08) 100%)'
    : isRose
    ? 'linear-gradient(180deg, rgba(244, 63, 94, 0.85) 0%, rgba(244, 63, 94, 0.35) 50%, rgba(244, 63, 94, 0.08) 100%)'
    : 'linear-gradient(180deg, rgba(124, 58, 237, 0.85) 0%, rgba(124, 58, 237, 0.35) 50%, rgba(124, 58, 237, 0.08) 100%)';

  const defaultDetails: MiniBarDetail[] = bars.map((b, i) => ({
    period: `Week ${i + 1}`,
    value: `${b}% index`,
    previousValue: `${Math.max(10, b - 5)}%`,
    change: b > 30 ? '+8.5%' : '-2.1%',
    height: b,
  }));

  const activeDetails = details && details.length === bars.length ? details : defaultDetails;

  const hoveredItem = hoveredIdx !== null ? activeDetails[hoveredIdx] : null;
  // Exact center offset from right edge for upward pointer arrow (bars w=19px, gap=5px -> step 24px)
  const arrowRightPx = hoveredIdx !== null ? 9.5 + (bars.length - 1 - hoveredIdx) * 24 - 4 : 9.5;
  const animKey = bars.join(',');

  return (
    <div key={animKey} className="relative flex items-end gap-[5px] h-[76px] -mt-2 shrink-0 select-none pl-0">
      {bars.map((height, i) => {
        const isHovered = hoveredIdx === i;

        return (
          <div
            key={i}
            onMouseEnter={() => setHoveredIdx(i)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="w-[19px] rounded-t-[6px] relative flex flex-col justify-between overflow-visible transition-all duration-300 hover:scale-y-[1.06] cursor-pointer group animate-bar-grow-y"
            style={{
              height: `${Math.max(18, Math.min(100, height))}%`,
              animationDelay: `${i * 95}ms`,
              background: backgroundGradient,
              boxShadow: isHovered ? `${shadowGlow}, 0 0 16px ${capColor}` : shadowGlow,
            }}
          >
            {/* Solid prominent top cap */}
            <div
              className="w-full h-[6px] rounded-t-[6px] flex-shrink-0"
              style={{ backgroundColor: capColor }}
            />
          </div>
        );
      })}

      {/* Rich Floating Tooltip Positioned Cleanly BELOW All Bars (Never covers title, numbers, or bars) */}
      {hoveredItem && (
        <div
          className="absolute top-[calc(100%+10px)] right-0 z-50 min-w-[146px] bg-[#0f172a]/95 backdrop-blur-md text-white rounded-xl px-3 py-2 shadow-[0_14px_34px_rgba(15,23,42,0.3)] text-left pointer-events-none whitespace-nowrap border border-violet-400/25 animate-fade-scale"
        >
          {/* Upward Pointer Arrow pointing directly to hovered bar */}
          <div
            style={{ right: `${arrowRightPx}px` }}
            className="absolute -top-1 w-2 h-2 bg-[#0f172a] rotate-45 border-l border-t border-violet-400/25"
          />
          <div className="text-[10px] font-semibold text-slate-400">
            {hoveredItem.period}
          </div>
          <div className="text-[12px] font-extrabold text-white leading-tight flex items-center gap-1.5 mt-0.5 tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: capColor }} />
            {hoveredItem.value}
          </div>
          {hoveredItem.previousValue && (
            <div className="text-[9.5px] text-slate-300 flex items-center justify-between gap-2 mt-1 pt-1 border-t border-slate-700/80 tabular-nums">
              <span>Prev: {hoveredItem.previousValue}</span>
              {hoveredItem.change && (
                <span className={hoveredItem.change.startsWith('+') ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {hoveredItem.change}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
