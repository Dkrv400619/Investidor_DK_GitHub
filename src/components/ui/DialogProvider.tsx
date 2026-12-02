import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type DialogTone = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: DialogTone;
}

export interface AlertOptions {
  title?: string;
  message: string;
  okLabel?: string;
  tone?: DialogTone;
}

interface ActiveDialog {
  kind: 'confirm' | 'alert';
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: DialogTone;
  resolve: (result: boolean) => void;
}

interface DialogContextValue {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
  alert: (options: AlertOptions | string) => Promise<void>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);

  const confirm = useCallback((options: ConfirmOptions | string): Promise<boolean> => {
    const opts = typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      setDialog({
        kind: 'confirm',
        title: opts.title ?? 'Confirmar ação',
        message: opts.message,
        confirmLabel: opts.confirmLabel ?? 'Confirmar',
        cancelLabel: opts.cancelLabel ?? 'Cancelar',
        tone: opts.tone ?? 'danger',
        resolve,
      });
    });
  }, []);

  const alert = useCallback((options: AlertOptions | string): Promise<void> => {
    const opts = typeof options === 'string' ? { message: options } : options;
    return new Promise<void>((resolve) => {
      setDialog({
        kind: 'alert',
        title: opts.title ?? 'Aviso',
        message: opts.message,
        confirmLabel: opts.okLabel ?? 'Entendi',
        cancelLabel: '',
        tone: opts.tone ?? 'info',
        resolve: () => resolve(),
      });
    });
  }, []);

  const handleClose = useCallback(
    (result: boolean) => {
      if (!dialog) return;
      const fn = dialog.resolve;
      setDialog(null);
      fn(result);
    },
    [dialog]
  );

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose(false);
      if (e.key === 'Enter') handleClose(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, handleClose]);

  const toneStyles = {
    danger: {
      iconBg: 'bg-rose-500/15 text-rose-500 border-rose-500/30',
      btn: 'bg-rose-600 hover:bg-rose-500 text-white',
      Icon: AlertTriangle,
    },
    warning: {
      iconBg: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
      btn: 'bg-amber-600 hover:bg-amber-500 text-white',
      Icon: AlertTriangle,
    },
    success: {
      iconBg: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
      btn: 'bg-emerald-600 hover:bg-emerald-500 text-white',
      Icon: CheckCircle2,
    },
    info: {
      iconBg: 'bg-violet-500/15 text-violet-500 border-violet-500/30',
      btn: 'bg-violet-600 hover:bg-violet-500 text-white',
      Icon: Info,
    },
  };

  const currentTone = dialog ? toneStyles[dialog.tone] : null;

  return (
    <DialogContext.Provider value={{ confirm, alert }}>
      {children}

      {dialog && currentTone && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) handleClose(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${currentTone.iconBg}`}
                >
                  <currentTone.Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {dialog.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {dialog.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-[#1E2536]">
              {dialog.kind === 'confirm' && (
                <button
                  type="button"
                  onClick={() => handleClose(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#0B0E14] hover:bg-slate-200 dark:hover:bg-[#1E2536] transition-colors"
                >
                  {dialog.cancelLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleClose(true)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold shadow-sm transition-colors ${currentTone.btn}`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}
