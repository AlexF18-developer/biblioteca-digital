import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ToastContext } from './contexts';

const TOAST_DURATION_MS = 4500;
let toastSequence = 0;

const VARIANTS = {
  success: { icon: CheckCircle2, className: 'text-moss', bar: 'bg-moss' },
  error: { icon: AlertTriangle, className: 'text-danger', bar: 'bg-danger' },
  info: { icon: Info, className: 'text-accent', bar: 'bg-accent' },
};

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (type, title, description) => {
      const id = ++toastSequence;
      setToasts((current) => [...current.slice(-3), { id, type, title, description }]);
      timers.current.set(id, setTimeout(() => dismiss(id), TOAST_DURATION_MS));
    },
    [dismiss],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => activeTimers.forEach((timer) => clearTimeout(timer));
  }, []);

  const api = useMemo(
    () => ({
      success: (title, description) => push('success', title, description),
      error: (title, description) => push('error', title, description),
      info: (title, description) => push('info', title, description),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:bottom-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const variant = VARIANTS[toast.type] ?? VARIANTS.info;
            const Icon = variant.icon;
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 24, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 60, transition: { duration: 0.2 } }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className="pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-lift)]"
                role="status"
              >
                <div className="flex items-start gap-3 p-4">
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${variant.className}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{toast.title}</p>
                    {toast.description && <p className="mt-0.5 text-sm text-ink-soft">{toast.description}</p>}
                  </div>
                  <button type="button" onClick={() => dismiss(toast.id)} className="icon-btn -m-1 h-7 w-7" aria-label="Cerrar notificación">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <motion.div
                  className={`absolute bottom-0 left-0 h-0.5 ${variant.bar}`}
                  initial={{ width: '100%' }}
                  animate={{ width: '0%' }}
                  transition={{ duration: TOAST_DURATION_MS / 1000, ease: 'linear' }}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
