import React from 'react';
import { Check, AlertCircle, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 right-5 z-[60] flex flex-col gap-2.5 max-w-xs w-[calc(100vw-2.5rem)] pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'error'
            ? 'border-red-500/40 bg-[#221414]/95 text-red-100'
            : toast.tone === 'success'
              ? 'border-emerald-500/40 bg-[#14201A]/95 text-emerald-50'
              : 'border-[#C9A25E]/40 bg-[#1D1814]/95 text-[#F5EFE6]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border backdrop-blur-md px-4 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.5)] ${toneStyles}`}
          >
            <span className="mt-0.5 shrink-0">
              {toast.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400" />
              ) : (
                <Check className="w-4 h-4 text-[#DFBF83]" />
              )}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium leading-snug">{toast.text}</p>
              {toast.subtext && (
                <p className="text-xs opacity-75 mt-0.5 leading-snug">{toast.subtext}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
