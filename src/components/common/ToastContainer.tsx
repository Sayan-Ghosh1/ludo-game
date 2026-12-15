import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../../types/ludo';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const borderClass =
            toast.tone === 'success'
              ? 'border-emerald-500/30'
              : toast.tone === 'warning'
                ? 'border-[#E2C99A]/35'
                : toast.tone === 'error'
                  ? 'border-rose-500/35'
                  : 'border-white/[0.12]';

          const icon =
            toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : toast.tone === 'warning' || toast.tone === 'error' ? (
              <AlertTriangle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  toast.tone === 'error' ? 'text-rose-400' : 'text-[#E2C99A]'
                }`}
              />
            ) : (
              <Info className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
            );

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto rounded-2xl bg-[#111111]/95 backdrop-blur-xl border ${borderClass} px-4 py-3.5 shadow-2xl flex items-start gap-3`}
            >
              {icon}
              <div className="flex-1 min-w-0">
                <p className="font-ui text-sm font-semibold text-white">{toast.title}</p>
                {toast.description && (
                  <p className="font-body text-[13px] text-[#A1A1AA] mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Close notification"
                className="text-zinc-500 hover:text-white p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
