import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { Button } from './Button';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  theme?: 'dark' | 'wedding-gold';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'md',
  theme = 'dark',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />

          {/* Modal Content Box */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.15 }}
            className={`relative w-full ${widthClasses[maxWidth]} max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden z-10 p-6 font-sans ${
              theme === 'wedding-gold'
                ? 'bg-[#FAF4E8]/92 backdrop-blur-2xl text-[#241C14] border-[#D4AF37]/40 shadow-[0_24px_64px_rgba(140,98,35,0.22),inset_0_1px_0_rgba(255,255,255,0.85)]'
                : 'bg-[#0e1117] text-slate-100 border-[#1e232e]'
            }`}
          >
            <div className="flex items-start justify-between mb-3 shrink-0">
              <div>
                {title && <h3 className={`text-base font-semibold ${theme === 'wedding-gold' ? 'text-[#241C14] font-serif' : 'text-white'}`}>{title}</h3>}
                {description && <p className={`text-xs mt-1 ${theme === 'wedding-gold' ? 'text-[#6E5B45]' : 'text-slate-400'}`}>{description}</p>}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className={`rounded-lg p-1.5 h-7 w-7 ${
                  theme === 'wedding-gold'
                    ? 'text-[#6E5B45] hover:text-[#241C14] hover:bg-[#D4AF37]/15'
                    : 'text-slate-400 hover:text-white hover:bg-[#181d27]'
                }`}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className={`py-2 overflow-y-auto max-h-[calc(92vh-90px)] pr-1 ${theme === 'wedding-gold' ? 'text-[#241C14]' : 'text-slate-300'}`}>{children}</div>

            {footer && (
              <div className={`mt-4 pt-3 border-t flex justify-end gap-2 shrink-0 ${theme === 'wedding-gold' ? 'border-[#D4AF37]/25' : 'border-[#1e232e]'}`}>
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
