'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from './AppContext';

export type AnnotationTool = 'pen' | 'highlighter' | 'eraser' | 'arrow' | 'rect' | 'circle' | 'text';
export type InteractionMode = 'DRAW' | 'MOUSE';
export type RadialMenuLevel = 'ROOT' | 'COLORS' | 'TOOLS' | 'SIZES' | 'CLEANUP';

export interface AnnotationPoint {
  x: number;
  y: number;
}

export interface AnnotationItem {
  id: string;
  tool: Exclude<AnnotationTool, 'eraser'>;
  color: string;
  strokeWidth: number;
  points?: AnnotationPoint[];
  start?: AnnotationPoint;
  end?: AnnotationPoint;
  text?: string;
}

export interface ColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const ANNOTATION_COLORS: ColorSwatch[] = [
  { id: 'violet', label: 'LeadPulse Violet', hex: '#7c3aed' },
  { id: 'obsidian', label: 'Obsidian Slate', hex: '#0f172a' },
  { id: 'cobalt', label: 'Cobalt Blue', hex: '#2563eb' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'crimson', label: 'Crimson', hex: '#e11d48' },
  { id: 'amber', label: 'Amber', hex: '#d97706' },
  { id: 'teal', label: 'Teal', hex: '#0891b2' },
  { id: 'magenta', label: 'Royal Iris', hex: '#9333ea' },
];

export const STROKE_SIZES = [
  { id: 'fine', label: 'Fine', hint: '2px', width: 2 },
  { id: 'medium', label: 'Medium', hint: '4px', width: 4 },
  { id: 'bold', label: 'Bold', hint: '8px', width: 8 },
  { id: 'poster', label: 'Marker', hint: '14px', width: 14 },
];

const STORAGE_KEY = 'leadpulse_meeting_annotations_v1';

interface AnnotationContextValue {
  isAnnotating: boolean;
  interactionMode: InteractionMode;
  tool: AnnotationTool;
  color: string;
  strokeWidth: number;
  isScreenFrozen: boolean;
  showAnnotations: boolean;
  radialOpen: boolean;
  radialPos: { x: number; y: number };
  menuStack: RadialMenuLevel[];
  currentRadialLevel: RadialMenuLevel;
  boardKey: string;
  items: AnnotationItem[];
  allBoardsCount: number;
  canUndo: boolean;
  canRedo: boolean;
  activateKalam: (overrideTool?: AnnotationTool) => void;
  deactivateAnnotating: () => void;
  setInteractionMode: (mode: InteractionMode) => void;
  toggleInteractionMode: () => void;
  setTool: (tool: AnnotationTool) => void;
  setColor: (hex: string) => void;
  setStrokeWidth: (w: number) => void;
  setIsScreenFrozen: (frozen: boolean) => void;
  toggleScreenFrozen: () => void;
  setShowAnnotations: (show: boolean) => void;
  openRadialAt: (x: number, y: number, initialLevel?: RadialMenuLevel) => void;
  closeRadial: () => void;
  pushRadialLevel: (level: RadialMenuLevel) => void;
  popRadialLevel: () => void;
  addItem: (item: AnnotationItem) => void;
  eraseItem: (id: string) => void;
  undo: () => void;
  redo: () => void;
  clearBoard: () => void;
  clearAllBoards: () => void;
}

const AnnotationContext = createContext<AnnotationContextValue | undefined>(undefined);

export const AnnotationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { selectedCompany, selectedVertical, activeModule, perspectiveTab } = useApp();

  const [isAnnotating, setIsAnnotating] = useState(false);
  const [interactionMode, setInteractionModeState] = useState<InteractionMode>('DRAW');
  const [tool, setToolState] = useState<AnnotationTool>('pen');
  const [color, setColorState] = useState<string>('#7c3aed');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [isScreenFrozen, setIsScreenFrozen] = useState<boolean>(true);
  const [showAnnotations, setShowAnnotations] = useState<boolean>(true);

  const [radialOpen, setRadialOpen] = useState<boolean>(false);
  const [radialPos, setRadialPos] = useState<{ x: number; y: number }>({ x: 320, y: 320 });
  const [menuStack, setMenuStack] = useState<RadialMenuLevel[]>(['ROOT']);

  const [boards, setBoards] = useState<Record<string, AnnotationItem[]>>({});
  const [redoBoards, setRedoBoards] = useState<Record<string, AnnotationItem[]>>({});
  const [hydrated, setHydrated] = useState(false);

  const boardKey = useMemo(() => {
    const mod = String(activeModule);
    const sub = mod === 'dashboard' || mod === 'overview' ? perspectiveTab : 'DEFAULT';
    return `${selectedCompany}:${selectedVertical}:${mod}:${sub}`;
  }, [selectedCompany, selectedVertical, activeModule, perspectiveTab]);

  // Hydrate saved annotations from localStorage so scroll/page switches preserve plans
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setBoards(parsed);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(boards));
    } catch {
      // ignore quota errors
    }
  }, [boards, hydrated]);

  const items = boards[boardKey] || [];
  const redoStack = redoBoards[boardKey] || [];
  const allBoardsCount = useMemo(
    () => Object.values(boards).reduce((acc, arr) => acc + arr.length, 0),
    [boards]
  );

  const currentRadialLevel: RadialMenuLevel = menuStack[menuStack.length - 1] || 'ROOT';

  const activateKalam = useCallback((overrideTool?: AnnotationTool) => {
    setIsAnnotating(true);
    setShowAnnotations(true);
    setInteractionModeState('DRAW');
    setIsScreenFrozen(true);
    if (overrideTool) {
      setToolState(overrideTool);
    }
  }, []);

  const deactivateAnnotating = useCallback(() => {
    setIsAnnotating(false);
    setRadialOpen(false);
    setMenuStack(['ROOT']);
  }, []);

  const setInteractionMode = useCallback((mode: InteractionMode) => {
    setInteractionModeState(mode);
  }, []);

  const toggleInteractionMode = useCallback(() => {
    setInteractionModeState((prev) => (prev === 'DRAW' ? 'MOUSE' : 'DRAW'));
  }, []);

  const setTool = useCallback((nextTool: AnnotationTool) => {
    setToolState(nextTool);
    setInteractionModeState('DRAW');
    setIsAnnotating(true);
    setShowAnnotations(true);
  }, []);

  const setColor = useCallback((hex: string) => {
    setColorState(hex);
    setToolState((prev) => (prev === 'eraser' ? 'pen' : prev));
    setInteractionModeState('DRAW');
    setIsAnnotating(true);
    setShowAnnotations(true);
  }, []);

  const toggleScreenFrozen = useCallback(() => {
    setIsScreenFrozen((prev) => !prev);
  }, []);

  const openRadialAt = useCallback((x: number, y: number, initialLevel: RadialMenuLevel = 'ROOT') => {
    const pad = 185;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const clampedX = Math.max(pad, Math.min(vw - pad, x));
    const clampedY = Math.max(pad, Math.min(vh - pad, y));
    setRadialPos({ x: clampedX, y: clampedY });
    setMenuStack([initialLevel]);
    setRadialOpen(true);
  }, []);

  const closeRadial = useCallback(() => {
    setRadialOpen(false);
    setMenuStack(['ROOT']);
  }, []);

  const pushRadialLevel = useCallback((level: RadialMenuLevel) => {
    setMenuStack((prev) => (prev[prev.length - 1] === level ? prev : [...prev, level]));
  }, []);

  const popRadialLevel = useCallback(() => {
    setMenuStack((prev) => {
      if (prev.length <= 1) {
        setRadialOpen(false);
        return ['ROOT'];
      }
      return prev.slice(0, -1);
    });
  }, []);

  const addItem = useCallback(
    (item: AnnotationItem) => {
      setBoards((prev) => ({
        ...prev,
        [boardKey]: [...(prev[boardKey] || []), item],
      }));
      setRedoBoards((prev) => ({ ...prev, [boardKey]: [] }));
    },
    [boardKey]
  );

  const eraseItem = useCallback(
    (id: string) => {
      setBoards((prev) => {
        const cur = prev[boardKey] || [];
        if (!cur.some((i) => i.id === id)) return prev;
        return { ...prev, [boardKey]: cur.filter((i) => i.id !== id) };
      });
    },
    [boardKey]
  );

  const undo = useCallback(() => {
    setBoards((prev) => {
      const cur = prev[boardKey] || [];
      if (cur.length === 0) return prev;
      const last = cur[cur.length - 1];
      setRedoBoards((rPrev) => ({
        ...rPrev,
        [boardKey]: [...(rPrev[boardKey] || []), last],
      }));
      return { ...prev, [boardKey]: cur.slice(0, -1) };
    });
  }, [boardKey]);

  const redo = useCallback(() => {
    setRedoBoards((prev) => {
      const curRedo = prev[boardKey] || [];
      if (curRedo.length === 0) return prev;
      const restored = curRedo[curRedo.length - 1];
      setBoards((bPrev) => ({
        ...bPrev,
        [boardKey]: [...(bPrev[boardKey] || []), restored],
      }));
      return { ...prev, [boardKey]: curRedo.slice(0, -1) };
    });
  }, [boardKey]);

  const clearBoard = useCallback(() => {
    setBoards((prev) => {
      if (!(prev[boardKey]?.length)) return prev;
      const copy = { ...prev };
      delete copy[boardKey];
      return copy;
    });
    setRedoBoards((prev) => ({ ...prev, [boardKey]: [] }));
  }, [boardKey]);

  const clearAllBoards = useCallback(() => {
    setBoards({});
    setRedoBoards({});
  }, []);

  // Presenter Keyboard Shortcuts while annotating
  useEffect(() => {
    if (!isAnnotating) return;
    let spaceHeldModeRestore: InteractionMode | null = null;

    const isEditable = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === 'Escape') {
        if (radialOpen) {
          e.preventDefault();
          popRadialLevel();
        }
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setInteractionModeState((cur) => {
          spaceHeldModeRestore = cur;
          return 'MOUSE';
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceHeldModeRestore) {
        setInteractionModeState(spaceHeldModeRestore);
        spaceHeldModeRestore = null;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isAnnotating, radialOpen, popRadialLevel, undo, redo]);

  return (
    <AnnotationContext.Provider
      value={{
        isAnnotating,
        interactionMode,
        tool,
        color,
        strokeWidth,
        isScreenFrozen,
        showAnnotations,
        radialOpen,
        radialPos,
        menuStack,
        currentRadialLevel,
        boardKey,
        items,
        allBoardsCount,
        canUndo: items.length > 0,
        canRedo: redoStack.length > 0,
        activateKalam,
        deactivateAnnotating,
        setInteractionMode,
        toggleInteractionMode,
        setTool,
        setColor,
        setStrokeWidth,
        setIsScreenFrozen,
        toggleScreenFrozen,
        setShowAnnotations,
        openRadialAt,
        closeRadial,
        pushRadialLevel,
        popRadialLevel,
        addItem,
        eraseItem,
        undo,
        redo,
        clearBoard,
        clearAllBoards,
      }}
    >
      {children}
    </AnnotationContext.Provider>
  );
};

export function useAnnotation() {
  const ctx = useContext(AnnotationContext);
  if (!ctx) {
    throw new Error('useAnnotation must be used within an AnnotationProvider');
  }
  return ctx;
}
