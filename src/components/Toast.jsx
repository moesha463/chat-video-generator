import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const VARIANTS = {
  success: { Icon: CheckCircle2, accent: '#22c55e', duration: 3500 },
  error: { Icon: XCircle, accent: '#ef4444', duration: 6000 },
  warning: { Icon: AlertTriangle, accent: '#f5a83a', duration: 5000 },
  info: { Icon: Info, accent: '#3aa3f5', duration: 4000 },
};

/**
 * Provides `toast.success/error/warning/info(message)` to the whole tree via
 * `useToast()`, and renders the stacked notification list. This replaces
 * blocking `alert()` calls so a failed export/import doesn't freeze the UI.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (variant, message) => {
      const id = ++idRef.current;
      const { duration } = VARIANTS[variant] || VARIANTS.info;
      setToasts((list) => [...list, { id, variant, message }]);
      window.setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss]
  );

  const toast = {
    success: (message) => push('success', message),
    error: (message) => push('error', message),
    warning: (message) => push('warning', message),
    info: (message) => push('info', message),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[999] flex flex-col gap-2 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none">
        {toasts.map((t) => {
          const { Icon, accent } = VARIANTS[t.variant] || VARIANTS.info;
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex items-start gap-2.5 bg-[#1a1a1f] border border-white/10 rounded-xl shadow-2xl shadow-black/50 p-3 animate-[toast-in_0.18s_ease-out]"
            >
              <Icon size={18} className="shrink-0 mt-0.5" style={{ color: accent }} />
              <p className="flex-1 text-sm text-white/90 leading-snug">{t.message}</p>
              <button onClick={() => dismiss(t.id)} className="shrink-0 text-white/30 hover:text-white/70 transition-colors">
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/** Returns { success, error, warning, info } toast functions. Must be used within <ToastProvider>. */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Fail soft in case a component ever renders outside the provider during refactors.
    return { success: () => {}, error: () => {}, warning: () => {}, info: () => {} };
  }
  return ctx;
}
