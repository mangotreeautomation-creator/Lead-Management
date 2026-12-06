'use client';

import React, { useState, useMemo } from 'react';
import {
  useAnnotation,
  ANNOTATION_COLORS,
  STROKE_SIZES,
  AnnotationTool,
} from '../../context/AnnotationContext';
import {
  PenLine,
  MousePointer2,
  Palette,
  Eraser,
  Lock,
  Unlock,
  ArrowLeft,
  ArrowUpRight,
  Square,
  Circle,
  Type,
  Highlighter,
  Undo2,
  Redo2,
  Trash2,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Power,
  Layers,
  ChevronRight,
  Check,
} from 'lucide-react';

interface RadialNode {
  id: string;
  label: string;
  subLabel?: string;
  icon: React.ReactNode;
  accent?: string;
  active?: boolean;
  hasSubmenu?: boolean;
  onSelect: () => void;
}

export const AvengersRadialHud: React.FC = () => {
  const {
    isAnnotating,
    interactionMode,
    tool,
    color,
    strokeWidth,
    isScreenFrozen,
    showAnnotations,
    radialOpen,
    radialPos,
    currentRadialLevel,
    items,
    allBoardsCount,
    canUndo,
    canRedo,
    setInteractionMode,
    setTool,
    setColor,
    setStrokeWidth,
    toggleScreenFrozen,
    setShowAnnotations,
    closeRadial,
    pushRadialLevel,
    popRadialLevel,
    undo,
    redo,
    clearBoard,
    clearAllBoards,
    deactivateAnnotating,
  } = useAnnotation();

  const [hoveredNode, setHoveredNode] = useState<RadialNode | null>(null);

  const nodes: RadialNode[] = useMemo(() => {
    if (currentRadialLevel === 'COLORS') {
      return ANNOTATION_COLORS.map((swatch) => {
        const selected = color.toLowerCase() === swatch.hex.toLowerCase() && interactionMode === 'DRAW';
        return {
          id: `color-${swatch.id}`,
          label: swatch.label,
          subLabel: 'Set Ink',
          accent: swatch.hex,
          active: selected,
          icon: (
            <span
              className="w-5 h-5 rounded-full ring-1 ring-white/80 flex items-center justify-center shadow-sm"
              style={{ backgroundColor: swatch.hex }}
            >
              {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
            </span>
          ),
          onSelect: () => {
            setColor(swatch.hex);
            closeRadial();
          },
        };
      });
    }

    if (currentRadialLevel === 'TOOLS') {
      const pickTool = (next: AnnotationTool) => {
        setTool(next);
        closeRadial();
      };
      return [
        {
          id: 'tool-pen',
          label: 'Pen',
          subLabel: 'Freehand',
          active: tool === 'pen' && interactionMode === 'DRAW',
          icon: <PenLine className="w-4 h-4" />,
          onSelect: () => pickTool('pen'),
        },
        {
          id: 'tool-highlighter',
          label: 'Highlight',
          subLabel: 'Marker',
          active: tool === 'highlighter' && interactionMode === 'DRAW',
          icon: <Highlighter className="w-4 h-4" />,
          onSelect: () => pickTool('highlighter'),
        },
        {
          id: 'tool-arrow',
          label: 'Arrow',
          subLabel: 'Callout',
          active: tool === 'arrow' && interactionMode === 'DRAW',
          icon: <ArrowUpRight className="w-4 h-4" />,
          onSelect: () => pickTool('arrow'),
        },
        {
          id: 'tool-rect',
          label: 'Box',
          subLabel: 'Frame',
          active: tool === 'rect' && interactionMode === 'DRAW',
          icon: <Square className="w-4 h-4" />,
          onSelect: () => pickTool('rect'),
        },
        {
          id: 'tool-circle',
          label: 'Circle',
          subLabel: 'Highlight',
          active: tool === 'circle' && interactionMode === 'DRAW',
          icon: <Circle className="w-4 h-4" />,
          onSelect: () => pickTool('circle'),
        },
        {
          id: 'tool-text',
          label: 'Text',
          subLabel: 'Sticky Note',
          active: tool === 'text' && interactionMode === 'DRAW',
          icon: <Type className="w-4 h-4" />,
          onSelect: () => pickTool('text'),
        },
        {
          id: 'submenu-sizes',
          label: 'Size',
          subLabel: `${strokeWidth}px · Options`,
          hasSubmenu: true,
          icon: <SlidersHorizontal className="w-4 h-4" />,
          onSelect: () => pushRadialLevel('SIZES'),
        },
      ];
    }

    if (currentRadialLevel === 'SIZES') {
      return STROKE_SIZES.map((sz) => ({
        id: `size-${sz.id}`,
        label: sz.label,
        subLabel: sz.hint,
        active: strokeWidth === sz.width,
        icon: (
          <span
            className="rounded-full block"
            style={{
              width: `${Math.min(18, Math.max(5, sz.width + 3))}px`,
              height: `${Math.min(18, Math.max(5, sz.width + 3))}px`,
              backgroundColor: strokeWidth === sz.width ? '#ffffff' : '#94a3b8',
            }}
          />
        ),
        onSelect: () => {
          setStrokeWidth(sz.width);
          closeRadial();
        },
      }));
    }

    if (currentRadialLevel === 'CLEANUP') {
      return [
        {
          id: 'clean-eraser',
          label: 'Eraser',
          subLabel: 'Remove Stroke',
          active: tool === 'eraser' && interactionMode === 'DRAW',
          icon: <Eraser className="w-4 h-4" />,
          onSelect: () => {
            setTool('eraser');
            closeRadial();
          },
        },
        {
          id: 'clean-undo',
          label: 'Undo',
          subLabel: canUndo ? 'Step Back' : 'Empty',
          icon: <Undo2 className="w-4 h-4" />,
          onSelect: () => {
            undo();
          },
        },
        {
          id: 'clean-redo',
          label: 'Redo',
          subLabel: canRedo ? 'Restore' : 'Empty',
          icon: <Redo2 className="w-4 h-4" />,
          onSelect: () => {
            redo();
          },
        },
        {
          id: 'clean-visibility',
          label: showAnnotations ? 'Hide' : 'Show',
          subLabel: `${items.length} marks`,
          active: !showAnnotations,
          icon: showAnnotations ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />,
          onSelect: () => {
            setShowAnnotations(!showAnnotations);
            closeRadial();
          },
        },
        {
          id: 'clean-board',
          label: 'Clear',
          subLabel: `Current Page (${items.length})`,
          accent: '#e11d48',
          icon: <Trash2 className="w-4 h-4 text-rose-300" />,
          onSelect: () => {
            clearBoard();
            closeRadial();
          },
        },
        {
          id: 'clean-all',
          label: 'Clear All',
          subLabel: `All Pages (${allBoardsCount})`,
          accent: '#be123c',
          icon: <Layers className="w-4 h-4 text-rose-300" />,
          onSelect: () => {
            clearAllBoards();
            closeRadial();
          },
        },
      ];
    }

    // ROOT LEVEL (7 Clean Enterprise Radial Nodes)
    return [
      {
        id: 'root-pen',
        label: 'Draw',
        subLabel: 'Write & Sketch',
        active: interactionMode === 'DRAW' && tool !== 'eraser',
        accent: '#7c3aed',
        icon: <PenLine className="w-4 h-4" />,
        onSelect: () => {
          setTool(tool === 'eraser' ? 'pen' : tool);
          setInteractionMode('DRAW');
          closeRadial();
        },
      },
      {
        id: 'root-colors',
        label: 'Colors',
        subLabel: 'Ink Palette',
        hasSubmenu: true,
        accent: color,
        icon: (
          <div className="relative flex items-center justify-center">
            <Palette className="w-4 h-4" />
            <span
              className="absolute -bottom-1 -right-1 w-2 h-2 rounded-full ring-1 ring-[#131b36]"
              style={{ backgroundColor: color }}
            />
          </div>
        ),
        onSelect: () => pushRadialLevel('COLORS'),
      },
      {
        id: 'root-tools',
        label: 'Shapes',
        subLabel: 'Tools & Sizes',
        hasSubmenu: true,
        accent: '#7c3aed',
        icon: <Highlighter className="w-4 h-4" />,
        onSelect: () => pushRadialLevel('TOOLS'),
      },
      {
        id: 'root-mouse',
        label: 'Scroll',
        subLabel: 'Pointer Mode',
        active: interactionMode === 'MOUSE',
        accent: '#7c3aed',
        icon: <MousePointer2 className="w-4 h-4" />,
        onSelect: () => {
          setInteractionMode('MOUSE');
          closeRadial();
        },
      },
      {
        id: 'root-cleanup',
        label: 'Clear',
        subLabel: 'Eraser & Undo',
        hasSubmenu: true,
        active: tool === 'eraser' && interactionMode === 'DRAW',
        accent: '#e11d48',
        icon: <Eraser className="w-4 h-4" />,
        onSelect: () => pushRadialLevel('CLEANUP'),
      },
      {
        id: 'root-freeze',
        label: isScreenFrozen ? 'Unlock' : 'Lock UI',
        subLabel: isScreenFrozen ? 'Clicks Locked' : 'Clicks Open',
        active: isScreenFrozen,
        accent: '#d97706',
        icon: isScreenFrozen ? <Lock className="w-4 h-4 text-amber-300" /> : <Unlock className="w-4 h-4" />,
        onSelect: () => {
          toggleScreenFrozen();
          closeRadial();
        },
      },
      {
        id: 'root-exit',
        label: 'Exit',
        subLabel: 'End Session',
        icon: <Power className="w-4 h-4 text-slate-300" />,
        onSelect: () => {
          deactivateAnnotating();
        },
      },
    ];
  }, [
    currentRadialLevel,
    color,
    interactionMode,
    tool,
    strokeWidth,
    canUndo,
    canRedo,
    showAnnotations,
    items.length,
    allBoardsCount,
    isScreenFrozen,
    setColor,
    closeRadial,
    setTool,
    pushRadialLevel,
    setStrokeWidth,
    undo,
    redo,
    setShowAnnotations,
    clearBoard,
    clearAllBoards,
    setInteractionMode,
    toggleScreenFrozen,
    deactivateAnnotating,
  ]);

  if (!isAnnotating || !radialOpen) return null;

  const isRoot = currentRadialLevel === 'ROOT';
  const radius = nodes.length >= 8 ? 114 : 104;
  const hudSize = 304;
  const center = hudSize / 2;

  return (
    <div
      className="fixed inset-0 z-[140] select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          closeRadial();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        closeRadial();
      }}
    >
      {/* Subtle Frost Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 bg-slate-950/10 backdrop-blur-[1px]"
        aria-hidden="true"
      />

      {/* Frosted Enterprise Radial Dial */}
      <div
        className="fixed pointer-events-auto animate-in zoom-in-90 fade-in duration-150"
        style={{
          left: `${radialPos.x - center}px`,
          top: `${radialPos.y - center}px`,
          width: `${hudSize}px`,
          height: `${hudSize}px`,
        }}
      >
        <svg
          width={hudSize}
          height={hudSize}
          viewBox={`0 0 ${hudSize} ${hudSize}`}
          className="absolute inset-0 pointer-events-none drop-shadow-2xl"
        >
          <defs>
            <radialGradient id="lpRadialGlass" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1e1b4b" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
            </radialGradient>
          </defs>

          <circle
            cx={center}
            cy={center}
            r={radius + 36}
            fill="url(#lpRadialGlass)"
            stroke="rgba(255, 255, 255, 0.14)"
            strokeWidth="1"
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth="1"
          />

          {nodes.map((node, idx) => {
            const angle = (-90 + (360 / nodes.length) * idx) * (Math.PI / 180);
            const x1 = center + 42 * Math.cos(angle);
            const y1 = center + 42 * Math.sin(angle);
            const x2 = center + (radius - 26) * Math.cos(angle);
            const y2 = center + (radius - 26) * Math.sin(angle);
            const isActive = hoveredNode?.id === node.id || node.active;
            return (
              <line
                key={node.id}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isActive ? 'rgba(167, 139, 250, 0.55)' : 'rgba(255, 255, 255, 0.08)'}
                strokeWidth={isActive ? '1.5' : '1'}
              />
            );
          })}
        </svg>

        {/* Center Core Hub (Back on sub-menus, Draw/Scroll toggle at Root) */}
        <button
          type="button"
          onClick={() => {
            if (!isRoot) {
              popRadialLevel();
            } else {
              setInteractionMode(interactionMode === 'DRAW' ? 'MOUSE' : 'DRAW');
              closeRadial();
            }
          }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[78px] h-[78px] rounded-full bg-[#1e1b4b] hover:bg-[#312e81] border border-white/20 flex flex-col items-center justify-center text-white shadow-xl transition-transform hover:scale-105 cursor-pointer z-20"
          title={isRoot ? 'Switch between Draw & Scroll' : 'Back to previous ring'}
        >
          {!isRoot ? (
            <>
              <ArrowLeft className="w-4 h-4 text-violet-200 mb-0.5" />
              <span className="text-[11px] font-semibold text-white">Back</span>
            </>
          ) : (
            <>
              {interactionMode === 'DRAW' ? (
                <MousePointer2 className="w-4 h-4 text-slate-200 mb-0.5" />
              ) : (
                <PenLine className="w-4 h-4 text-violet-200 mb-0.5" />
              )}
              <span className="text-[10.5px] font-semibold text-white">
                {interactionMode === 'DRAW' ? 'Scroll' : 'Draw'}
              </span>
              <span
                className="mt-1 w-4 h-1 rounded-full"
                style={{ backgroundColor: color }}
              />
            </>
          )}
        </button>

        {/* Circular Radial Petals */}
        {nodes.map((node, idx) => {
          const angle = (-90 + (360 / nodes.length) * idx) * (Math.PI / 180);
          const nx = center + radius * Math.cos(angle);
          const ny = center + radius * Math.sin(angle);
          const isHighlighted = hoveredNode?.id === node.id || node.active;

          return (
            <button
              key={node.id}
              type="button"
              onMouseEnter={() => setHoveredNode(node)}
              onMouseLeave={() => setHoveredNode(null)}
              onClick={node.onSelect}
              style={{
                left: `${nx}px`,
                top: `${ny}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`group absolute w-[54px] h-[54px] rounded-full border flex flex-col items-center justify-center transition-all duration-150 cursor-pointer z-10 ${
                node.active
                  ? 'bg-[#6d28d9] border-violet-300/70 text-white shadow-lg scale-105'
                  : isHighlighted
                    ? 'bg-white/15 border-white/40 text-white scale-105'
                    : 'bg-white/[0.06] border-white/15 text-slate-200 hover:bg-white/[0.12]'
              }`}
              title={`${node.label}${node.subLabel ? ` (${node.subLabel})` : ''}`}
            >
              <div className="flex items-center justify-center">{node.icon}</div>
              <span className="mt-0.5 text-[9.5px] font-medium leading-none max-w-[46px] truncate">
                {node.label.split(' ')[0]}
              </span>
              {node.hasSubmenu && (
                <ChevronRight className="w-2.5 h-2.5 text-slate-300 absolute top-1.5 right-1.5" />
              )}
            </button>
          );
        })}

        {/* Minimal Contextual Readout */}
        <div className="absolute left-1/2 -bottom-6 -translate-x-1/2 px-3 py-1 rounded-full bg-[#0f172a]/95 border border-white/15 shadow-lg text-center whitespace-nowrap pointer-events-none">
          <span className="text-[11px] font-medium text-slate-200">
            {hoveredNode
              ? `${hoveredNode.label}${hoveredNode.subLabel ? ` · ${hoveredNode.subLabel}` : ''}`
              : !isRoot
                ? `${currentRadialLevel.charAt(0) + currentRadialLevel.slice(1).toLowerCase()} · Click center to go Back`
                : 'Quick Wheel · Right-click anywhere to open'}
          </span>
        </div>
      </div>
    </div>
  );
};
