'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  useAnnotation,
  ANNOTATION_COLORS,
  STROKE_SIZES,
  AnnotationTool,
} from '../../context/AnnotationContext';
import {
  PenLine,
  MousePointer2,
  Highlighter,
  ArrowUpRight,
  Square,
  Circle,
  Type,
  Eraser,
  Lock,
  Unlock,
  Undo2,
  Trash2,
  Eye,
  EyeOff,
  ChevronDown,
  Compass,
  Check,
  Power,
} from 'lucide-react';

export const TopBarAnnotationButton: React.FC = () => {
  const {
    isAnnotating,
    interactionMode,
    tool,
    color,
    strokeWidth,
    isScreenFrozen,
    showAnnotations,
    items,
    allBoardsCount,
    canUndo,
    activateKalam,
    deactivateAnnotating,
    setInteractionMode,
    setTool,
    setColor,
    setStrokeWidth,
    toggleScreenFrozen,
    setShowAnnotations,
    openRadialAt,
    undo,
    clearBoard,
    clearAllBoards,
  } = useAnnotation();

  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isOpen]);

  const tools: { id: AnnotationTool; label: string; icon: React.ReactNode }[] = [
    { id: 'pen', label: 'Pen', icon: <PenLine className="w-3.5 h-3.5" /> },
    { id: 'highlighter', label: 'Highlight', icon: <Highlighter className="w-3.5 h-3.5" /> },
    { id: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
    { id: 'rect', label: 'Box', icon: <Square className="w-3.5 h-3.5" /> },
    { id: 'circle', label: 'Circle', icon: <Circle className="w-3.5 h-3.5" /> },
    { id: 'text', label: 'Text', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'eraser', label: 'Erase', icon: <Eraser className="w-3.5 h-3.5" /> },
  ];

  const activeColorMeta = ANNOTATION_COLORS.find((c) => c.hex.toLowerCase() === color.toLowerCase());

  return (
    <div className="relative inline-block" ref={wrapRef}>
      {/* Clean Enterprise TopBar Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`h-[36px] flex items-center gap-2 rounded-xl border px-3 text-[12.5px] font-medium transition-all whitespace-nowrap cursor-pointer ${
          isAnnotating
            ? 'border-violet-400/60 bg-[#6d28d9] text-white shadow-sm'
            : 'border-white/[0.12] bg-white/[0.06] text-slate-100 hover:bg-white/[0.12] hover:border-white/25 hover:text-white'
        }`}
        title="Screen Annotations & Presentation Mode"
      >
        <PenLine
          className={`w-3.5 h-3.5 shrink-0 ${
            isAnnotating ? 'text-white' : 'text-slate-300'
          }`}
        />
        <span className="font-semibold tracking-[-0.01em]">
          {isAnnotating
            ? interactionMode === 'DRAW'
              ? 'Drawing'
              : 'Scroll Mode'
            : 'Annotate'}
        </span>
        {items.length > 0 && (
          <span className="px-1.5 py-0.2 rounded-md bg-white/15 text-[10px] font-semibold tabular-nums text-white">
            {items.length}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-slate-200' : ''
          }`}
        />
      </button>

      {/* Enterprise Presentation Popover */}
      {isOpen && (
        <div className="absolute right-0 top-11 z-[130] w-[328px] max-w-[92vw] rounded-2xl border border-[#eef0f6] bg-white shadow-2xl p-4 text-[#0f172a] animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-start justify-between pb-3 border-b border-[#f1f5f9]">
            <div>
              <div className="text-[13px] font-bold text-[#1e1b4b] tracking-tight">
                Screen Annotations
              </div>
              <div className="text-[11px] font-medium text-[#64748b] mt-0.5">
                Markup scrolls with page · Right-click for wheel
              </div>
            </div>
            {isAnnotating && (
              <button
                type="button"
                onClick={() => {
                  deactivateAnnotating();
                  setIsOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-[#475569] hover:text-rose-600 text-[10.5px] font-semibold transition-colors cursor-pointer"
              >
                <Power className="w-3 h-3" />
                <span>End</span>
              </button>
            )}
          </div>

          {/* Primary Segmented Control: Draw vs Pointer/Scroll */}
          <div className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
            <button
              type="button"
              onClick={() => {
                activateKalam(tool === 'eraser' ? 'pen' : tool);
                setIsOpen(false);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isAnnotating && interactionMode === 'DRAW'
                  ? 'bg-[#6d28d9] text-white shadow-sm'
                  : 'text-[#334155] hover:text-[#0f172a] hover:bg-white'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>{isAnnotating ? 'Draw Mode' : 'Start Drawing'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isAnnotating) activateKalam('pen');
                setInteractionMode('MOUSE');
                setIsOpen(false);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isAnnotating && interactionMode === 'MOUSE'
                  ? 'bg-[#0f172a] text-white shadow-sm'
                  : 'text-[#334155] hover:text-[#0f172a] hover:bg-white'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Pointer &amp; Scroll</span>
            </button>
          </div>

          {/* Ink Palette */}
          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] mb-2">
              <span>Ink Color</span>
              <span className="font-semibold normal-case text-[11px] text-[#334155]">
                {activeColorMeta?.label || color}
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {ANNOTATION_COLORS.map((swatch) => {
                const selected = color.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.label}
                    onClick={() => setColor(swatch.hex)}
                    className={`w-7 h-7 rounded-full transition-all cursor-pointer flex items-center justify-center ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-[#6d28d9] scale-105'
                        : 'hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tools Strip */}
          <div className="mt-3.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] mb-1.5">
              Markup Tool
            </div>
            <div className="grid grid-cols-4 gap-1">
              {tools.map((t) => {
                const active = isAnnotating && interactionMode === 'DRAW' && tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTool(t.id);
                      setIsOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[10.5px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#6d28d9] text-white border-[#6d28d9] shadow-xs'
                        : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0] hover:bg-violet-50 hover:text-[#6d28d9] hover:border-violet-200'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={toggleScreenFrozen}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[10.5px] font-semibold transition-all cursor-pointer ${
                  isScreenFrozen
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0] hover:bg-slate-100'
                }`}
                title="Lock underlying UI clicks during presentation"
              >
                {isScreenFrozen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{isScreenFrozen ? 'UI Locked' : 'Unlocked'}</span>
              </button>
            </div>

            {/* Stroke Width Segmented */}
            <div className="mt-2 flex items-center gap-1 bg-[#f8fafc] border border-[#e2e8f0] p-1 rounded-xl">
              {STROKE_SIZES.map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setStrokeWidth(sz.width)}
                  className={`flex-1 py-1 rounded-lg text-[10.5px] font-semibold transition-all cursor-pointer ${
                    strokeWidth === sz.width
                      ? 'bg-white text-[#1e1b4b] shadow-xs border border-[#e2e8f0]'
                      : 'text-[#64748b] hover:text-[#0f172a]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          {/* Radial Wheel Trigger & Cleanup */}
          <div className="mt-3.5 pt-3 border-t border-[#f1f5f9] space-y-2">
            <button
              type="button"
              onClick={() => {
                if (!isAnnotating) activateKalam('pen');
                setIsOpen(false);
                const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
                const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
                openRadialAt(vw / 2, vh / 2, 'ROOT');
              }}
              className="w-full flex items-center justify-between py-2 px-3 rounded-xl bg-[#131b36] hover:bg-[#1e1b4b] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Compass className="w-3.5 h-3.5 text-violet-300" />
                <span>Open Radial Quick Wheel</span>
              </span>
              <span className="text-[10px] font-medium text-slate-300 bg-white/10 px-1.5 py-0.5 rounded">
                Right-Click
              </span>
            </button>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={!canUndo}
                onClick={undo}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] hover:bg-slate-100 disabled:opacity-40 text-[11px] font-semibold text-[#334155] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAnnotations(!showAnnotations)}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] hover:bg-slate-100 text-[11px] font-semibold text-[#334155] cursor-pointer"
              >
                {showAnnotations ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showAnnotations ? 'Hide' : 'Show'}</span>
              </button>
              <button
                type="button"
                onClick={clearBoard}
                disabled={items.length === 0}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-50 border border-rose-200/70 hover:bg-rose-100 disabled:opacity-40 text-[11px] font-semibold text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={clearAllBoards}
                disabled={allBoardsCount === 0}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-[11px] font-semibold text-white cursor-pointer"
                title="Clear markups across all pages"
              >
                <span>All</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
