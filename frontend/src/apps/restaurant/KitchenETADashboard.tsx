import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Flame,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Pause,
  Play,
  Plus,
  Minus,
  ChefHat,
  Bell,
  BarChart2,
  TrendingUp,
  History,
  X,
  Users,
  UtensilsCrossed,
  ShieldCheck,
  Volume2,
  VolumeX,
  Search,
  RefreshCw,
  RotateCcw,
  Send,
  Layers,
  MessageSquare,
  CheckSquare,
  Zap,
  Coffee,
  HelpCircle,
  Activity,
  ChevronRight,
  LogOut,
  Check,
} from 'lucide-react';
import { Button, Card, Badge, Modal, Input, SearchInput, StatsCard, Avatar, DinelyLogo } from '../../packages/ui';
import { Order, OrderItem, CustomerRequest, getFulfillmentStation, isModuleEnabled } from '../../packages/types';
import { api } from '../../packages/api/client';
import { realtimeBus, RealTimeEventPayload } from '../../packages/api/realtime';

// Web Audio API Synthesizer for Kitchen Chimes & Overdue Alerts
const playKitchenChime = (type: 'NEW_ORDER' | 'OVERDUE' | 'BUMP') => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (type === 'NEW_ORDER') {
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      gain1.gain.setValueAtTime(0.2, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start();
      osc1.stop(ctx.currentTime + 0.3);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15); // E5
      gain2.gain.setValueAtTime(0.2, ctx.currentTime + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(ctx.currentTime + 0.15);
      osc2.stop(ctx.currentTime + 0.45);
    } else if (type === 'OVERDUE') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.setValueAtTime(200, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } else if (type === 'BUMP') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
  } catch (err) {
    // Audio context play blocked
  }
};

export const calculateElapsedTime = (timestamp?: string) => {
  if (!timestamp) return 'Just now';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
};

export const calculateRemainingTime = (order: Order) => {
  if (!order.etaTargetTimestamp) {
    const elapsed = calculateElapsedTime(order.createdAt);
    return { formatted: `Elapsed: ${elapsed}`, isOverdue: false, secondsLeft: 0, progressPct: 100, hasEta: false };
  }
  const target = new Date(order.etaTargetTimestamp).getTime();
  const now = Date.now();
  const diff = Math.floor((target - now) / 1000);

  if (diff < 0) {
    const overdueSecs = Math.abs(diff);
    const mins = Math.floor(overdueSecs / 60);
    const secs = overdueSecs % 60;
    return {
      formatted: `+${mins}:${secs.toString().padStart(2, '0')} LATE`,
      isOverdue: true,
      secondsLeft: diff,
      progressPct: 100,
      hasEta: true,
    };
  } else {
    const mins = Math.floor(diff / 60);
    const secs = diff % 60;
    const totalSecs = (order.estimatedPrepTimeMinutes || 15) * 60;
    const elapsedSecs = totalSecs - diff;
    const progressPct = Math.min(100, Math.max(0, (elapsedSecs / totalSecs) * 100));

    return {
      formatted: `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`,
      isOverdue: false,
      secondsLeft: diff,
      progressPct,
      hasEta: true,
    };
  }
};

interface CookingCountdownProps {
  order: Order;
  onToggleTimer: (orderId: string) => void;
  onOpenHistory: (order: Order) => void;
}

const CookingCountdown: React.FC<CookingCountdownProps> = React.memo(({ order, onToggleTimer, onOpenHistory }) => {
  const [timerData, setTimerData] = useState(() => calculateRemainingTime(order));

  useEffect(() => {
    setTimerData(calculateRemainingTime(order));
    if (order.isTimerPaused) return;

    const interval = setInterval(() => {
      setTimerData(calculateRemainingTime(order));
    }, 1000);
    return () => clearInterval(interval);
  }, [order.etaTargetTimestamp, order.estimatedPrepTimeMinutes, order.isTimerPaused]);

  return (
    <>
      <div className="p-3 bg-white/[0.03] rounded-xl border border-white/10 flex items-center justify-between backdrop-blur-sm">
        <div>
          <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
            {timerData.hasEta ? <Clock className="w-3 h-3 text-orange-400" /> : <Flame className="w-3 h-3 text-sky-400" />}
            {timerData.hasEta ? 'Prep Countdown' : 'Kitchen Active'}
          </span>
          <div
            className={`font-mono tabular-nums ${timerData.hasEta ? 'text-2xl sm:text-[28px] font-semibold tracking-tight leading-none' : 'text-sm font-semibold'} ${
              timerData.isOverdue ? 'text-rose-400' : timerData.hasEta ? 'text-emerald-400' : 'text-sky-300'
            }`}
          >
            {timerData.formatted}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {timerData.hasEta && (
            <Button
              variant="ghost"
              size="sm"
              className="p-1.5 text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg h-7 w-7 transition-colors"
              onClick={() => onToggleTimer(order.id)}
              title={order.isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
            >
              {order.isTimerPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="p-1.5 text-slate-300 hover:text-sky-300 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg h-7 w-7 transition-colors"
            onClick={() => onOpenHistory(order)}
            title="View Ticket History"
          >
            <History className="w-3.5 h-3.5 text-sky-400" />
          </Button>
        </div>
      </div>

      {timerData.hasEta && (
        <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden border border-white/10">
          <div
            className={`h-full transition-all duration-1000 ${
              timerData.isOverdue ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${timerData.progressPct}%` }}
          />
        </div>
      )}
    </>
  );
});

interface KitchenETADashboardProps {
  restaurant?: any;
  orders?: Order[];
  onRefreshOrders?: () => void;
  activeRole?: 'KITCHEN' | 'WAITER' | 'OWNER';
  onLogout?: () => void;
  isEmbedded?: boolean;
}

export const cleanTableBadge = (tbl?: string): string => {
  if (!tbl) return '';
  return tbl.replace(/^(?:(?:table|tbl)[\s_-]*)+/gi, '').trim();
};

export const KitchenETADashboard: React.FC<KitchenETADashboardProps> = ({
  restaurant,
  orders: initialOrders,
  onRefreshOrders,
  activeRole = 'KITCHEN',
  onLogout,
  isEmbedded = false,
}) => {
  const [orders, setOrders] = useState<Order[]>(initialOrders || []);
  const onRefreshOrdersRef = useRef(onRefreshOrders);
  useEffect(() => {
    onRefreshOrdersRef.current = onRefreshOrders;
  }, [onRefreshOrders]);
  const [kitchenFilter, setKitchenFilter] = useState<'ALL' | 'NEW' | 'COOKING' | 'READY' | 'COMPLETED'>('ALL');
  const [cardEtaSelections, setCardEtaSelections] = useState<Record<string, number>>({});

  // Sound preference — stored as ref so mute/unmute does NOT re-register effects
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef(false);
  // Stable set of order IDs for which the NEW_ORDER chime has already played this session
  const notifiedOrderIdsRef = useRef<Set<string>>(new Set());
  // Guards against playing sounds for pre-existing orders on initial page load
  const hasInitializedRef = useRef(false);
  const isFetchingRef = useRef(false);

  // Live Clock Time State
  const [currentTime, setCurrentTime] = useState<string>('');

  // Search Filter State
  const [searchQuery, setSearchQuery] = useState('');

  // Item Prep Checkboxes State (itemId -> boolean)
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  // Modals State
  const [selectedOrderToAccept, setSelectedOrderToAccept] = useState<Order | null>(null);
  const [chosenPrepTime, setChosenPrepTime] = useState<number>(15);
  const [customPrepInput, setCustomPrepInput] = useState<string>('15');
  const [smartEtaData, setSmartEtaData] = useState<{
    recommendedMinutes: number;
    kitchenLoadFactor: string;
    reasons: string[];
  } | null>(null);

  const [selectedOrderForEta, setSelectedOrderForEta] = useState<Order | null>(null);
  const [customEtaInput, setCustomEtaInput] = useState<string>('20');
  const [etaChangeReason, setEtaChangeReason] = useState<string>('');

  const [historyOrder, setHistoryOrder] = useState<Order | null>(null);
  const [isDelayModalOpen, setIsDelayModalOpen] = useState(false);
  const [delayMessage, setDelayMessage] = useState('');

  const [isRecallModalOpen, setIsRecallModalOpen] = useState(false);
  const [bumpedHistory, setBumpedHistory] = useState<Order[]>([]);

  // Toast Feedback
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'info' | 'warning' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Analytics State
  const [analytics, setAnalytics] = useState<any>(null);

  // Customer Requests Fallback (active ONLY when Waiter Terminal module is NOT enabled)
  const hasWaiterTerminal = isModuleEnabled(restaurant, 'waiter');
  const [customerRequests, setCustomerRequests] = useState<CustomerRequest[]>([]);
  const [updatingRequestId, setUpdatingRequestId] = useState<string | null>(null);

  useEffect(() => {
    if (hasWaiterTerminal) {
      setCustomerRequests([]);
      return;
    }
    const restId = restaurant?.id || api.getCurrentRestaurantId() || '';
    if (!restId) return;

    const loadRequests = () => {
      api.getCustomerRequests(restId, undefined, true)
        .then((list) => {
          if (Array.isArray(list)) {
            setCustomerRequests(list.filter((r) => r.status !== 'COMPLETED' && r.status !== 'REJECTED'));
          }
        })
        .catch(() => {});
    };

    loadRequests();
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') loadRequests();
    }, 15000);

    const unsub = realtimeBus.subscribe((event: RealTimeEventPayload) => {
      const evtRestId = event.restaurantId || (event as any).restaurant_id;
      if (evtRestId && String(evtRestId).toLowerCase() !== String(restId).toLowerCase()) return;

      if (event.type === 'service_request_created' || event.type === 'CustomerRequestCreated' || event.type === 'WaiterCalled') {
        const p = ((event as any).data || event) as any;
        const reqId = p.id || p.requestId || `req-${Date.now()}`;
        const newReq: CustomerRequest = {
          id: reqId,
          restaurantId: restId,
          tableNumber: p.tableNumber || p.table_number || 'Table',
          requestType: (p.requestType || p.request_type || 'CALL_WAITER').toUpperCase(),
          customTitle: p.customTitle || p.custom_title,
          customerNotes: p.customerNotes || p.customer_notes,
          status: (p.status || 'PENDING').toUpperCase(),
          priority: (p.priority || 'MEDIUM').toUpperCase() as any,
          requestedAt: p.requestedAt || p.createdAt || p.created_at || new Date().toISOString(),
        };
        setCustomerRequests((prev) => {
          if (prev.some((r) => r.id === newReq.id)) return prev;
          return [newReq, ...prev];
        });
        if (!isMutedRef.current) playKitchenChime('NEW_ORDER');
        showToast(`Customer Request · ${newReq.tableNumber}: ${newReq.customTitle || newReq.requestType}`, 'info');
      } else if (event.type === 'service_request_updated' || event.type === 'CustomerRequestUpdated') {
        const p = ((event as any).data || event) as any;
        const reqId = p.id || p.requestId;
        const nextStatus = (p.status || '').toUpperCase();
        if (!reqId) return;
        if (nextStatus === 'COMPLETED' || nextStatus === 'REJECTED') {
          setCustomerRequests((prev) => prev.filter((r) => r.id !== reqId));
        } else if (nextStatus) {
          setCustomerRequests((prev) =>
            prev.map((r) => (r.id === reqId ? { ...r, status: nextStatus as any } : r))
          );
        }
      }
    });

    return () => {
      clearInterval(poll);
      unsub();
    };
  }, [hasWaiterTerminal, restaurant?.id]);

  const handleKitchenRequestAction = async (reqId: string, nextStatus: 'IN_PROGRESS' | 'COMPLETED') => {
    setUpdatingRequestId(reqId);
    try {
      await api.updateCustomerRequest(reqId, nextStatus, 'Kitchen');
      if (nextStatus === 'COMPLETED') {
        setCustomerRequests((prev) => prev.filter((r) => r.id !== reqId));
        showToast('Customer request marked done', 'success');
      } else {
        setCustomerRequests((prev) =>
          prev.map((r) => (r.id === reqId ? { ...r, status: 'IN_PROGRESS' } : r))
        );
        showToast('Customer request acknowledged', 'info');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to update request', 'warning');
    } finally {
      setUpdatingRequestId(null);
    }
  };

  // Sync initial prop orders only when internal orders are empty
  useEffect(() => {
    if (initialOrders && Array.isArray(initialOrders) && initialOrders.length > 0) {
      setOrders((prev) => (prev.length === 0 ? initialOrders : prev));
    }
  }, [initialOrders]);

  // Clock tick & time updates
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);


  // Keep isMutedRef in sync with isMuted state without causing effect re-registration
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Subscribe to Realtime Bus Events & Background Polling (Scoped by restaurant_id)
  // NOTE: Empty dependency array — this effect registers ONCE and reads mute state via ref
  useEffect(() => {
    const currentRestId = restaurant?.id || api.getCurrentRestaurantId() || '';
    if (currentRestId) {
      if (!api.getCurrentRestaurantId()) {
        api.setCurrentRestaurantId(currentRestId);
      }
      realtimeBus.connect(currentRestId, 'KITCHEN');
    }

    // fetchFreshOrders refreshes data silently. It NEVER plays sound.
    // Sounds are ONLY triggered by genuine backend WS events (order_created).
    const fetchFreshOrders = () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      const restId = currentRestId || restaurant?.id || undefined;
      const bType = ((restaurant as any)?.businessType || '').toUpperCase();
      const isNotWeddingBusiness = bType !== 'WEDDING_ORDERING' && bType !== 'WEDDING_EVENT';
      api.getOrders(restId, { station: 'KITCHEN', excludeEvents: isNotWeddingBusiness }).then((freshOrders) => {
        if (!freshOrders) return;
        const validOrders = (freshOrders || []).filter(
          (o) => !isNotWeddingBusiness || (o.orderType !== 'WEDDING_EVENT' && !o.eventId)
        );
        // Silent data refresh — no sound here, ever
        setOrders(validOrders);
      }).catch(() => {}).finally(() => {
        isFetchingRef.current = false;
      });
    };

    // Initial load is silent (populate existing orders without any alert)
    fetchFreshOrders();
    // Mark initialized after first load so subsequent events can play sound
    setTimeout(() => { hasInitializedRef.current = true; }, 2000);

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchFreshOrders();
      }
    }, 15000);

    // Per-session event deduplication (stable across re-renders, reset only on full effect re-registration)
    const handledEventIds = new Set<string>();

    const unsubscribe = realtimeBus.subscribe((event: RealTimeEventPayload) => {
      const evtRestId = event.restaurantId || (event as any).restaurant_id;
      const currentIdStr = String(currentRestId || '').toLowerCase();
      const restIdStr = restaurant?.id ? String(restaurant.id).toLowerCase() : '';
      const restSlugStr = restaurant?.slug ? String(restaurant.slug).toLowerCase() : '';

      const restMatches =
        !evtRestId ||
        !currentIdStr ||
        String(evtRestId).toLowerCase() === currentIdStr ||
        (restIdStr && String(evtRestId).toLowerCase() === restIdStr) ||
        (restSlugStr && String(evtRestId).toLowerCase() === restSlugStr);

      if (!restMatches) {
        return;
      }
      // Skip events targeted at other stations
      if ((event as any).type === 'FulfillmentTicketUpdated' && (event as any).station && (event as any).station !== 'KITCHEN') {
        return;
      }

      // Targeted ETA Update — update specific ticket without refetching the entire board
      if (event.type === 'ETAUpdated' || (event as any).type === 'ETA_UPDATED') {
        const orderId = (event as any).orderId || (event as any).order_id;
        const mins = (event as any).estimatedPrepTimeMinutes ?? (event as any).estimated_prep_time_minutes;
        const target = (event as any).etaTargetTimestamp ?? (event as any).eta_target_timestamp;
        if (orderId) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    estimatedPrepTimeMinutes: mins !== undefined ? mins : o.estimatedPrepTimeMinutes,
                    etaTargetTimestamp: target !== undefined ? target : o.etaTargetTimestamp,
                  }
                : o
            )
          );
        }
        return;
      }

      // Targeted Order Status Update — no sound, just UI update
      if (event.type === 'order_status_updated' || event.type === 'OrderStatusUpdated') {
        const orderId = (event as any).orderId || (event as any).order_id || (event.data as any)?.id;
        const status = (event as any).status || (event.data as any)?.status;
        const kitchenStatus = (event as any).kitchenStatus || (event as any).kitchen_status || (event.data as any)?.kitchenStatus || (event.data as any)?.kitchen_status;
        const deliveryStatus = (event as any).deliveryStatus || (event as any).delivery_status || (event.data as any)?.deliveryStatus || (event.data as any)?.delivery_status;
        const claimedBy = (event as any).claimedBy || (event as any).claimed_by || (event.data as any)?.claimedBy || (event.data as any)?.claimed_by;
        const waiterRequested = (event as any).kitchenWaiterRequested ?? (event as any).kitchen_waiter_requested ?? (event.data as any)?.kitchenWaiterRequested ?? (event.data as any)?.kitchen_waiter_requested;
        const mins = (event as any).estimatedPrepTimeMinutes ?? (event as any).estimated_prep_time_minutes ?? (event.data as any)?.estimatedPrepTimeMinutes ?? (event.data as any)?.estimated_prep_time_minutes;
        const target = (event as any).etaTargetTimestamp ?? (event as any).eta_target_timestamp ?? (event.data as any)?.etaTargetTimestamp ?? (event.data as any)?.eta_target_timestamp;

        if (orderId) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    status: status || o.status,
                    kitchenStatus: kitchenStatus || o.kitchenStatus,
                    deliveryStatus: deliveryStatus || o.deliveryStatus,
                    claimedBy: claimedBy !== undefined ? claimedBy : o.claimedBy,
                    kitchenWaiterRequested: waiterRequested !== undefined ? waiterRequested : o.kitchenWaiterRequested,
                    estimatedPrepTimeMinutes: mins !== undefined ? mins : o.estimatedPrepTimeMinutes,
                    etaTargetTimestamp: target !== undefined ? target : o.etaTargetTimestamp,
                  }
                : o
            )
          );
        }
        return;
      }

      // Waiter Collected Handover Event
      if (event.type === 'order_collected' || event.type === 'OrderCollected') {
        const orderId = (event as any).orderId || (event as any).order_id;
        const waiterName = (event as any).waiterName || (event as any).waiter_name;
        if (orderId) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    deliveryStatus: 'COLLECTED',
                    claimedBy: waiterName || o.claimedBy || 'Floor Waiter',
                  }
                : o
            )
          );
        }
        return;
      }

      // Waiter Delivered to Table Event
      if (event.type === 'order_delivered' || event.type === 'OrderDelivered') {
        const orderId = (event as any).orderId || (event as any).order_id;
        const station = (event as any).station;
        if (orderId && (!station || station === 'KITCHEN')) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    kitchenStatus: 'COMPLETED',
                    deliveryStatus: 'DELIVERED',
                    status: o.status === 'READY' ? 'DELIVERED' : o.status,
                  }
                : o
            )
          );
        }
        return;
      }

      // Day Closed Reset
      if (event.type === 'DayClosed' || event.type === 'BusinessDayClosed') {
        setOrders([]);
        setBumpedHistory([]);
        notifiedOrderIdsRef.current.clear();
        showToast('Business Day Closed 🌅 Live kitchen queues reset for the new day.', 'info');
        return;
      }

      // Global deduplication by event ID
      const evtId = event.eventId || (event as any).event_id;
      if (evtId && handledEventIds.has(evtId)) {
        return;
      }
      if (evtId) {
        handledEventIds.add(evtId);
        if (handledEventIds.size > 500) {
          const first = Array.from(handledEventIds)[0];
          handledEventIds.delete(first);
        }
      }

      if (event.type === 'order_created' || event.type === 'OrderCreated') {
        const orderId = (event as any).orderId || (event as any).order_id || evtId;
        // Play NEW_ORDER chime once per order per session, only after initial load
        if (hasInitializedRef.current && !isMutedRef.current && orderId && !notifiedOrderIdsRef.current.has(orderId)) {
          notifiedOrderIdsRef.current.add(orderId);
          if (notifiedOrderIdsRef.current.size > 200) {
            const first = Array.from(notifiedOrderIdsRef.current)[0];
            notifiedOrderIdsRef.current.delete(first);
          }
          playKitchenChime('NEW_ORDER');
        }

        // Optimistically append order if it contains kitchen items (zero latency card ingestion)
        const rawOrder = event.data || (event as any).payload || (event as any).order || ((event as any).items ? event : null);
        if (rawOrder && Array.isArray(rawOrder.items)) {
          const hasKitchenItems = rawOrder.items.some((item: any) => getFulfillmentStation(item) === 'KITCHEN');
          if (hasKitchenItems) {
            setOrders((prev) => {
              if (prev.some((o) => o.id === (rawOrder.id || orderId))) return prev;
              return [rawOrder, ...prev];
            });
          }
        }

        // Reload data silently (no sound from fetchFreshOrders)
        fetchFreshOrders();
      } else if (event.type === 'TableMerged') {
        showToast(`🔗 Large Gathering Table Merge: ${event.data?.mergedGroupLabel || 'Tables Combined'}`, 'info');
      } else if (event.type === 'RECONNECTED') {
        // Reconnect: reload data silently
        fetchFreshOrders();
      }
    });

    const unsubStatus = realtimeBus.subscribeStatus((status) => {
      if (status === 'CONNECTED') {
        // Silently refresh data on reconnect — no sound
        fetchFreshOrders();
      }
    });

    return () => {
      clearInterval(pollInterval);
      unsubscribe();
      unsubStatus();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps — mute/unmute managed via isMutedRef, not re-registration


  const [processingOrderIds, setProcessingOrderIds] = useState<Set<string>>(new Set());

  // Direct 1-Click Start Preparing (Simplified Kitchen Workflow)
  const handleStartPreparing = async (order: Order, optionalMins?: number) => {
    if (processingOrderIds.has(order.id)) return;
    setProcessingOrderIds((prev) => new Set(prev).add(order.id));

    const targetTimestamp = optionalMins ? new Date(Date.now() + optionalMins * 60000).toISOString() : undefined;

    // Optimistic local state update
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              kitchenStatus: 'PREPARING',
              status: 'PREPARING',
              estimatedPrepTimeMinutes: optionalMins,
              etaTargetTimestamp: targetTimestamp,
            }
          : o
      )
    );

    try {
      await api.updateFulfillmentTicketStatus(order.id, 'PREPARING', 'KITCHEN');
      await api.updateKitchenStatus(order.id, 'PREPARING', undefined, {
        estimatedPrepTimeMinutes: optionalMins,
        etaTargetTimestamp: targetTimestamp,
      });
      if (optionalMins) {
        try {
          await api.acceptOrder(order.id, optionalMins);
        } catch (_) {}
      }
      if (!isMuted) playKitchenChime('BUMP');
      showToast(
        `Order #${order.id.slice(-4)} started cooking!${optionalMins ? ` (ETA: ${optionalMins}m)` : ''}`,
        'success'
      );
      onRefreshOrdersRef.current?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to start cooking', 'warning');
      onRefreshOrdersRef.current?.();
    } finally {
      setProcessingOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  // Handlers
  const handleOpenAcceptModal = async (order: Order) => {
    setSelectedOrderToAccept(order);
    try {
      const rec = await api.getSmartETARecommendation(order.id);
      setSmartEtaData(rec);
      setChosenPrepTime(rec.recommendedMinutes || 15);
      setCustomPrepInput(String(rec.recommendedMinutes || 15));
    } catch (_) {
      setChosenPrepTime(15);
      setCustomPrepInput('15');
    }
  };

  const handleConfirmAcceptOrder = async () => {
    if (!selectedOrderToAccept) return;
    const finalMins = parseInt(customPrepInput, 10) || chosenPrepTime || 15;
    await handleStartPreparing(selectedOrderToAccept, finalMins);
    setSelectedOrderToAccept(null);
  };

  const handleEtaDelta = async (orderId: string, delta: number) => {
    // 1. Instant optimistic local React state update
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          const currentMins = o.estimatedPrepTimeMinutes || 15;
          const newMins = Math.max(1, currentMins + delta);
          const currentTarget = o.etaTargetTimestamp
            ? new Date(o.etaTargetTimestamp).getTime()
            : Date.now() + currentMins * 60000;
          const newTarget = new Date(currentTarget + delta * 60000).toISOString();
          return {
            ...o,
            estimatedPrepTimeMinutes: newMins,
            etaTargetTimestamp: newTarget,
          };
        }
        return o;
      })
    );
    showToast(`ETA updated by ${delta > 0 ? '+' : ''}${delta} mins for #${orderId}`, 'info');

    // 2. Persist to backend without triggering full-board refetch
    try {
      await api.updateOrderETA(orderId, delta, undefined, `Adjusted by ${delta > 0 ? '+' : ''}${delta} mins`);
    } catch (err) {
      console.error('Failed to update ETA:', err);
    }
  };

  const handleSaveCustomEta = async () => {
    if (!selectedOrderForEta) return;
    const mins = parseInt(customEtaInput, 10);
    if (isNaN(mins) || mins <= 0) return;
    const orderId = selectedOrderForEta.id;
    const reason = etaChangeReason || 'Manual custom ETA set by Chef';

    // 1. Instant optimistic local React state update
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          const newTarget = new Date(Date.now() + mins * 60000).toISOString();
          return {
            ...o,
            estimatedPrepTimeMinutes: mins,
            etaTargetTimestamp: newTarget,
          };
        }
        return o;
      })
    );
    showToast(`ETA set to ${mins} mins for Order #${orderId}`, 'success');
    setSelectedOrderForEta(null);
    setEtaChangeReason('');

    // 2. Persist to backend without triggering full-board refetch
    try {
      await api.updateOrderETA(orderId, mins, reason);
    } catch (err) {
      console.error('Failed to save custom ETA:', err);
    }
  };

  const handleToggleTimer = async (orderId: string) => {
    await api.toggleOrderTimer(orderId);
    onRefreshOrdersRef.current?.();
  };

  const handleMarkReady = async (order: Order) => {
    if (processingOrderIds.has(order.id)) return;
    setProcessingOrderIds((prev) => new Set(prev).add(order.id));
    setWaiterRequestedOrderIds((prev) => new Set(prev).add(order.id));
    const isDelivery = order.orderType === 'DELIVERY' || order.tableNumber === 'DELIVERY';
    try {
      await api.updateFulfillmentTicketStatus(order.id, 'READY', 'KITCHEN');
      await api.updateKitchenStatus(order.id, 'READY');
      if (!isDelivery) {
        await api.requestWaiter(order.id, 'KITCHEN').catch(() => {});
      }
      setBumpedHistory((prev) => [order, ...prev.slice(0, 19)]);
      if (!isMuted) playKitchenChime('BUMP');
      showToast(
        isDelivery
          ? `Order #${order.id.slice(-4)} passed to Delivery Terminal! 🚚`
          : `Order #${order.id.slice(-4)} passed to waiter! ✨`,
        'success'
      );
      onRefreshOrdersRef.current?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to pass order to waiter', 'warning');
      onRefreshOrdersRef.current?.();
    } finally {
      setProcessingOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  const [waiterRequestedOrderIds, setWaiterRequestedOrderIds] = useState<Set<string>>(new Set());

  const handleRequestWaiter = async (order: Order) => {
    if (processingOrderIds.has(order.id)) return;
    setProcessingOrderIds((prev) => new Set(prev).add(order.id));
    setWaiterRequestedOrderIds((prev) => new Set(prev).add(order.id));
    try {
      await api.requestWaiter(order.id, 'KITCHEN');
      showToast(`Waiter requested for Table ${order.tableNumber || 'pass'}! 🔔`, 'success');
      onRefreshOrdersRef.current?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to request waiter', 'warning');
    } finally {
      setProcessingOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };


  const handleRecallOrder = async (order: Order) => {
    await api.updateOrderStatus(order.id, 'IN_KITCHEN');
    setBumpedHistory((prev) => prev.filter((o) => o.id !== order.id));
    showToast(`Order #${order.id} Recalled back to Cooking Grid!`, 'warning');
    setIsRecallModalOpen(false);
    onRefreshOrdersRef.current?.();
  };

  const handleBroadcastDelay = () => {
    if (!delayMessage.trim()) return;
    realtimeBus.emit('BroadcastMessage', {
      data: {
        message: delayMessage,
        sender: 'Chef Head Line',
        timestamp: new Date().toISOString(),
      },
    });
    showToast(`Delay alert broadcasted to all Waiter Terminals!`, 'warning');
    setDelayMessage('');
    setIsDelayModalOpen(false);
  };

  const toggleItemCheck = (itemId: string) => {
    setCheckedItems((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  // Use top-level calculateRemainingTime for remaining time computations

  const getElapsedMinutes = (createdAtStr: string) => {
    const createdMs = new Date(createdAtStr).getTime();
    const nowMs = Date.now();
    return Math.floor((nowMs - createdMs) / 60000);
  };

  // Filtered Orders Logic: ONLY orders containing kitchen items
  const filteredOrders = useMemo(() => {
    return (orders || []).filter((order) => {
      const items = order.items || [];
      const hasKitchenItems = items.some((i) => getFulfillmentStation(i) === 'KITCHEN');
      if (!hasKitchenItems) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesId = (order.id || '').toLowerCase().includes(q);
        const matchesTable = (order.tableNumber || '').toLowerCase().includes(q);
        const matchesCustomer = (order.customerName || '').toLowerCase().includes(q);
        const matchesItem = items.some((i) => (i.name || '').toLowerCase().includes(q));
        return matchesId || matchesTable || matchesCustomer || matchesItem;
      }
      return true;
    });
  }, [orders, searchQuery]);

  const pendingOrders = filteredOrders.filter(
    (o) => (o.kitchenStatus === 'PENDING' || (!o.kitchenStatus && o.status === 'PENDING')) && o.status !== 'CANCELLED' && o.status !== 'DELIVERED' && o.status !== 'COMPLETED'
  );
  const inKitchenOrders = filteredOrders.filter(
    (o) => o.kitchenStatus === 'PREPARING' || o.kitchenStatus === 'ACCEPTED' || (!o.kitchenStatus && (o.status === 'IN_KITCHEN' || o.status === 'PREPARING' || o.status === 'IN_PREPARATION'))
  );
  const readyOrders = filteredOrders.filter((o) => o.kitchenStatus === 'READY' || (!o.kitchenStatus && o.status === 'READY'));
  const completedOrders = filteredOrders.filter((o) => o.kitchenStatus === 'COMPLETED' || o.status === 'DELIVERED' || o.status === 'COMPLETED');

  const overdueCount = (orders || []).filter((o) => (o.kitchenStatus === 'PREPARING' || o.status === 'IN_KITCHEN') && calculateRemainingTime(o).isOverdue).length;

  return (
    <div className={`text-slate-100 flex flex-col font-sans relative w-full overflow-x-hidden selection:bg-emerald-500 selection:text-white ${
      isEmbedded ? 'pb-4' : 'min-h-screen bg-[#07090e] pb-12'
    }`}>
      {/* AMBIENT BACKGROUND GLOWS (Standalone Mode) */}
      {!isEmbedded && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
          <div className="absolute -top-40 left-1/3 w-[500px] h-[500px] rounded-full blur-[140px] bg-emerald-500/10 opacity-70" />
          <div className="absolute top-[40%] -right-20 w-[450px] h-[450px] rounded-full blur-[130px] bg-sky-600/10 opacity-60" />
        </div>
      )}

      {/* Toast Feedback */}
      {toast && !isEmbedded && (
        <div className="fixed top-6 right-6 z-50 p-3.5 rounded-2xl bg-emerald-500/90 backdrop-blur-xl text-slate-950 font-bold text-xs shadow-2xl flex items-center gap-2 border border-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* HEADER BAR (Standalone Terminal Mode) */}
      {!isEmbedded && (
        <header className="bg-[#0b0e14] border-b border-[#1e232e] sticky top-0 z-40 px-3 sm:px-6 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          {/* Brand Header */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
              <ChefHat className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
                <DinelyLogo size="sm" />
                <h1 className="text-xs sm:text-base font-bold text-white tracking-tight uppercase truncate">
                  {restaurant?.name || 'THE START'}
                </h1>
                <Badge variant="brand" className="text-[9px] sm:text-[10px] px-1.5 py-0.2 sm:px-2 sm:py-0.5 bg-emerald-500/25 text-emerald-300 border border-emerald-400/40">
                  KITCHEN
                </Badge>
                <Badge variant="outline" className="hidden xs:inline-flex text-emerald-300 border-emerald-400/30 text-[9px] sm:text-[10px] font-mono">
                  CULINARY KDS
                </Badge>
                <span className="text-[9px] sm:text-[10px] font-mono px-1.5 sm:px-2 py-0.2 sm:py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 hidden sm:block">
                Authoritative culinary bump board, active cooking timers, and runner pass dispatch
              </p>
            </div>
          </div>

          {/* Staff Shift Info & Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 sm:gap-2 bg-white/[0.06] backdrop-blur-md px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-white/15 shadow-sm">
              <div className="hidden xs:block">
                <p className="font-bold text-white text-xs truncate max-w-[80px] sm:max-w-none">Kitchen Staff</p>
                <p className="text-[9px] sm:text-[10px] text-emerald-400 font-mono font-bold">ON SHIFT</p>
              </div>
            </div>

            {/* Clock */}
            <div className="hidden md:flex bg-white/[0.06] backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/15 items-center gap-1.5 font-mono text-slate-200 text-xs">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-tabular">{currentTime}</span>
            </div>

            {/* Audio Chime Toggle */}
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-1.5 sm:p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors border border-white/15 h-7 w-7 sm:h-8 sm:w-8 flex items-center justify-center shrink-0 active:scale-95"
              title={isMuted ? 'Enable Audio Chime' : 'Mute Audio Chime'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>

            {/* Delay Alert */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDelayModalOpen(true)}
              className="text-xs bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20 text-amber-300 flex items-center gap-1 h-7 sm:h-8 px-2 sm:px-3 shrink-0 rounded-xl active:scale-95"
              icon={<AlertTriangle className="w-3.5 h-3.5" />}
            >
              <span className="hidden sm:inline">Delay Alert</span>
            </Button>

            {/* Recall Modal */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsRecallModalOpen(true)}
              className="text-xs bg-white/[0.06] border-white/15 hover:bg-white/[0.12] text-slate-200 flex items-center gap-1 h-7 sm:h-8 px-2 sm:px-3 shrink-0 rounded-xl active:scale-95"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              <span>Recall ({bumpedHistory.length})</span>
            </Button>

            {/* Logout / Exit */}
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await api.logout();
                if (onLogout) onLogout();
                else window.location.href = '/kitchen/login';
              }}
              className="text-xs bg-rose-500/10 border-rose-500/25 hover:bg-rose-500/20 text-rose-300 flex items-center gap-1 sm:gap-1.5 h-7 sm:h-8 px-2 sm:px-3 shrink-0 rounded-xl active:scale-95"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Sign Out</span>
            </Button>
          </div>
        </header>
      )}

      {/* MAIN CONTAINER */}
      <main className={`w-full space-y-4 sm:space-y-6 flex-1 relative z-10 ${
        isEmbedded ? 'p-0' : 'max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6'
      }`}>
        {/* STAGE FILTERS & SEARCH BAR */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#12151b] border border-[#1e232e] p-2.5 sm:p-3 rounded-xl">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none no-scrollbar pb-1 lg:pb-0">
            {[
              { id: 'ALL', label: `Live Queue (${pendingOrders.length + inKitchenOrders.length + readyOrders.length})`, icon: <Flame className="w-3.5 h-3.5 text-emerald-400" /> },
              { id: 'COMPLETED', label: `Shift History (${completedOrders.length})`, icon: <History className="w-3.5 h-3.5 text-slate-400" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setKitchenFilter(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-bold uppercase transition-all duration-200 shrink-0 cursor-pointer active:scale-95 ${
                  kitchenFilter === tab.id
                    ? 'bg-gradient-to-r from-emerald-500/25 to-teal-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.08] border border-white/[0.08]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-xl justify-end">
            <div className="flex-1">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search table, ticket #, dish..."
                className="w-full text-xs"
              />
            </div>

            {isEmbedded && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors border border-white/15 h-8.5 w-8.5 flex items-center justify-center shrink-0 active:scale-95"
                  title={isMuted ? 'Enable Audio Chime' : 'Mute Audio Chime'}
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                </button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsDelayModalOpen(true)}
                  className="text-xs bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20 text-amber-300 flex items-center gap-1 h-8.5 px-2.5 shrink-0 rounded-xl active:scale-95"
                  icon={<AlertTriangle className="w-3.5 h-3.5" />}
                >
                  <span className="hidden sm:inline">Delay</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsRecallModalOpen(true)}
                  className="text-xs bg-white/[0.06] border-white/15 hover:bg-white/[0.12] text-slate-200 flex items-center gap-1 h-8.5 px-2.5 shrink-0 rounded-xl active:scale-95"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  <span>Recall ({bumpedHistory.length})</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* CUSTOMER REQUESTS FALLBACK (Only shown when Waiter Terminal is NOT enabled) */}
        {!hasWaiterTerminal && (
          <div className="bg-[#12151b] border border-amber-500/30 p-4 sm:p-5 rounded-xl space-y-3 shadow-lg">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-sm font-semibold text-white whitespace-nowrap">
                  Customer Requests
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap shrink-0">
                  {customerRequests.length}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Waiter Terminal inactive · Table requests routed to Kitchen
              </span>
            </div>

            {customerRequests.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                No pending customer requests (water, cutlery, napkins, or staff calls appear here live).
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {customerRequests.map((req) => (
                  <div
                    key={req.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                      req.status === 'IN_PROGRESS'
                        ? 'bg-sky-500/10 border-sky-500/35'
                        : 'bg-amber-500/10 border-amber-500/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-white/10 text-white border border-white/15">
                            {req.tableNumber}
                          </span>
                          <span className={`text-[10px] font-mono uppercase font-bold ${
                            req.status === 'IN_PROGRESS' ? 'text-sky-300' : 'text-amber-300'
                          }`}>
                            {req.status === 'IN_PROGRESS' ? 'IN PROGRESS' : 'NEW'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-white mt-1.5 truncate">
                          {req.customTitle || req.requestType.replace(/_/g, ' ')}
                        </p>
                        {req.customerNotes && (
                          <p className="text-[11px] text-slate-300 italic mt-0.5 line-clamp-2">
                            "{req.customerNotes}"
                          </p>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {getElapsedMinutes(req.requestedAt || new Date().toISOString())}m ago
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {req.status !== 'IN_PROGRESS' && (
                        <button
                          type="button"
                          disabled={updatingRequestId === req.id}
                          onClick={() => handleKitchenRequestAction(req.id, 'IN_PROGRESS')}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingRequestId === req.id}
                        onClick={() => handleKitchenRequestAction(req.id, 'COMPLETED')}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ONE-SCREEN OPERATIONAL BOARD */}
        <div className="w-full">
          {/* VIEW: SIMPLE 2-COLUMN KITCHEN PIPELINE */}
          {kitchenFilter !== 'COMPLETED' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {/* SECTION A: ACTIVE ORDERS (NEW + PREPARING) */}
              <div className="bg-[#12151b] border border-[#1e232e] p-5 rounded-xl space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1e232e]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-sm font-semibold text-white whitespace-nowrap">
                      Active Orders
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap shrink-0">
                      {pendingOrders.length + inKitchenOrders.length}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 whitespace-nowrap hidden sm:inline">
                    Kitchen Prep Queue
                  </span>
                </div>

                {pendingOrders.length + inKitchenOrders.length === 0 ? (
                  <div className="p-10 sm:p-12 text-center rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
                    <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
                      <Flame className="w-6 h-6" />
                    </div>
                    <p className="font-semibold text-slate-200 text-sm">Kitchen Queue Clear</p>
                    <p className="text-xs text-slate-400 max-w-xs mx-auto">
                      New food orders appear here instantly. Click Start Preparing, set an optional timer if needed, then Pass to Waiter.
                    </p>
                  </div>
                ) : (
                  [...pendingOrders, ...inKitchenOrders].map((order) => {
                    const isPreparing = order.kitchenStatus === 'PREPARING' || order.status === 'PREPARING';
                    const selectedEta = cardEtaSelections[order.id] || 0;
                    const isOverdue = isPreparing && calculateRemainingTime(order).isOverdue;
                    const kitchenItems = (order.items || []).filter((i) => getFulfillmentStation(i) === 'KITCHEN');
                    return (
                      <div
                        key={order.id}
                        className={`p-4.5 space-y-3.5 shadow-xl transition-all rounded-2xl border liquid-glass-card backdrop-blur-xl ${
                          isOverdue
                            ? 'border-rose-500/80 bg-rose-950/20'
                            : isPreparing
                            ? 'border-sky-500/40 bg-white/[0.04]'
                            : 'border-white/10 hover:border-amber-400/50 bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-mono font-bold text-lg ${isPreparing ? 'text-sky-300' : 'text-amber-400'}`}>
                                {order.id.length > 10 ? `#${order.id.slice(-4)}` : `#${order.id}`}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                                isPreparing
                                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              }`}>
                                {isPreparing ? 'PREPARING' : 'NEW'}
                              </span>
                              {isOverdue && (
                                <span className="text-[9px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded-full animate-pulse">
                                  OVERDUE
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-300 mt-1">
                              {order.customerName || 'Guest'} • {order.orderType === 'PICKUP' || order.tableNumber === 'COUNTER' ? 'Pickup' : 'Dine-in'} • {getElapsedMinutes(order.createdAt)}m ago
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold bg-white/10 text-white border border-white/15 shadow-xs">
                            {order.tableNumber && order.tableNumber !== 'COUNTER' ? (order.tableNumber.startsWith('Table') ? order.tableNumber : `Table ${order.tableNumber}`) : 'Counter Pickup'}
                          </span>
                        </div>

                        {isPreparing && (
                          <CookingCountdown
                            order={order}
                            onToggleTimer={handleToggleTimer}
                            onOpenHistory={setHistoryOrder}
                          />
                        )}

                        {/* Dish Items */}
                        <div className="space-y-1.5 border-y border-white/10 py-3">
                          {kitchenItems.map((item) => {
                            const isChecked = checkedItems[item.id] || false;
                            return (
                              <div
                                key={item.id}
                                onClick={() => toggleItemCheck(item.id)}
                                className={`flex items-center justify-between p-2.5 rounded-xl text-xs cursor-pointer transition-all border ${
                                  isChecked
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 line-through'
                                    : 'bg-white/[0.03] border-white/10 text-white hover:border-white/20 hover:bg-white/[0.06]'
                                }`}
                              >
                                <span className="flex items-center gap-2 font-medium">
                                  <span className={`w-4 h-4 rounded-md border flex items-center justify-center text-[9px] ${isChecked ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'border-white/30'}`}>
                                    {isChecked && '✓'}
                                  </span>
                                  <span>
                                    <strong className="text-amber-400 font-mono">{item.quantity}x</strong> {item.name}
                                  </span>
                                </span>
                              </div>
                            );
                          })}

                          {order.specialInstructions && (
                            <div className="mt-2 text-xs bg-amber-500/10 text-amber-300 p-2.5 rounded-xl border border-amber-500/20 flex items-start gap-2">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400 mt-0.5" />
                              <span><strong>Note:</strong> {order.specialInstructions}</span>
                            </div>
                          )}
                        </div>

                        {/* Optional Timer + 1-Click Action */}
                        {!isPreparing ? (
                          <div className="space-y-2.5 pt-1">
                            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-300 bg-white/[0.02] p-2 rounded-xl border border-white/5">
                              <span className="font-mono flex items-center gap-1.5 text-slate-300">
                                <Clock className="w-3.5 h-3.5 text-amber-400" />
                                <span>Timer (optional):</span>
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setCardEtaSelections((prev) => ({ ...prev, [order.id]: 0 }))}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all border ${
                                    !selectedEta
                                      ? 'bg-white/15 text-white border-white/30'
                                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                                  }`}
                                >
                                  None
                                </button>
                                {[10, 15, 20].map((mins) => {
                                  const isSel = selectedEta === mins;
                                  return (
                                    <button
                                      key={mins}
                                      type="button"
                                      onClick={() =>
                                        setCardEtaSelections((prev) => ({
                                          ...prev,
                                          [order.id]: isSel ? 0 : mins,
                                        }))
                                      }
                                      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all border ${
                                        isSel
                                          ? 'bg-amber-500 text-slate-950 font-bold border-amber-400'
                                          : 'bg-white/5 text-slate-300 border-white/10 hover:border-white/20 hover:bg-white/10'
                                      }`}
                                    >
                                      {mins}m
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <Button
                              variant="brand"
                              size="sm"
                              disabled={processingOrderIds.has(order.id)}
                              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs transition-all shadow-md active:scale-98"
                              onClick={() => handleStartPreparing(order, selectedEta || undefined)}
                              icon={<Flame className="w-3.5 h-3.5" />}
                            >
                              {processingOrderIds.has(order.id)
                                ? 'Starting...'
                                : selectedEta
                                ? `Start Preparing (${selectedEta}m Timer)`
                                : 'Start Preparing'}
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-2.5 pt-1">
                            <div className="flex items-center justify-between bg-white/[0.02] p-2 rounded-xl border border-white/5">
                              <span className="text-[11px] text-slate-300 font-mono">
                                {order.estimatedPrepTimeMinutes ? `Timer (${order.estimatedPrepTimeMinutes}m):` : 'Set Timer (optional):'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="px-2.5 py-0.5 text-[10px] border-white/10 bg-white/5 text-slate-300 hover:text-white rounded-lg h-6.5 transition-colors"
                                  onClick={() => handleEtaDelta(order.id, 5)}
                                >
                                  +5m
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="px-2.5 py-0.5 text-[10px] border-white/10 bg-white/5 text-slate-300 hover:text-white rounded-lg h-6.5 transition-colors"
                                  onClick={() => {
                                    setSelectedOrderForEta(order);
                                    setCustomEtaInput((order.estimatedPrepTimeMinutes || 15).toString());
                                  }}
                                >
                                  Set Timer
                                </Button>
                              </div>
                            </div>

                            <Button
                              variant="brand"
                              size="sm"
                              disabled={processingOrderIds.has(order.id)}
                              className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs transition-all shadow-md active:scale-98"
                              onClick={() => handleMarkReady(order)}
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            >
                              {processingOrderIds.has(order.id)
                                ? 'Passing...'
                                : (order.orderType === 'DELIVERY' || order.tableNumber === 'DELIVERY')
                                ? 'Pass to Delivery'
                                : 'Pass to Waiter'}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* SECTION B: PASSED TO WAITER */}
              <div className="bg-[#12151b] border border-[#1e232e] p-5 rounded-xl space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1e232e]">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-sm font-semibold text-white whitespace-nowrap">
                      Passed to Waiter
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap shrink-0">
                      {readyOrders.length}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 whitespace-nowrap hidden sm:inline">
                    Awaiting Waiter Pickup
                  </span>
                </div>

                {readyOrders.length === 0 ? (
                  <div className="p-10 sm:p-12 text-center rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
                      <UtensilsCrossed className="w-6 h-6" />
                    </div>
                    <p className="font-semibold text-slate-200 text-sm">All Passed Dishes Collected</p>
                    <p className="text-xs text-slate-400 max-w-xs mx-auto">
                      Orders passed to the waiter appear here until delivered to the table.
                    </p>
                  </div>
                ) : (
                  readyOrders.map((order) => (
                    <div
                      key={order.id}
                      className="bg-white/[0.04] backdrop-blur-xl border border-emerald-500/40 p-4.5 space-y-3.5 shadow-xl rounded-2xl liquid-glass-card"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-mono font-bold text-emerald-400 text-lg">#{order.id.length > 10 ? order.id.slice(-4) : order.id}</span>
                          <p className="text-xs text-emerald-300 font-medium mt-1">
                            {(order.orderType === 'DELIVERY' || order.tableNumber === 'DELIVERY') ? 'Passed to Delivery' : 'Passed to Waiter'}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold bg-white/10 text-white border border-white/15 shadow-xs">
                          {(order.orderType === 'DELIVERY' || order.tableNumber === 'DELIVERY')
                            ? 'DELIVERY'
                            : order.tableNumber && order.tableNumber !== 'COUNTER'
                            ? (order.tableNumber.startsWith('Table') ? order.tableNumber : `Table ${order.tableNumber}`)
                            : 'Counter Pickup'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-300 bg-white/[0.02] p-3 rounded-xl border border-white/5 space-y-1.5">
                        {(order.items || []).filter((i) => getFulfillmentStation(i) === 'KITCHEN').map((i) => (
                          <div key={i.id} className="text-slate-200 flex justify-between font-medium">
                            <span>• {i.quantity}x {i.name}</span>
                            <span className="text-emerald-400 font-mono text-[10px] bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">Ready</span>
                          </div>
                        ))}
                      </div>

                      <div className="w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30">
                        <span className="flex items-center gap-1.5 font-mono">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          <span>
                            {(order.orderType === 'DELIVERY' || order.tableNumber === 'DELIVERY')
                              ? 'Delivery Notified • Ready for Rider Pickup'
                              : 'Waiter Notified • Ready for Pickup'}
                          </span>
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
          /* VIEW: COMPLETED SHIFT ORDERS HISTORY */
          <div className="bg-[#12151b] border border-[#1e232e] p-5 lg:p-6 rounded-xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Completed Shift Orders
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Archived kitchen tickets completed during the current business day
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setKitchenFilter('ALL')}
                className="text-xs border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 hover:text-white rounded-xl backdrop-blur-md transition-colors"
              >
                ← Return to Live Orders
              </Button>
            </div>

            {completedOrders.length === 0 ? (
              <div className="p-10 sm:p-12 text-center rounded-xl bg-white/[0.02] border border-white/5 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="font-semibold text-slate-200 text-sm">No Completed Kitchen Orders Yet</p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">Completed kitchen tickets will automatically appear in this ledger.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {completedOrders.map((order) => {
                  const kitchenItems = (order.items || []).filter((i) => getFulfillmentStation(i) === 'KITCHEN');
                  return (
                    <div key={order.id} className="bg-white/[0.03] border border-white/10 p-4 space-y-3 rounded-2xl hover:border-white/20 transition-all liquid-glass-card">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white text-sm">#{order.id.length > 10 ? order.id.slice(-4) : order.id}</span>
                          <span className="bg-white/10 text-slate-200 border border-white/15 text-[10px] font-mono px-2 py-0.5 rounded-full">
                            {(order.tableNumber || '').trim().toLowerCase().startsWith('table') ? order.tableNumber : `Table ${order.tableNumber || ''}`}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          {order.kitchenCompletedAt ? new Date(order.kitchenCompletedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (order.readyAt ? new Date(order.readyAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today')}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300">
                        Guest: {order.customerName || 'Guest'}
                      </p>

                      <div className="p-3 bg-white/[0.02] rounded-xl border border-white/5 space-y-1 font-mono text-xs">
                        {kitchenItems.map((item) => (
                          <div key={item.id} className="flex justify-between items-center text-slate-300">
                            <span><strong className="text-orange-400">{item.quantity}x</strong> {item.name}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[11px]">
                        <span className="text-slate-400 font-mono">Kitchen Status:</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/30 flex items-center gap-1 font-mono text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> COMPLETED
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </div>
      </main>

      {/* MODAL 1: ACCEPT ORDER & SMART ETA */}
      {selectedOrderToAccept && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedOrderToAccept(null)}
          title={`Accept Ticket #${selectedOrderToAccept.id} — Table ${selectedOrderToAccept.tableNumber}`}
        >
          <div className="space-y-4">
            {smartEtaData && (
              <div className="p-3.5 bg-[#0e1117] rounded-xl border border-[#1e232e] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-orange-400" /> Kitchen Prep Time Estimate
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#161b24] text-slate-300 border border-[#242c3d]">
                    {smartEtaData.kitchenLoadFactor} LOAD
                  </span>
                </div>
                <div className="text-2xl font-black text-white font-mono">
                  {smartEtaData.recommendedMinutes} minutes
                </div>
                <ul className="text-xs text-slate-400 space-y-1 pt-1">
                  {smartEtaData.reasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-2">Select Target Prep Time:</label>
              <div className="grid grid-cols-4 gap-2">
                {[10, 15, 20, 30].map((mins) => (
                  <Button
                    key={mins}
                    variant={parseInt(customPrepInput, 10) === mins ? 'brand' : 'outline'}
                    size="md"
                    className="font-mono font-bold"
                    onClick={() => {
                      setChosenPrepTime(mins);
                      setCustomPrepInput(String(mins));
                    }}
                  >
                    {mins} Min
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">Custom Prep Time (minutes):</label>
              <Input
                type="number"
                value={customPrepInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomPrepInput(val);
                  const parsed = parseInt(val, 10);
                  if (!isNaN(parsed) && parsed > 0) {
                    setChosenPrepTime(parsed);
                  }
                }}
                className="bg-[#0a0c10] border-[#1e232e] font-mono text-lg font-bold text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <Button variant="ghost" onClick={() => setSelectedOrderToAccept(null)}>
                Cancel
              </Button>
              <Button variant="brand" onClick={handleConfirmAcceptOrder} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold">
                Confirm & Start Kitchen Timer
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 2: CUSTOM ETA CHANGE */}
      {selectedOrderForEta && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedOrderForEta(null)}
          title={`Adjust Target ETA — Order #${selectedOrderForEta.id}`}
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">New Target ETA (minutes from now):</label>
              <Input
                type="number"
                value={customEtaInput}
                onChange={(e) => setCustomEtaInput(e.target.value)}
                className="bg-[#0a0c10] border-[#1e232e] font-mono text-lg font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">Reason for ETA Change:</label>
              <Input
                type="text"
                placeholder="e.g. Wagyu steak resting, kitchen rush..."
                value={etaChangeReason}
                onChange={(e) => setEtaChangeReason(e.target.value)}
                className="bg-[#0a0c10] border-[#1e232e]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <Button variant="ghost" onClick={() => setSelectedOrderForEta(null)}>
                Cancel
              </Button>
              <Button variant="brand" onClick={handleSaveCustomEta}>
                Save New ETA
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: BROADCAST DELAY ALERT */}
      {isDelayModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsDelayModalOpen(false)}
          title="Broadcast Kitchen Delay to Waiter Terminals"
          description="Send an instant push notification to all active waiter terminals."
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-300">
              Broadcast kitchen delays or ingredient shortages (e.g. "Grill line backed up by 15 mins", "Ribeye out of stock").
            </p>
            <div className="space-y-1">
              <label className="font-bold text-slate-200">Alert Message:</label>
              <Input
                type="text"
                placeholder="e.g. Hot line delay 10 mins due to high rush..."
                value={delayMessage}
                onChange={(e) => setDelayMessage(e.target.value)}
                className="bg-[#0a0c10] border-[#1e232e] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setIsDelayModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="brand" onClick={handleBroadcastDelay} className="bg-amber-500 text-slate-950 font-bold">
                Broadcast Alert Now
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 4: RECALL BUMPED ORDER */}
      {isRecallModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsRecallModalOpen(false)}
          title="Recall Bumped Orders Log"
          description="Un-bump recently completed tickets back to active cooking status."
        >
          <div className="space-y-3 text-xs max-h-96 overflow-y-auto">
            {bumpedHistory.length === 0 ? (
              <p className="text-slate-500 text-center py-6">No recently bumped orders to recall.</p>
            ) : (
              bumpedHistory.map((order) => (
                <div key={order.id} className="p-3 bg-[#0a0c10] rounded-xl border border-[#1e232e] flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-amber-400">#{order.id}</span>
                    <p className="text-[11px] text-slate-400">{(order.tableNumber || '').trim().toLowerCase().startsWith('table') ? order.tableNumber : `Table ${order.tableNumber || ''}`} • {(order.items || []).length} items</p>
                  </div>
                  <Button variant="brand" size="sm" onClick={() => handleRecallOrder(order)} className="text-xs">
                    Recall Ticket
                  </Button>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* MODAL 5: ETA AUDIT HISTORY */}
      {historyOrder && (
        <Modal
          isOpen={true}
          onClose={() => setHistoryOrder(null)}
          title={`ETA Audit History — Ticket #${historyOrder.id}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-[#0a0c10] rounded-xl border border-[#1e232e]">
              <p className="font-bold text-white">Table: {historyOrder.tableNumber}</p>
              <p className="text-slate-400">Current ETA: {historyOrder.estimatedPrepTimeMinutes || 15} mins</p>
            </div>

            <div className="space-y-2">
              {historyOrder.etaHistory && historyOrder.etaHistory.length > 0 ? (
                historyOrder.etaHistory.map((h, i) => (
                  <div key={i} className="p-3 bg-[#12151b] rounded-xl border border-[#1e232e] space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-amber-400">{h.changedBy}</span>
                      <span className="text-[10px] text-slate-500">{new Date(h.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-slate-200">
                      ETA: {h.oldEta}m → <strong className="text-emerald-400">{h.newEta}m</strong>
                    </p>
                    {h.reason && <p className="text-slate-400 italic">"{h.reason}"</p>}
                  </div>
                ))
              ) : (
                <p className="text-slate-500 text-center py-4">No prior ETA adjustments recorded.</p>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setHistoryOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
