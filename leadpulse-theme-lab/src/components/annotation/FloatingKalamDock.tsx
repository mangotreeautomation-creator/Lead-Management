'use client';

import React, { useState, useRef } from 'react';
import { useAnnotation, ANNOTATION_COLORS } from '../../context/AnnotationContext';
import {
  PenLine,
  MousePointer2,
  Compass,
  Eraser,
  Undo2,
  Trash2,
  Lock,
  Unlock,
  X,
  GripVertical,
  Check,
} from 'lucide-react';

export const FloatingKalamDock: React.FC = () => {
  const {
    isAnnotating,
    interactionMode,
    tool,
    color,
    isScreenFrozen,
    items,
    canUndo,
    setInteractionMode,
    setTool,
    setColor,
    toggleScreenFrozen,
    openRadialAt,
    undo,
    clearBoard,
    deactivateAnnotating,
  } = useAnnotation();

  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showQuickColors, setShowQuickColors] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const wheelBtnRef = useRef<HTMLButtonElement>(null);

  if (!isAnnotating) return null;

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setOffset({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handleDragEnd = () => {
    dragRef.current = null;
  };

  const triggerRadialWheel = () => {
    const rect = wheelBtnRef.current?.getBoundingClientRect();
    if (rect) {
      openRadialAt(rect.left + rect.width / 2, Math.max(200, rect.top - 140), 'ROOT');
    } else if (typeof window !== 'undefined') {
      openRadialAt(window.innerWidth / 2, window.innerHeight / 2, 'ROOT');
    }
  };

  return (
    <div
      className="fixed bottom-5 left-1/2 z-[110] select-none animate-in fade-in slide-in-from-bottom-3 duration-150"
      style={{
        transform: `translate(calc(-50% + ${offset.x}px), ${offset.y}px)`,
      }}
    >
      {/* Inline Swatch Tray */}
      {showQuickColors && (
        <div className="mb-2 mx-auto w-fit flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#131b36]/95 border border-white/15 shadow-xl backdrop-blur-xl">
          {ANNOTATION_COLORS.map((c) => {
            const active = color.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                title={c.label}
                onClick={() => {
                  setColor(c.hex);
                  setShowQuickColors(false);
                }}
                className={`w-5 h-5 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                  active ? 'scale-110 ring-2 ring-white' : 'hover:scale-110 opacity-90 hover:opacity-100'
                }`}
                style={{ backgroundColor: c.hex }}
              >
                {active && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Slim Enterprise Floating Toolbar */}
      <div className="h-[44px] flex items-center gap-1 px-2 rounded-full bg-[#131b36]/95 text-white border border-white/15 shadow-2xl shadow-slate-950/50 backdrop-blur-xl">
        {/* Drag Handle */}
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          className="px-1 py-1 text-slate-400 hover:text-white cursor-grab active:cursor-grabbing"
          title="Drag toolbar"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>

        {/* Radial Wheel Trigger */}
        <button
          ref={wheelBtnRef}
          type="button"
          onClick={triggerRadialWheel}
          title="Open Radial Quick Wheel (Right-click anywhere)"
          className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-[#6d28d9] border border-white/15 flex items-center justify-center text-violet-200 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <Compass className="w-3.5 h-3.5" />
        </button>

        {/* Draw / Scroll Mode Segmented Toggle */}
        <div className="flex items-center bg-white/[0.07] rounded-full p-0.5 border border-white/10">
          <button
            type="button"
            onClick={() => {
              if (tool === 'eraser') setTool('pen');
              setInteractionMode('DRAW');
            }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
              interactionMode === 'DRAW' && tool !== 'eraser'
                ? 'bg-[#7c3aed] text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
            title="Draw / Markup Mode"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>Draw</span>
          </button>

          <button
            type="button"
            onClick={() => setInteractionMode('MOUSE')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
              interactionMode === 'MOUSE'
                ? 'bg-white text-[#0f172a] shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
            title="Pointer & Scroll Mode (keep annotations)"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Scroll</span>
          </button>
        </div>

        <div className="w-px h-5 bg-white/10 mx-0.5" />

        {/* Color Swatch */}
        <button
          type="button"
          onClick={() => setShowQuickColors((v) => !v)}
          title="Change Ink Color"
          className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 flex items-center justify-center cursor-pointer"
        >
          <span
            className="w-3.5 h-3.5 rounded-full ring-1 ring-white/80"
            style={{ backgroundColor: color }}
          />
        </button>

        {/* Eraser */}
        <button
          type="button"
          onClick={() => setTool(tool === 'eraser' && interactionMode === 'DRAW' ? 'pen' : 'eraser')}
          title="Stroke Eraser"
          className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            tool === 'eraser' && interactionMode === 'DRAW'
              ? 'bg-rose-600 text-white border-rose-400'
              : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/10 text-slate-200'
          }`}
        >
          <Eraser className="w-3.5 h-3.5" />
        </button>

        {/* Undo */}
        <button
          type="button"
          disabled={!canUndo}
          onClick={undo}
          title="Undo (Ctrl+Z)"
          className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-35 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>

        {/* Clear Page */}
        <button
          type="button"
          disabled={items.length === 0}
          onClick={clearBoard}
          title="Clear page annotations"
          className="h-7 px-2.5 rounded-full bg-white/[0.08] hover:bg-rose-600 disabled:opacity-35 border border-white/10 text-slate-200 hover:text-white text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span className="hidden sm:inline">Clear</span>
        </button>

        {/* Freeze Screen Toggle */}
        <button
          type="button"
          onClick={toggleScreenFrozen}
          title={isScreenFrozen ? 'UI Locked (click to unlock dashboard clicks)' : 'UI Unlocked'}
          className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            isScreenFrozen
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
              : 'bg-white/[0.08] border-white/10 text-slate-300 hover:text-white'
          }`}
        >
          {isScreenFrozen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
        </button>

        {/* Close Studio */}
        <button
          type="button"
          onClick={deactivateAnnotating}
          title="Exit Annotation Mode"
          className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/20 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
