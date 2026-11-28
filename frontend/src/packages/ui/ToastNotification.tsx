import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
  position?: 'top' | 'bottom';
  className?: string;
  theme?: 'dark' | 'wedding-gold';
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss, position = 'bottom', className, theme = 'dark' }) => {
  const defaultPosClass = position === 'top'
    ? 'fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none'
    : 'fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none';

  const isWedding = theme === 'wedding-gold';

  return (
    <div className={className || defaultPosClass}>
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: position === 'top' ? -15 : 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: position === 'top' ? -15 : 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border ${
              isWedding
                ? 'bg-[#FAF4E8]/92 backdrop-blur-2xl border-[#D4AF37]/45 text-[#241C14] shadow-[0_12px_36px_rgba(140,98,35,0.22),inset_0_1px_0_rgba(255,255,255,0.85)]'
                : 'bg-[#12151b]/95 backdrop-blur-md border-white/[0.12] shadow-2xl text-[#f0f2f5]'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isWedding ? 'text-[#9A6715]' : 'text-emerald-400'}`} />}
            {toast.type === 'error' && <XCircle className={`w-4 h-4 shrink-0 mt-0.5 ${isWedding ? 'text-rose-700' : 'text-rose-400'}`} />}
            {toast.type === 'warning' && <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${isWedding ? 'text-[#B8860B]' : 'text-amber-400'}`} />}
            {toast.type === 'info' && <Info className={`w-4 h-4 shrink-0 mt-0.5 ${isWedding ? 'text-[#9A6715]' : 'text-sky-400'}`} />}

            <div className="flex-1 min-w-0">
              <h5 className={`text-xs font-semibold tracking-tight ${isWedding ? 'text-[#241C14] font-serif' : 'text-white'}`}>{toast.title}</h5>
              {toast.message && <p className={`text-[11px] mt-0.5 leading-snug ${isWedding ? 'text-[#6E5B45]' : 'text-white/60'}`}>{toast.message}</p>}
            </div>

            <button
              onClick={() => onDismiss(toast.id)}
              className={`p-0.5 rounded-lg transition-colors ${isWedding ? 'text-[#6E5B45] hover:text-[#241C14]' : 'text-white/40 hover:text-white'}`}
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
