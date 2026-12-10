import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  width?: 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
  hideHeader?: boolean;
  resetScrollKey?: string | number | null;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  width = 'xl',
  hideHeader = false,
  resetScrollKey,
}) => {
  const [mounted, setMounted] = useState(false);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      // Always start Drawer cleanly at the top when opened or switched to another record
      const resetScroll = () => {
        if (scrollBodyRef.current) {
          scrollBodyRef.current.scrollTop = 0;
        }
      };
      resetScroll();
      requestAnimationFrame(resetScroll);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, resetScrollKey]);

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  const widthClasses = {
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-[780px]',
    '4xl': 'max-w-4xl',
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-6 sm:pl-10">
        <div
          className={`w-screen ${widthClasses[width]} h-full border-l border-slate-200 bg-[#fcfcfd] shadow-[0_20px_60px_-15px_rgba(15,23,42,0.18)] flex flex-col text-[#0f172a] animate-in slide-in-from-right duration-200`}
        >
          {!hideHeader && (
            <div className="flex items-start justify-between border-b border-[#eef0f6] p-5 bg-white shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  {title}
                </h3>
                {subtitle && (
                  <p className="mt-0.5 text-xs font-semibold text-[#64748b]">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-2 text-[#64748b] hover:bg-slate-100 hover:text-[#0f172a] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}

          {/* Scrollable Content (always anchored top-first on open) */}
          <div
            ref={scrollBodyRef}
            className={hideHeader ? 'flex-1 overflow-y-auto' : 'flex-1 overflow-y-auto p-5'}
          >
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
