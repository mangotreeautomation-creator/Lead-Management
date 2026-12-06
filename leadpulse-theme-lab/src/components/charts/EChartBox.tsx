'use client';

import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

interface EChartBoxProps {
  option: echarts.EChartsOption;
  height?: number | string;
  className?: string;
  onEvents?: Record<string, (params: any) => void>;
}

export const EChartBox: React.FC<EChartBoxProps> = ({
  option,
  height = 300,
  className = '',
  onEvents,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = instance;

    if (onEvents) {
      for (const [evt, handler] of Object.entries(onEvents)) {
        instance.on(evt, handler);
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      instance.resize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(
        {
          animationDuration: 2000,
          animationDurationUpdate: 1400,
          animationEasing: 'linear',
          animationEasingUpdate: 'linear',
          ...option,
        },
        { notMerge: true },
      );
    }
  }, [option]);

  return (
    <div
      ref={containerRef}
      style={{ height: typeof height === 'number' ? `${height}px` : height, width: '100%' }}
      className={className}
    />
  );
};
