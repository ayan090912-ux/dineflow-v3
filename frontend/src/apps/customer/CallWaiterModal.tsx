import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Droplet,
  Utensils,
  FileText,
  Receipt,
  PhoneCall,
  Flame,
  Wine,
  X,
  ArrowRight,
} from 'lucide-react';
import { api } from '../../packages/api/client';

export interface CallWaiterModalProps {
  isOpen: boolean;
  onClose: () => void;
  tableNumber: string;
  tableId?: string;
  tableSessionId?: string;
  restaurantId?: string;
  isWeddingCelebration?: boolean;
  hideBillOption?: boolean;
  onRequestSuccess?: (title: string, note?: string) => void;
}

export const CallWaiterModal: React.FC<CallWaiterModalProps> = ({
  isOpen,
  onClose,
  tableNumber,
  tableId,
  tableSessionId,
  restaurantId,
  isWeddingCelebration = false,
  hideBillOption = false,
  onRequestSuccess,
}) => {
  const [note, setNote] = useState('');
  const [submittingType, setSubmittingType] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectOption = async (
    requestType: 'WATER' | 'CUTLERY' | 'NAPKINS' | 'BILL' | 'CALL_WAITER' | 'HOOKAH' | 'BAR',
    customTitle: string
  ) => {
    setSubmittingType(requestType);
    try {
      const station = requestType === 'HOOKAH' ? 'HOOKAH' : requestType === 'BAR' ? 'BAR' : undefined;
      const apiReqType = requestType === 'HOOKAH' ? 'CALL_WAITER' : requestType === 'BAR' ? 'CALL_WAITER' : requestType;
      await api.createCustomerRequest({
        tableNumber,
        tableId,
        tableSessionId,
        restaurantId,
        requestType: apiReqType,
        customTitle,
        station,
        priority: requestType === 'BILL' || requestType === 'CALL_WAITER' || requestType === 'HOOKAH' || requestType === 'BAR' ? 'HIGH' : 'MEDIUM',
        customerNotes: note.trim() || undefined,
      });

      if (onRequestSuccess) {
        onRequestSuccess(customTitle, note.trim());
      }
      setNote('');
      onClose();
    } catch (err: any) {
      console.error('Failed to submit waiter request:', err);
      alert(`Unable to submit request: ${err.message || 'Server error'}`);
    } finally {
      setSubmittingType(null);
    }
  };

  const options = [
    {
      id: 'WATER' as const,
      title: 'Water Service',
      description: 'Chilled or regular table water',
      icon: Droplet,
    },
    {
      id: 'CUTLERY' as const,
      title: 'Cutlery & Plates',
      description: 'Extra forks, spoons, or side plates',
      icon: Utensils,
    },
    {
      id: 'NAPKINS' as const,
      title: 'Napkins & Tissues',
      description: 'Fresh paper or cloth napkins',
      icon: FileText,
    },
    {
      id: 'HOOKAH' as const,
      title: 'Hookah Coal & Heat',
      description: 'Fresh charcoal cubes or shisha adjustment',
      icon: Flame,
    },
    {
      id: 'BAR' as const,
      title: 'Bar & Drink Service',
      description: 'Cocktail recommendations, extra ice or refills',
      icon: Wine,
    },
    {
      id: 'BILL' as const,
      title: 'Request Bill',
      description: 'Check presentation & payment settlement',
      icon: Receipt,
    },
    {
      id: 'CALL_WAITER' as const,
      title: 'Floor Waiter Assistance',
      description: 'General questions, recommendations or help',
      icon: PhoneCall,
    },
  ];

  const visibleOptions = (isWeddingCelebration || hideBillOption)
    ? options.filter((opt) => opt.id !== 'BILL')
    : options;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className={`fixed inset-0 backdrop-blur-md ${isWeddingCelebration ? 'bg-[#241C14]/45' : 'bg-black/80'}`}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2 }}
          className={`relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl z-10 space-y-4 border ${
            isWeddingCelebration
              ? 'bg-[#FAF4E8]/92 backdrop-blur-2xl border-[#D4AF37]/40 text-[#241C14] shadow-[0_24px_64px_rgba(140,98,35,0.22),inset_0_1px_0_rgba(255,255,255,0.85)]'
              : 'liquid-glass-strong bg-[#11151B]/95 border-white/[0.12]'
          }`}
        >
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                isWeddingCelebration
                  ? 'bg-gradient-to-br from-[#D4AF37]/25 to-[#B8860B]/15 border-[#D4AF37]/45 text-[#9A6715]'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-400'
              }`}>
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-semibold tracking-tight ${isWeddingCelebration ? 'text-[#241C14] font-serif' : 'text-white'}`}>
                  {isWeddingCelebration ? 'Call Attendant' : 'Call Staff'}
                </h3>
                <p className={`text-xs mt-0.5 ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/50 font-mono'}`}>
                  Table {tableNumber.replace(/^Table\s*/i, '')} • {isWeddingCelebration ? 'Hospitality Desk' : 'Floor Assistance'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className={`p-1.5 rounded-lg transition-colors ${
                isWeddingCelebration
                  ? 'bg-[#D4AF37]/10 text-[#6E5B45] hover:text-[#241C14] hover:bg-[#D4AF37]/20'
                  : 'bg-white/[0.04] text-white/40 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Service Request Options List */}
          <div className="space-y-2">
            {visibleOptions.map((opt) => {
              const IconComponent = opt.icon;
              const isSelected = submittingType === opt.id;

              return (
                <button
                  key={opt.id}
                  disabled={submittingType !== null}
                  onClick={() => handleSelectOption(opt.id, opt.title)}
                  className={`w-full p-3 rounded-2xl border transition-all flex items-center justify-between text-left group active:scale-[0.99] ${
                    isWeddingCelebration
                      ? isSelected
                        ? 'ring-1 ring-[#B8860B]/60 bg-[#D4AF37]/20 border-[#B8860B]/50'
                        : 'bg-white/65 backdrop-blur-md border-[#D4AF37]/25 hover:bg-white/90 hover:border-[#B8860B]/45 shadow-[0_2px_10px_rgba(140,98,35,0.05)]'
                      : `border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/[0.14] ${
                          isSelected ? 'ring-1 ring-amber-400/50 bg-amber-500/10' : ''
                        }`
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                      isWeddingCelebration
                        ? 'bg-[#F5EBD6]/80 border-[#D4AF37]/30 text-[#9A6715] group-hover:bg-[#D4AF37]/20'
                        : 'bg-white/[0.04] border-white/[0.08] text-white/70 group-hover:text-amber-400'
                    }`}>
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <div>
                      <span className={`font-medium text-xs block ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}`}>{opt.title}</span>
                      <span className={`text-[11px] block ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/40'}`}>{opt.description}</span>
                    </div>
                  </div>

                  {isSelected ? (
                    <span className={`text-xs animate-pulse ${isWeddingCelebration ? 'text-[#9A6715] font-semibold' : 'font-mono text-amber-400'}`}>Notifying...</span>
                  ) : (
                    <ArrowRight className={`w-3.5 h-3.5 group-hover:translate-x-0.5 transition-all ${
                      isWeddingCelebration ? 'text-[#9A6715]/60 group-hover:text-[#9A6715]' : 'text-white/30 group-hover:text-white/70'
                    }`} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Optional Note Input Field - text-[16px] prevents iOS Safari auto-zoom */}
          <div className={`space-y-1.5 pt-2 border-t ${isWeddingCelebration ? 'border-[#D4AF37]/25' : 'border-white/[0.06]'}`}>
            <label className={`block text-[11px] font-medium uppercase tracking-wider ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/50 font-mono'}`}>
              Optional Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Extra ice, warm water, high chair..."
              className={`w-full rounded-xl px-3.5 py-2 text-[16px] sm:text-xs focus:outline-none transition-colors font-medium border ${
                isWeddingCelebration
                  ? 'bg-white/70 border-[#D4AF37]/35 focus:border-[#B8860B] text-[#241C14] placeholder:text-[#8E7A60]'
                  : 'bg-[#080A0D] border-white/[0.08] focus:border-amber-400/60 text-white placeholder:text-white/30'
              }`}
            />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
