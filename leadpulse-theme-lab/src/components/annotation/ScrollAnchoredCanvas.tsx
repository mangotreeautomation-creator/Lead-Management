'use client';

import React, { useState, useRef, useMemo } from 'react';
import {
  useAnnotation,
  AnnotationItem,
  AnnotationPoint,
} from '../../context/AnnotationContext';

function buildSmoothPath(points: AnnotationPoint[]): string {
  if (!points || points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${(points[0].x + 0.5).toFixed(1)} ${(points[0].y + 0.5).toFixed(1)}`;
  }
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function makePenCursorUri(hexColor: string, isHighlighter: boolean): string {
  const safeHex = encodeURIComponent(hexColor);
  const svg = isHighlighter
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="${safeHex}" fill-opacity="0.35" stroke="${safeHex}" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="${safeHex}"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 3v5M12 16v5M3 12h5M16 12h5" stroke="#0f172a" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="${safeHex}" stroke="#ffffff" stroke-width="1.2"/></svg>`;
  return `url("data:image/svg+xml,${svg}") 12 12, crosshair`;
}

function makeEraserCursorUri(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#ffffff" fill-opacity="0.85" stroke="#e11d48" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="#e11d48"/></svg>`;
  return `url("data:image/svg+xml,${svg}") 12 12, crosshair`;
}

function renderAnnotationShape(
  item: AnnotationItem,
  opts: { isEraserHover?: boolean; onErase?: () => void } = {}
) {
  const { isEraserHover, onErase } = opts;
  const strokeOpacity = item.tool === 'highlighter' ? 0.34 : 0.96;
  const effectiveWidth = item.tool === 'highlighter' ? Math.max(18, item.strokeWidth * 4) : item.strokeWidth;
  const commonHandlers = onErase
    ? {
        onPointerEnter: (e: React.PointerEvent) => {
          if (e.buttons === 1) onErase();
        },
        onPointerDown: (e: React.PointerEvent) => {
          e.stopPropagation();
          onErase();
        },
      }
    : {};

  if ((item.tool === 'pen' || item.tool === 'highlighter') && item.points) {
    const d = buildSmoothPath(item.points);
    return (
      <g
        key={item.id}
        className={isEraserHover ? 'cursor-pointer opacity-75 hover:opacity-35 transition-opacity' : ''}
        style={{ pointerEvents: isEraserHover ? 'stroke' : 'none' }}
        {...commonHandlers}
      >
        <path
          d={d}
          fill="none"
          stroke={item.color}
          strokeOpacity={strokeOpacity}
          strokeWidth={effectiveWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {isEraserHover && (
          <path
            d={d}
            fill="none"
            stroke="transparent"
            strokeWidth={Math.max(18, effectiveWidth + 10)}
            strokeLinecap="round"
          />
        )}
      </g>
    );
  }

  if (item.tool === 'arrow' && item.start && item.end) {
    const { start, end } = item;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const angle = Math.atan2(dy, dx);
    const headLen = Math.max(12, item.strokeWidth * 3.5);
    const p1x = end.x - headLen * Math.cos(angle - Math.PI / 6);
    const p1y = end.y - headLen * Math.sin(angle - Math.PI / 6);
    const p2x = end.x - headLen * Math.cos(angle + Math.PI / 6);
    const p2y = end.y - headLen * Math.sin(angle + Math.PI / 6);

    return (
      <g
        key={item.id}
        className={isEraserHover ? 'cursor-pointer hover:opacity-40 transition-opacity' : ''}
        style={{ pointerEvents: isEraserHover ? 'visiblePainted' : 'none' }}
        {...commonHandlers}
      >
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke={item.color}
          strokeWidth={item.strokeWidth}
          strokeLinecap="round"
        />
        <polygon points={`${end.x},${end.y} ${p1x},${p1y} ${p2x},${p2y}`} fill={item.color} />
      </g>
    );
  }

  if (item.tool === 'rect' && item.start && item.end) {
    const x = Math.min(item.start.x, item.end.x);
    const y = Math.min(item.start.y, item.end.y);
    const w = Math.abs(item.end.x - item.start.x);
    const h = Math.abs(item.end.y - item.start.y);
    return (
      <rect
        key={item.id}
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        fill={item.color}
        fillOpacity={0.07}
        stroke={item.color}
        strokeWidth={item.strokeWidth}
        className={isEraserHover ? 'cursor-pointer hover:opacity-40 transition-opacity' : ''}
        style={{ pointerEvents: isEraserHover ? 'all' : 'none' }}
        {...commonHandlers}
      />
    );
  }

  if (item.tool === 'circle' && item.start && item.end) {
    const cx = (item.start.x + item.end.x) / 2;
    const cy = (item.start.y + item.end.y) / 2;
    const rx = Math.abs(item.end.x - item.start.x) / 2;
    const ry = Math.abs(item.end.y - item.start.y) / 2;
    return (
      <ellipse
        key={item.id}
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill={item.color}
        fillOpacity={0.06}
        stroke={item.color}
        strokeWidth={item.strokeWidth}
        className={isEraserHover ? 'cursor-pointer hover:opacity-40 transition-opacity' : ''}
        style={{ pointerEvents: isEraserHover ? 'all' : 'none' }}
        {...commonHandlers}
      />
    );
  }

  if (item.tool === 'text' && item.start && item.text) {
    const fontSize = Math.max(15, Math.min(24, 13 + item.strokeWidth));
    return (
      <g
        key={item.id}
        transform={`translate(${item.start.x}, ${item.start.y})`}
        className={isEraserHover ? 'cursor-pointer hover:opacity-40 transition-opacity' : ''}
        style={{ pointerEvents: isEraserHover ? 'all' : 'none' }}
        {...commonHandlers}
      >
        <text
          x={0}
          y={0}
          fill="#ffffff"
          stroke="#ffffff"
          strokeWidth={5}
          strokeLinejoin="round"
          fontSize={fontSize}
          fontWeight={800}
          fontFamily="var(--font-inter), system-ui, sans-serif"
        >
          {item.text}
        </text>
        <text
          x={0}
          y={0}
          fill={item.color}
          fontSize={fontSize}
          fontWeight={800}
          fontFamily="var(--font-inter), system-ui, sans-serif"
        >
          {item.text}
        </text>
      </g>
    );
  }

  return null;
}

export const ScrollAnchoredCanvas: React.FC = () => {
  const {
    isAnnotating,
    interactionMode,
    tool,
    color,
    strokeWidth,
    showAnnotations,
    items,
    addItem,
    eraseItem,
    openRadialAt,
  } = useAnnotation();

  const overlayRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<AnnotationItem | null>(null);
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null);

  const canInteractDraw = isAnnotating && interactionMode === 'DRAW';
  const isEraserActive = canInteractDraw && tool === 'eraser';

  const customCursor = useMemo(() => {
    if (!canInteractDraw) return 'auto';
    if (tool === 'eraser') return makeEraserCursorUri();
    if (tool === 'text') return 'text';
    if (tool === 'arrow' || tool === 'rect' || tool === 'circle') return 'crosshair';
    return makePenCursorUri(color, tool === 'highlighter');
  }, [canInteractDraw, tool, color]);

  const getLocalCoords = (clientX: number, clientY: number): AnnotationPoint => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const commitTextDraft = () => {
    if (!textDraft) return;
    const trimmed = textDraft.value.trim();
    if (trimmed) {
      addItem({
        id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        tool: 'text',
        color,
        strokeWidth,
        start: { x: textDraft.x, y: textDraft.y + 18 },
        text: trimmed,
      });
    }
    setTextDraft(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canInteractDraw) return;

    // Right click pops Avengers 360° Radial HUD right at cursor!
    if (e.button === 2) {
      e.preventDefault();
      openRadialAt(e.clientX, e.clientY);
      return;
    }

    if (e.button !== 0) return;

    const pt = getLocalCoords(e.clientX, e.clientY);

    if (tool === 'text') {
      if (textDraft) {
        commitTextDraft();
      } else {
        setTextDraft({ x: pt.x, y: pt.y, value: '' });
      }
      return;
    }

    if (tool === 'eraser') {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    const id = `ink_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (tool === 'pen' || tool === 'highlighter') {
      setDraft({
        id,
        tool,
        color,
        strokeWidth,
        points: [pt],
      });
    } else {
      setDraft({
        id,
        tool,
        color,
        strokeWidth,
        start: pt,
        end: pt,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return;
    const pt = getLocalCoords(e.clientX, e.clientY);

    if (draft.tool === 'pen' || draft.tool === 'highlighter') {
      setDraft((prev) => {
        if (!prev || !prev.points) return prev;
        const last = prev.points[prev.points.length - 1];
        if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.8) return prev;
        return { ...prev, points: [...prev.points, pt] };
      });
    } else {
      setDraft((prev) => (prev ? { ...prev, end: pt } : prev));
    }
  };

  const handlePointerUp = () => {
    if (!draft) return;
    if (
      (draft.points && draft.points.length >= 1) ||
      (draft.start &&
        draft.end &&
        Math.hypot(draft.end.x - draft.start.x, draft.end.y - draft.start.y) >= 4)
    ) {
      addItem(draft);
    }
    setDraft(null);
  };

  if (!showAnnotations && !isAnnotating) return null;

  return (
    <div
      ref={overlayRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => {
        if (isAnnotating) {
          e.preventDefault();
          openRadialAt(e.clientX, e.clientY);
        }
      }}
      style={{
        cursor: customCursor,
        touchAction: canInteractDraw ? 'none' : 'auto',
      }}
      className={`!m-0 absolute inset-0 w-full h-full transition-colors ${
        canInteractDraw ? 'z-50 pointer-events-auto' : 'z-30 pointer-events-none'
      }`}
    >
      {/* Minimal Edge Indicator Only While Actively Drawing */}
      {canInteractDraw && (
        <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-violet-500/20" />
      )}

      {/* Scroll-Anchored Vector Ink Layer */}
      {showAnnotations && (
        <svg className="w-full h-full overflow-visible block">
          {items.map((item) =>
            renderAnnotationShape(item, {
              isEraserHover: isEraserActive,
              onErase: isEraserActive ? () => eraseItem(item.id) : undefined,
            })
          )}
          {draft && renderAnnotationShape(draft)}
        </svg>
      )}

      {/* Inline Sticky Plan / Text Note Input */}
      {textDraft && canInteractDraw && (
        <div
          className="absolute z-50 pointer-events-auto"
          style={{ left: `${textDraft.x}px`, top: `${textDraft.y}px` }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5 rounded-xl bg-white/95 backdrop-blur-md border-2 shadow-xl px-2.5 py-1.5" style={{ borderColor: color }}>
            <input
              type="text"
              autoFocus
              value={textDraft.value}
              onChange={(e) => setTextDraft((p) => (p ? { ...p, value: e.target.value } : p))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitTextDraft();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setTextDraft(null);
                }
              }}
              onBlur={commitTextDraft}
              placeholder="Write plan note & press Enter..."
              className="text-sm font-bold bg-transparent outline-none min-w-[210px]"
              style={{ color }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
