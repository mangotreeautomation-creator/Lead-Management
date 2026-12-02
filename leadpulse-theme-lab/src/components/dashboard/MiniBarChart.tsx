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

  return (
    <div className="relative flex items-end gap-[7px] h-[66px] select-none pl-1">
      {bars.map((height, i) => {
        const item = activeDetails[i];
        const isHovered = hoveredIdx === i;

        return (
          <div
            key={i}
            onMouseEnter={() => setHoveredIdx(i)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="w-[22px] rounded-t-[6px] relative flex flex-col justify-between overflow-visible transition-all duration-300 hover:scale-y-[1.05] cursor-pointer group"
            style={{
              height: `${Math.max(16, Math.min(100, height))}%`,
              background: backgroundGradient,
              boxShadow: isHovered ? `${shadowGlow}, 0 0 16px ${capColor}` : shadowGlow,
            }}
          >
            {/* Solid prominent top cap matching reference */}
            <div
              className="w-full h-[5px] rounded-t-[6px] flex-shrink-0"
              style={{ backgroundColor: capColor }}
            />

            {/* Rich Floating Tooltip on Hover */}
            {isHovered && (
              <div
                className="absolute -top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0f172a] text-white rounded-lg px-2.5 py-1.5 shadow-xl text-left pointer-events-none whitespace-nowrap animate-in fade-in zoom-in-95 duration-150 border border-slate-700/60"
              >
                <div className="text-[10px] font-medium text-slate-400">
                  {item.period}
                </div>
                <div className="text-[12px] font-extrabold text-white leading-tight flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: capColor }} />
                  {item.value}
                </div>
                {item.previousValue && (
                  <div className="text-[9.5px] text-slate-400 flex items-center justify-between gap-2 mt-0.5 pt-0.5 border-t border-slate-800">
                    <span>Prev: {item.previousValue}</span>
                    {item.change && (
                      <span className={item.change.startsWith('+') ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {item.change}
                      </span>
                    )}
                  </div>
                )}
                {/* Tooltip Arrow */}
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#0f172a] rotate-45 border-r border-b border-slate-700/60" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
