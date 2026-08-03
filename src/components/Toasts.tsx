'use client';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Alert, Check, Info, X } from './icons';

type Tone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  tone: Tone;
  message: string;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi>({
  success: () => {},
  error: () => {},
  info: () => {},
});

export const useToast = () => useContext(ToastContext);

const TONE = {
  success: { icon: Check, cls: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
  error: { icon: Alert, cls: 'border-rose-300 bg-rose-50 text-rose-900' },
  info: { icon: Info, cls: 'border-brand/30 bg-brand-soft text-ink' },
} as const;

let counter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (tone: Tone, message: string) => {
      const id = ++counter;
      setToasts((prev) => [...prev, { id, tone, message }]);
      // שגיאות נשארות ארוך יותר כדי שיהיה זמן לקרוא אותן
      window.setTimeout(() => dismiss(id), tone === 'error' ? 9000 : 4500);
    },
    [dismiss]
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => push('success', m),
      error: (m) => push('error', m),
      info: (m) => push('info', m),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-5 z-[100] flex w-[380px] max-w-[90vw] flex-col gap-2">
        {toasts.map((toast) => {
          const { icon: Icon, cls } = TONE[toast.tone];
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-[13px] shadow-pop ${cls}`}
            >
              <Icon size={16} className="mt-0.5 shrink-0" />
              <p className="flex-1 leading-relaxed">{toast.message}</p>
              <button
                onClick={() => dismiss(toast.id)}
                className="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="סגור"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
