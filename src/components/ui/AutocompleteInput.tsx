import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AutocompleteOption {
  value: string;
  label?: string;
  meta?: string;
}

interface AutocompleteInputProps {
  value: string;
  onChange: (val: string) => void;
  onSelectOption?: (option: AutocompleteOption) => void;
  options: (string | AutocompleteOption)[];
  placeholder?: string;
  required?: boolean;
  className?: string;
  emptyHint?: string;
}

export const AutocompleteInput: React.FC<AutocompleteInputProps> = ({
  value,
  onChange,
  onSelectOption,
  options,
  placeholder,
  required,
  className = '',
  emptyHint = 'Digite para criar novo',
}) => {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const normalized = useMemo<AutocompleteOption[]>(() => {
    const seen = new Set<string>();
    const out: AutocompleteOption[] = [];
    for (const opt of options) {
      const item: AutocompleteOption =
        typeof opt === 'string' ? { value: opt, label: opt } : opt;
      const key = item.value.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }, [options]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return normalized.slice(0, 14);
    return normalized
      .filter(
        (o) =>
          o.value.toLowerCase().includes(q) ||
          (o.meta ?? '').toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [normalized, value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setHighlightIdx(0);
  }, [value, open]);

  const selectItem = (item: AutocompleteOption) => {
    onChange(item.value);
    onSelectOption?.(item);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <input
          required={required}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlightIdx((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter' && filtered[highlightIdx]) {
              // Only intercept Enter if user actually navigated or partial-typed
              if (value.trim().toLowerCase() !== filtered[highlightIdx].value.toLowerCase()) {
                e.preventDefault();
                selectItem(filtered[highlightIdx]);
              }
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className={`w-full pr-7 ${className}`}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((o) => !o)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          aria-label="Abrir sugestões"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-56 overflow-y-auto rounded-xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] shadow-xl py-1">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-[11px] text-slate-400">{emptyHint}</div>
          ) : (
            filtered.map((opt, idx) => (
              <button
                key={`${opt.value}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectItem(opt);
                }}
                className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                  idx === highlightIdx
                    ? 'bg-violet-600/15 text-violet-600 dark:text-violet-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2536]'
                }`}
              >
                <span className="truncate">{opt.label ?? opt.value}</span>
                {opt.meta && (
                  <span className="text-[10px] text-slate-400 shrink-0 truncate max-w-[45%]">
                    {opt.meta}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
