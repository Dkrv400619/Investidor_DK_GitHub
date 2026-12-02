import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  title?: string;
  text: string;
  className?: string;
}

/**
 * Ícone (?) que exibe uma explicação clara ao passar o mouse (desktop) ou tocar (celular).
 * Usa Portal com coordenadas de viewport para nunca ser cortado por cards com overflow-hidden.
 */
export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  text,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'top',
  });
  const btnRef = useRef<HTMLButtonElement>(null);

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tooltipW = 272;
    const margin = 12;

    let left = rect.left + rect.width / 2 - tooltipW / 2;
    if (left < margin) left = margin;
    if (left + tooltipW > window.innerWidth - margin) {
      left = window.innerWidth - tooltipW - margin;
    }

    const showBelow = rect.top < 140;
    const top = showBelow ? rect.bottom + 8 : rect.top - 8;
    setCoords({ top, left, placement: showBelow ? 'bottom' : 'top' });
  };

  const handleOpen = () => {
    updatePosition();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const closeOnScrollOrClick = (e: Event) => {
      if (e.type === 'mousedown' && btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', closeOnScrollOrClick, true);
    window.addEventListener('resize', closeOnScrollOrClick);
    document.addEventListener('mousedown', closeOnScrollOrClick);
    return () => {
      window.removeEventListener('scroll', closeOnScrollOrClick, true);
      window.removeEventListener('resize', closeOnScrollOrClick);
      document.removeEventListener('mousedown', closeOnScrollOrClick);
    };
  }, [open]);

  return (
    <span className={`inline-flex items-center align-middle ${className}`}>
      <button
        ref={btnRef}
        type="button"
        onMouseEnter={handleOpen}
        onMouseLeave={() => setOpen(false)}
        onFocus={handleOpen}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          if (open) setOpen(false);
          else handleOpen();
        }}
        aria-label={title ? `Explicação: ${title}` : 'Ver explicação'}
        className="inline-flex items-center justify-center rounded-full text-slate-400 hover:text-violet-500 focus:text-violet-500 transition-colors cursor-help ml-1"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 272,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'none',
            }}
            className="z-[120] pointer-events-none rounded-xl bg-slate-900/95 dark:bg-[#1B2234]/98 backdrop-blur-md border border-violet-500/35 px-3.5 py-2.5 shadow-2xl text-left"
          >
            {title && (
              <p className="text-[11px] font-bold text-violet-300 mb-1 leading-tight">
                {title}
              </p>
            )}
            <p className="text-[11px] text-slate-200 leading-relaxed font-normal">
              {text}
            </p>
          </div>,
          document.body
        )}
    </span>
  );
};
