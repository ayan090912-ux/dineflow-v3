import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Utensils,
  Search,
  ShoppingBag,
  Clock,
  Sparkles,
  PhoneCall,
  Receipt,
  CheckCircle2,
  Plus,
  Minus,
  X,
  ChevronRight,
  Flame,
  Star,
  MapPin,
  Heart,
  ArrowLeft,
  Share2,
  Lock,
  UserCheck,
  Calendar,
  RefreshCw,
  QrCode,
  Users,
  Wine,
  ShieldCheck,
  BellRing,
  AlertTriangle,
  Trash2,
  Loader2,
  Check,
  Navigation,
  Truck,
  Radio,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  Input,
  Modal,
  Tabs,
  Timeline,
  ToastContainer,
  ToastMessage,
  DinelyLogoMark,
} from '../../packages/ui';
import { useTheme } from '../../packages/theme/ThemeEngine';
import { CallWaiterModal } from './CallWaiterModal';
import { api } from '../../packages/api/client';
import { MenuItem, Order, OrderItem, OrderStatus, Table, Restaurant, TableSession, MenuCategory, getFulfillmentStation, isModuleEnabled } from '../../packages/types';
import { CustomerLiveTracker } from './CustomerLiveTracker';
import { CustomerBillModal } from './CustomerBillModal';
import { realtimeBus } from '../../packages/api/realtime';
import { matchTableNumber, formatStandardTableNumber } from '../../packages/utils/tableUtils';
import { getTenantFromHostname } from '../../packages/utils/tenantResolver';
import { reverseGeocode } from '../../packages/utils/addressGeocoding';
import {
  HookahOption,
  DEFAULT_HOOKAH_BASE_OPTIONS,
  DEFAULT_HOOKAH_HEAD_OPTIONS,
  DEFAULT_HOOKAH_EXTRA_OPTIONS,
  resolveHookahCustomization,
} from '../../packages/utils/hookahConfig';

export type { HookahOption };
export const HOOKAH_BASE_OPTIONS = DEFAULT_HOOKAH_BASE_OPTIONS;
export const HOOKAH_CHILLIM_OPTIONS = DEFAULT_HOOKAH_HEAD_OPTIONS;
export const HOOKAH_EXTRA_ADDONS = DEFAULT_HOOKAH_EXTRA_OPTIONS;

export const isHookahProduct = (item: any): boolean => {
  if (!item) return false;
  const dest = (item.targetDestination || item.target_destination || item.station || '').toUpperCase();
  if (dest === 'HOOKAH' || dest === 'SHISHA') return true;
  if (dest === 'KITCHEN' || dest === 'COOK' || dest === 'CHEF' || dest === 'BAR') return false;
  const name = (item.name || '').toLowerCase().trim();
  const cat = (item.categoryId || item.category || item.categoryName || '').toLowerCase().trim();
  return (
    name.includes('hookah') ||
    name.includes('shisha') ||
    cat.includes('hookah') ||
    cat.includes('shisha') ||
    name === 'rose' ||
    name === 'mint'
  );
};

export const CustomerApp: React.FC<{ tableNumber?: string; restaurantId?: string; restaurant?: Restaurant | null }> = ({
  tableNumber = 'Table 01',
  restaurantId: propRestaurantId,
  restaurant: propRestaurant,
}) => {
  const { theme, formatPrice, setTheme } = useTheme();
  const [currentMenuTab, setCurrentMenuTab] = useState<'FOOD' | 'BAR' | 'HOOKAH'>(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab')?.toUpperCase();
      if (tabParam === 'BAR' || tabParam === 'HOOKAH' || tabParam === 'FOOD') return tabParam as any;
    }
    return 'FOOD';
  });
  const [isAgeConfirmed, setIsAgeConfirmed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('dinely_age_verified') === 'true';
    }
    return false;
  });
  const [latestPlacedOrder, setLatestPlacedOrder] = useState<Order | null>(null);

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [foodCategories, setFoodCategories] = useState<MenuCategory[]>([]);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [selectedServingOption, setSelectedServingOption] = useState<string>('');
  const [selectedHookahBase, setSelectedHookahBase] = useState<HookahOption>(HOOKAH_BASE_OPTIONS[0]);
  const [selectedHookahChillim, setSelectedHookahChillim] = useState<HookahOption>(HOOKAH_CHILLIM_OPTIONS[0]);
  const [selectedHookahAddOns, setSelectedHookahAddOns] = useState<HookahOption[]>([]);

  const [selectedTableNum, setSelectedTableNum] = useState<string>(tableNumber);
  const [currentTable, setCurrentTable] = useState<Table | null>(null);
  const [allRestaurantTables, setAllRestaurantTables] = useState<Table[]>([]);
  const [currentRestaurant, setCurrentRestaurant] = useState<Restaurant | null>(null);
  const [isTableSelectorModalOpen, setIsTableSelectorModalOpen] = useState(false);
  const [isCallWaiterModalOpen, setIsCallWaiterModalOpen] = useState(false);

  // Cart state
  const [cart, setCart] = useState<{ item: MenuItem; quantity: number; notes?: string; servingOption?: string; selectedOptions?: any }[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Active Live Orders
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [currentTableSession, setCurrentTableSession] = useState<TableSession | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [highlightActiveOrders, setHighlightActiveOrders] = useState(false);
  const [isRecentStatusPulse, setIsRecentStatusPulse] = useState(false);
  const [isOrderStatusModalOpen, setIsOrderStatusModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);

  // Online Delivery Mode (via /delivery or ?mode=delivery)
  const isDeliveryMode = typeof window !== 'undefined' && (
    window.location.pathname.toLowerCase().includes('/delivery') ||
    new URLSearchParams(window.location.search).get('mode')?.toLowerCase() === 'delivery' ||
    new URLSearchParams(window.location.search).get('orderType')?.toUpperCase() === 'DELIVERY'
  );
  const [deliveryName, setDeliveryName] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryLandmark, setDeliveryLandmark] = useState('');
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [shareLiveLocation, setShareLiveLocation] = useState(true);
  const [isFetchingGps, setIsFetchingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isLiveGpsSharing, setIsLiveGpsSharing] = useState(false);
  const [deliverySettings, setDeliverySettings] = useState<{
    baseLat?: number | null;
    baseLng?: number | null;
    baseAddress?: string;
    maxDistanceKm: number;
    baseDistanceKm: number;
    baseFee: number;
    perKmFee: number;
    freeAboveSubtotal: number;
  } | null>(null);
  const liveWatchIdRef = React.useRef<number | null>(null);
  const lastGpsSentRef = React.useRef<number>(0);

  const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(a)) * 100) / 100;
  };

  const stopLiveGpsSharing = () => {
    if (liveWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(liveWatchIdRef.current);
      liveWatchIdRef.current = null;
    }
    setIsLiveGpsSharing(false);
  };

  const startLiveGpsSharing = (orderId: string) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    stopLiveGpsSharing();
    setIsLiveGpsSharing(true);
    liveWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setDeliveryCoords({ lat: latitude, lng: longitude, accuracy });
        const now = Date.now();
        if (now - lastGpsSentRef.current >= 5000) {
          lastGpsSentRef.current = now;
          api.updateDeliveryLocation(orderId, {
            latitude,
            longitude,
            accuracy,
            liveLocationEnabled: true,
          }).catch(() => {});
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  useEffect(() => {
    return () => stopLiveGpsSharing();
  }, []);

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('GPS is not supported on this device/browser.');
      return;
    }
    setIsFetchingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setDeliveryCoords({ lat: latitude, lng: longitude, accuracy });
        try {
          const geo = await reverseGeocode(latitude, longitude);
          if (geo?.fullAddress && !deliveryAddress.trim()) {
            setDeliveryAddress(geo.fullAddress);
          } else if (!deliveryAddress.trim()) {
            setDeliveryAddress(`GPS Location (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`);
          }
        } catch {
          if (!deliveryAddress.trim()) {
            setDeliveryAddress(`GPS Location (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`);
          }
        } finally {
          setIsFetchingGps(false);
        }
      },
      (err) => {
        setIsFetchingGps(false);
        setGpsError(err.message || 'Unable to access GPS location. Please allow location permission or enter address manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleScrollToActiveOrders = () => {
    const el = document.getElementById('active-orders-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setHighlightActiveOrders(true);
      setTimeout(() => setHighlightActiveOrders(false), 2000);
    }
  };

  const [isSessionEnded, setIsSessionEnded] = useState(false);
  const [restaurantError, setRestaurantError] = useState<'RESTAURANT_NOT_FOUND' | null>(null);
  const [tableError, setTableError] = useState<'TABLE_NOT_FOUND' | null>(null);

  useEffect(() => {
    async function initCustomerApp() {
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const urlRestParam = urlParams?.get('restaurant') || urlParams?.get('restaurantId') || urlParams?.get('restId') || undefined;
      const urlTableIdParam = urlParams?.get('tableId') || undefined;
      let urlTableNumParam = urlParams?.get('table') || urlParams?.get('tableNumber') || undefined;
      if (!urlTableNumParam && typeof window !== 'undefined') {
        const match = window.location.pathname.match(/\/(?:table|t)\/([^/?#]+)/i);
        if (match && match[1]) {
          urlTableNumParam = decodeURIComponent(match[1]);
        }
      }

      // 1. Purge stale customer state when opening an explicit QR code URL
      if (typeof window !== 'undefined' && (urlRestParam || urlTableIdParam || urlTableNumParam)) {
        setCustomerOrders([]);
        setCurrentTableSession(null);
        setCurrentTable(null);
      }

      // 2. Load restaurant details & menu items
      const r = await loadRestaurantAndMenu();
      if (!r) {
        // Strict isolation: if venue resolution failed (e.g. unknown tenant), stop immediately
        return;
      }
      const targetRestId = r.id;

      // 3. Load table & active session details (or saved delivery orders in delivery mode)
      if (isDeliveryMode) {
        api.getDeliverySettings(targetRestId).then((cfg) => {
          if (cfg) setDeliverySettings(cfg);
        }).catch(() => {});
        try {
          const storageKey = `dinely_delivery_orders_${targetRestId}`;
          const savedIds: string[] = JSON.parse(localStorage.getItem(storageKey) || '[]');
          if (savedIds.length > 0) {
            const fetched = await Promise.all(savedIds.slice(0, 10).map((id) => api.getOrderById(id).catch(() => null)));
            const isFinished = (o: Order) =>
              o.status === 'DELIVERED' ||
              o.status === 'COMPLETED' ||
              o.status === 'CANCELLED' ||
              o.deliveryStatus === 'DELIVERED';
            const activeOnly = fetched.filter((o): o is Order => Boolean(o && o.id && !isFinished(o)));
            localStorage.setItem(storageKey, JSON.stringify(activeOnly.map((o) => o.id)));
            setCustomerOrders(activeOnly);
          }
        } catch {}
      } else {
        await loadTableInfo(urlTableNumParam, targetRestId, urlTableIdParam);
      }
    }

    initCustomerApp();
  }, [typeof window !== 'undefined' ? window.location.search : '']);

  // Reactive Realtime Event Listener & 3-Second Polling bound strictly to (restaurantId, tableId, tableSessionId)
  useEffect(() => {
    const restId = currentRestaurant?.id;
    const tId = currentTable?.id;
    const sId = currentTableSession?.id;

    if (!restId) return;

    realtimeBus.connect(restId, 'CUSTOMER', sId);

    const isOrdersEqual = (a: any[], b: any[]): boolean => {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        const o1 = a[i];
        const o2 = b[i];
        if (
          o1.id !== o2.id ||
          o1.status !== o2.status ||
          o1.kitchenStatus !== o2.kitchenStatus ||
          o1.barStatus !== o2.barStatus ||
          o1.hookahStatus !== o2.hookahStatus ||
          o1.deliveryStatus !== o2.deliveryStatus ||
          o1.paymentStatus !== o2.paymentStatus ||
          o1.totalAmount !== o2.totalAmount ||
          o1.etaTargetTimestamp !== o2.etaTargetTimestamp
        ) {
          return false;
        }
      }
      return true;
    };

    let isFetchingOrders = false;
    const fetchLiveCustomerOrders = () => {
      if (isFetchingOrders || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
        return;
      }
      isFetchingOrders = true;
      if (isDeliveryMode) {
        let savedIds: string[] = [];
        try {
          savedIds = JSON.parse(localStorage.getItem(`dinely_delivery_orders_${restId}`) || '[]');
        } catch {}
        if (savedIds.length === 0) {
          isFetchingOrders = false;
          return;
        }
        Promise.all(savedIds.slice(0, 10).map((id) => api.getOrderById(id).catch(() => null)))
          .then((fetched) => {
            const valid = fetched.filter((o): o is Order => Boolean(o && o.id));
            const stillActiveIds = valid
              .filter(
                (o) =>
                  o.status !== 'DELIVERED' &&
                  o.status !== 'COMPLETED' &&
                  o.status !== 'CANCELLED' &&
                  o.deliveryStatus !== 'DELIVERED'
              )
              .map((o) => o.id);
            try {
              localStorage.setItem(`dinely_delivery_orders_${restId}`, JSON.stringify(stillActiveIds));
            } catch {}
            setCustomerOrders((prev) => (isOrdersEqual(prev, valid) ? prev : valid));
          })
          .catch(() => {})
          .finally(() => {
            isFetchingOrders = false;
          });
        return;
      }
      api.getCustomerOrders(restId, tId || selectedTableNum, sId)
        .then((orders) => {
          if (Array.isArray(orders)) {
            setCustomerOrders((prev) => (isOrdersEqual(prev, orders) ? prev : orders));
          }
        })
        .catch(() => {})
        .finally(() => {
          isFetchingOrders = false;
        });
    };

    fetchLiveCustomerOrders();

    // Adaptive polling: when WebSocket is actively connected, 8s safety heartbeat.
    // If WebSocket is disconnected or reconnecting (common on mobile), poll every 3s.
    const pollInterval = setInterval(() => {
      if (realtimeBus.getStatus() === 'CONNECTED') {
        return;
      }
      fetchLiveCustomerOrders();
    }, 3000);

    const heartbeatInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      fetchLiveCustomerOrders();
    }, 15000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchLiveCustomerOrders();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    const unsubscribe = realtimeBus.subscribe((event) => {
      const evtRestId = event.restaurantId || (event as any).restaurant_id;
      if (evtRestId && restId && String(evtRestId).toLowerCase() !== String(restId).toLowerCase()) {
        return;
      }

      fetchLiveCustomerOrders();

      if (event.type === 'TableSessionClosed' || event.type === 'TableCleared' || event.type === 'table_session_closed') {
        setIsSessionEnded(true);
        setCurrentTableSession(null);
        setCustomerOrders([]);
        addToast('info', 'Session Ended 🧹', 'Your table session has been closed by staff');
        return;
      }

      if (
        event.type === 'menu_item_created' ||
        event.type === 'menu_item_updated' ||
        event.type === 'menu_item_deleted' ||
        event.type === 'menu_item_availability_changed' ||
        event.type === 'MenuItemCreated' ||
        event.type === 'MenuItemUpdated' ||
        event.type === 'MenuItemDeleted'
      ) {
        (api as any).base?.invalidateQueryCache?.('menu:');
        (api as any).base?.invalidateQueryCache?.('categories:');
        api.getMenuItems(restId).then((items) => setMenuItems(items));
        api.getCategories(restId).then((cats) => setFoodCategories(cats));
      }

      setIsRecentStatusPulse(true);
      setTimeout(() => setIsRecentStatusPulse(false), 3500);

      const p = (event as any).payload || (event as any).data || event;
      const oId = p.orderId || p.order_id || p.id || (event as any).orderId || (event as any).order_id || (event as any).id;

      // Instantly update live state from events without waiting for HTTP poll
      if (event.type === 'KitchenStatusUpdated' || event.type === 'kitchen_status_updated') {
        const kStatus = p.kitchenStatus || p.kitchen_status || (event as any).kitchenStatus;
        const pStatus = p.status || (event as any).status;
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) =>
              o.id === oId
                ? { ...o, kitchenStatus: kStatus || o.kitchenStatus, status: pStatus || o.status }
                : o
            )
          );
        }
      } else if (event.type === 'BarStatusUpdated' || event.type === 'bar_status_updated') {
        const bStatus = p.barStatus || p.bar_status || (event as any).barStatus;
        const pStatus = p.status || (event as any).status;
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) =>
              o.id === oId
                ? { ...o, barStatus: bStatus || o.barStatus, status: pStatus || o.status }
                : o
            )
          );
        }
      } else if (event.type === 'HookahStatusUpdated' || event.type === 'hookah_status_updated') {
        const hStatus = p.hookahStatus || p.hookah_status || (event as any).hookahStatus;
        const pStatus = p.status || (event as any).status;
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) =>
              o.id === oId
                ? { ...o, hookahStatus: hStatus || o.hookahStatus, status: pStatus || o.status }
                : o
            )
          );
        }
      } else if (event.type === 'ETAUpdated' || (event as any).type === 'eta_updated') {
        const mins = p.estimatedPrepTimeMinutes ?? p.estimated_prep_time_minutes ?? (event as any).estimatedPrepTimeMinutes;
        const target = p.etaTargetTimestamp ?? p.eta_target_timestamp ?? (event as any).etaTargetTimestamp;
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) =>
              o.id === oId
                ? {
                    ...o,
                    estimatedPrepTimeMinutes: mins !== undefined ? mins : o.estimatedPrepTimeMinutes,
                    etaTargetTimestamp: target !== undefined ? target : o.etaTargetTimestamp,
                  }
                : o
            )
          );
        }
      } else if (event.type === 'OrderReady' || event.type === 'order_ready') {
        const station = (p.station || (event as any).station || '').toUpperCase();
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) => {
              if (o.id !== oId) return o;
              if (station === 'BAR') return { ...o, barStatus: 'READY', status: p.status || o.status };
              if (station === 'HOOKAH') return { ...o, hookahStatus: 'READY', status: p.status || o.status };
              if (station === 'KITCHEN') return { ...o, kitchenStatus: 'READY', status: p.status || o.status };
              return {
                ...o,
                status: p.status || 'READY',
                kitchenStatus: p.kitchenStatus || (o.kitchenStatus ? 'READY' : o.kitchenStatus),
                barStatus: p.barStatus || o.barStatus,
                hookahStatus: p.hookahStatus || o.hookahStatus,
              };
            })
          );
        }
      } else if (event.type === 'OrderDelivered' || event.type === 'order_delivered') {
        const station = (p.station || (event as any).station || '').toUpperCase();
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) => {
              if (o.id !== oId) return o;
              if (station === 'KITCHEN') {
                return { ...o, kitchenStatus: 'COMPLETED', status: p.status || o.status, deliveryStatus: p.deliveryStatus || o.deliveryStatus };
              }
              if (station === 'BAR') {
                return { ...o, barStatus: 'COMPLETED', status: p.status || o.status, deliveryStatus: p.deliveryStatus || o.deliveryStatus };
              }
              if (station === 'HOOKAH') {
                return { ...o, hookahStatus: 'COMPLETED', status: p.status || o.status, deliveryStatus: p.deliveryStatus || o.deliveryStatus };
              }
              return {
                ...o,
                status: p.status || 'DELIVERED',
                deliveryStatus: p.deliveryStatus || 'DELIVERED',
                kitchenStatus: p.kitchenStatus || (o.kitchenStatus ? 'COMPLETED' : o.kitchenStatus),
                barStatus: p.barStatus || (o.barStatus ? 'COMPLETED' : o.barStatus),
                hookahStatus: p.hookahStatus || (o.hookahStatus ? 'COMPLETED' : o.hookahStatus),
              };
            })
          );
        }
      } else if (event.type === 'OrderCompleted' || event.type === 'order_completed') {
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) => (o.id === oId ? { ...o, status: 'COMPLETED', kitchenStatus: 'COMPLETED', barStatus: 'COMPLETED', hookahStatus: 'COMPLETED' } : o))
          );
        }
      } else if (
        event.type === 'order_status_updated' ||
        event.type === 'OrderStatusUpdated' ||
        event.type === 'order_updated' ||
        event.type === 'OrderUpdated'
      ) {
        const newStatus = p.status || (event as any).status;
        const newKitchenStatus = p.kitchenStatus || p.kitchen_status || (event as any).kitchenStatus;
        const newBarStatus = p.barStatus || p.bar_status || (event as any).barStatus;
        const newHookahStatus = p.hookahStatus || p.hookah_status || (event as any).hookahStatus;
        const newDeliveryStatus = p.deliveryStatus || p.delivery_status || (event as any).deliveryStatus;
        const newPaymentStatus = p.paymentStatus || p.payment_status || (event as any).paymentStatus;
        const mins = p.estimatedPrepTimeMinutes ?? p.estimated_prep_time_minutes;
        const target = p.etaTargetTimestamp ?? p.eta_target_timestamp;
        if (oId) {
          setCustomerOrders((prev) =>
            prev.map((o) =>
              o.id === oId
                ? {
                    ...o,
                    status: newStatus || o.status,
                    kitchenStatus: newKitchenStatus || o.kitchenStatus,
                    barStatus: newBarStatus || o.barStatus,
                    hookahStatus: newHookahStatus || o.hookahStatus,
                    deliveryStatus: newDeliveryStatus || o.deliveryStatus,
                    paymentStatus: newPaymentStatus || o.paymentStatus,
                    estimatedPrepTimeMinutes: mins !== undefined ? mins : o.estimatedPrepTimeMinutes,
                    etaTargetTimestamp: target !== undefined ? target : o.etaTargetTimestamp,
                  }
                : o
            )
          );
        }
      }
    });

    return () => {
      clearInterval(pollInterval);
      clearInterval(heartbeatInterval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      unsubscribe();
    };
  }, [currentRestaurant?.id, currentTable?.id, currentTableSession?.id, selectedTableNum]);

  const loadTableInfo = async (explicitTableNum?: string, explicitRestId?: string, explicitTableId?: string) => {
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const pathParts = pathname.split('/').filter(Boolean);
    let pathTableIdParam: string | undefined = undefined;
    let pathTableNumParam: string | undefined = undefined;
    if (pathParts.length >= 2) {
      if (pathParts[0] === 'table' || pathParts[0] === 't') {
        pathTableNumParam = decodeURIComponent(pathParts[1]);
      } else if (pathParts[0] === 'qr' || pathParts[0] === 'customer' || pathParts[0] === 'order') {
        pathTableIdParam = pathParts.length >= 3 ? pathParts[2] : pathParts[1];
      }
    }

    const domainResolution = getTenantFromHostname();
    // Host Authority: Ignore injected restaurant query parameters when on a tenant subdomain
    const urlRestParam = domainResolution.isTenantSubdomain ? undefined : (urlParams?.get('restaurant') || urlParams?.get('restaurantId') || urlParams?.get('restId') || urlParams?.get('restaurant_id'));
    const restId = (domainResolution.isTenantSubdomain && currentRestaurant?.id)
      ? currentRestaurant.id
      : (explicitRestId || currentRestaurant?.id || urlRestParam || api.getCurrentRestaurantId() || undefined);
    const urlTableIdParam = explicitTableId || urlParams?.get('tableId') || pathTableIdParam || undefined;
    const urlTableParam = urlParams?.get('table') || urlParams?.get('tableNumber') || pathTableNumParam;
    const rawTableStr = explicitTableNum || urlTableParam || (urlTableIdParam ? undefined : selectedTableNum);

    if (!restId) return;

    let tbls: Table[] = [];
    try {
      tbls = await api.getTables(restId);
      setAllRestaurantTables(tbls);
    } catch (e) {
      console.error('Failed to load restaurant tables:', e);
    }

    let tbl: Table | undefined;
    if (urlTableIdParam) {
      tbl = tbls.find((t) => t.id === urlTableIdParam);
    }
    if (!tbl && rawTableStr) {
      tbl = tbls.find(
        (t) => t.id === rawTableStr || (t.tableNumber && matchTableNumber(t.tableNumber, rawTableStr)) || t.tableNumber === rawTableStr
      );
    }

    // QR Security Verification:
    // If a specific table was requested in the URL, it MUST exist in this restaurant.
    // Cross-tenant injection (table from another restaurant or invalid table) triggers 403/404 error screen.
    const isExplicitTableRequest = Boolean(urlTableParam || urlTableIdParam || explicitTableId || explicitTableNum);
    if (isExplicitTableRequest && !tbl) {
      setTableError('TABLE_NOT_FOUND');
      return;
    }

    // Default fallback when visiting the restaurant customer root without a table query param
    if (!tbl && tbls.length > 0) {
      tbl = tbls[0];
    }

    const displayTableNum = tbl ? tbl.tableNumber : (rawTableStr ? formatStandardTableNumber(rawTableStr) : 'Table 01');
    const resolvedTableId = tbl ? tbl.id : (urlTableIdParam || `tbl-${restId}-${displayTableNum.toLowerCase().replace(/\s+/g, '_')}`);

    if (selectedTableNum !== displayTableNum) {
      setSelectedTableNum(displayTableNum);
    }
    if (tbl) {
      setCurrentTable(tbl);
    }

    try {
      const session = await api.getOrCreateTableSession(restId, resolvedTableId, displayTableNum);
      if (session) {
        const lastSessionKey = `dinely_session_${restId}_${resolvedTableId}`;
        const prevSessionId = typeof window !== 'undefined' ? sessionStorage.getItem(lastSessionKey) : null;
        if (prevSessionId && prevSessionId !== session.id) {
          setCart([]);
          setCustomerOrders([]);
          setIsSessionEnded(false);
        }
        if (typeof window !== 'undefined') {
          sessionStorage.setItem(lastSessionKey, session.id);
        }

        setCurrentTableSession(session);

        await loadInitialOrder(session.id, restId, displayTableNum);
      }
    } catch (err: any) {
      console.error('Table session creation rejected:', err);
      // Backend returned 403 Forbidden or 404 Not Found (Cross-tenant security block)
      setTableError('TABLE_NOT_FOUND');
      return;
    }
  };


  const loadRestaurantAndMenu = async (): Promise<Restaurant | null> => {
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const pathParts = pathname.split('/').filter(Boolean);

    let pathRestParam: string | undefined = undefined;
    let pathTableIdParam: string | undefined = undefined;

    if (pathParts.length >= 2 && (pathParts[0] === 'qr' || pathParts[0] === 'customer' || pathParts[0] === 'order')) {
      if (pathParts.length >= 3) {
        pathRestParam = pathParts[1];
        pathTableIdParam = pathParts[2];
      } else if (pathParts.length === 2) {
        pathTableIdParam = pathParts[1];
      }
    }

    const domainResolution = getTenantFromHostname();
    // Host Authority: query overrides are only allowed on platform domains or localhost
    const urlTenantParam = domainResolution.isTenantSubdomain ? null : (urlParams?.get('tenant') || urlParams?.get('slug'));
    const urlRestParam = domainResolution.isTenantSubdomain ? null : (urlParams?.get('restaurant') || urlParams?.get('restaurantId') || urlParams?.get('restId') || urlParams?.get('restaurant_id') || pathRestParam);
    const urlTableIdParam = urlParams?.get('tableId') || pathTableIdParam;

    let r: Restaurant | null = null;

    // 1. Resolve strictly from Tenant Subdomain (e.g. the-dunk.dinely.food -> the-dunk)
    if (domainResolution.isTenantSubdomain && domainResolution.slug) {
      r = await api.resolveRestaurantBySlug(domainResolution.slug);
      if (!r) {
        // Strict multi-tenant isolation: Never fallback on unknown tenant subdomains
        setRestaurantError('RESTAURANT_NOT_FOUND');
        return null;
      }
    } else {
      // 2. Resolve from explicit query parameter override (platform domain or dev only)
      if (!r && urlTenantParam) {
        r = await api.resolveRestaurantBySlug(urlTenantParam);
      }

      // 3. Resolve from explicit restaurant ID param (or prop fallback)
      const effectiveRestParam = urlRestParam || propRestaurantId;
      if (!r && effectiveRestParam) {
        r = await api.getRestaurantDetails(effectiveRestParam);
      }

      // 3b. Direct restaurant object prop fallback (e.g. Demo sandbox)
      if (!r && propRestaurant) {
        r = propRestaurant;
      }

      // 4. Resolve from table ID if encoded with restaurant ID (tbl-{restaurantId}-table_XX)
      if (!r && urlTableIdParam) {
        const match = urlTableIdParam.match(/^tbl-(.+?)-(?:table_|tbl_)/);
        if (match && match[1]) {
          r = await api.getRestaurantDetails(match[1]);
        }
      }
    }

    if (r) {
      setRestaurantError(null);
      setCurrentRestaurant(r);
      api.currentRestaurantId = r.id;
      if (r.theme) {
        setTheme({
          ...r.theme,
          restaurantName: r.name,
          currency: r.theme.currency || r.currency || 'INR (₹)',
        });
      }
      const [items, cats] = await Promise.all([
        api.getMenuItems(r.id),
        api.getCategories(r.id),
      ]);
      setMenuItems(items);
      setFoodCategories(cats);
      await loadInitialOrder(undefined, r.id);
    } else {
      setRestaurantError('RESTAURANT_NOT_FOUND');
    }
    return r || null;
  };

  const handleCheckInAndUnlockTable = async () => {
    if (!currentTable) return;
    await api.checkInReservedTable(currentTable.id);
    addToast('success', 'Table Unlocked', `Welcome ${currentTable.reservationDetails?.reservedForName || 'Guest'}. You may now order.`);
    await loadTableInfo();
  };

  const handleSwitchMenuTab = (tab: 'FOOD' | 'BAR' | 'HOOKAH') => {
    setCurrentMenuTab(tab);
    setActiveCategory('all');
    if (tab !== 'FOOD') {
      setDietaryFilter('ALL');
    }
  };

  const getTableStorageKey = (restId?: string, tableNum?: string) => {
    const rId = restId || currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    const tNum = (tableNum || selectedTableNum || tableNumber || 'Table 01').toLowerCase().replace(/\s+/g, '');
    return `dinely_customer_active_orders_${rId}_${tNum}`;
  };

  const saveCustomerOrderId = (orderId: string, restId?: string, tableNum?: string) => {
    try {
      const key = getTableStorageKey(restId, tableNum);
      const listA: string[] = JSON.parse(localStorage.getItem(key) || '[]');
      if (!listA.includes(orderId)) {
        listA.unshift(orderId);
        localStorage.setItem(key, JSON.stringify(listA));
      }
    } catch (e) {
      console.error('Failed to save customer order ID', e);
    }
  };

  const getSavedCustomerOrderIds = (restId?: string, tableNum?: string): string[] => {
    try {
      const key = getTableStorageKey(restId, tableNum);
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch (e) {
      return [];
    }
  };

  const removeSavedCustomerOrderId = (orderId: string, restId?: string, tableNum?: string) => {
    try {
      const key = getTableStorageKey(restId, tableNum);
      const list: string[] = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify(list.filter((id) => id !== orderId)));
    } catch (e) {
      console.error('Failed to remove customer order ID', e);
    }
  };

  const loadInitialOrder = async (targetSessionId?: string, overrideRestId?: string, explicitTableNum?: string) => {
    const restId = overrideRestId || currentRestaurant?.id || api.getCurrentRestaurantId();
    if (!restId) return;

    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const urlTableParam = urlParams?.get('table') || urlParams?.get('tableNumber') || urlParams?.get('tableId');
    const activeTableStr = explicitTableNum || (urlTableParam ? formatStandardTableNumber(urlTableParam) : selectedTableNum || tableNumber || 'Table 01');
    const activeSessionId = targetSessionId || currentTableSession?.id;

    if (!activeSessionId) {
      setCustomerOrders([]);
      return;
    }

    const tableOrds = await api.getCustomerOrders(restId, currentTable?.id || activeTableStr, activeSessionId);
    tableOrds.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setCustomerOrders(tableOrds);
  };

  const addToast = (type: ToastMessage['type'], title: string, message?: string) => {
    const id = `toast-${Date.now()}`;
    // Keep at most 1 active toast to strictly prevent notification stacking
    setToasts([{ id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const lastAddTapTimeRef = React.useRef<number>(0);

  const handleUpdateItemQuantity = (itemId: string, newQuantity: number) => {
    setCart((prev) => {
      if (newQuantity <= 0) {
        return prev.filter((c) => c.item.id !== itemId);
      }
      return prev.map((c) => (c.item.id === itemId ? { ...c, quantity: newQuantity } : c));
    });
  };

  const handleDirectAddItem = (item: MenuItem) => {
    if (item.isAvailable === false) return;
    const now = Date.now();
    if (now - lastAddTapTimeRef.current < 150) return; // Prevent duplicate rapid taps
    lastAddTapTimeRef.current = now;

    if (isHookahProduct(item)) {
      setSelectedItem(item);
      setQuantity(1);
      setSelectedServingOption('');
      setSelectedHookahBase(HOOKAH_BASE_OPTIONS[0]);
      setSelectedHookahChillim(HOOKAH_CHILLIM_OPTIONS[0]);
      setSelectedHookahAddOns([]);
      setSpecialInstructions('');
      return;
    }

    if (item.servingOptions && item.servingOptions.length > 0) {
      setSelectedItem(item);
      setQuantity(1);
      setSelectedServingOption(item.servingOptions[0]);
      setSpecialInstructions('');
      return;
    }
    const station = getFulfillmentStation(item);
    const itemToAdd = {
      ...item,
      targetDestination: station,
    };
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) => (c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { item: itemToAdd, quantity: 1 }];
    });

    // Provide subtle non-blocking micro-feedback directly on the card button
    setRecentlyAddedId(item.id);
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === item.id ? null : curr));
    }, 1100);
  };

  const handleAddToCart = () => {
    if (!selectedItem) return;
    const isHookah = isHookahProduct(selectedItem);
    const station = isHookah ? 'HOOKAH' : getFulfillmentStation(selectedItem);

    let addOnPrice = 0;
    let hookahNotes = '';
    let selectedOptions: any = undefined;

    if (isHookah) {
      addOnPrice =
        selectedHookahBase.price +
        selectedHookahChillim.price +
        selectedHookahAddOns.reduce((sum, a) => sum + a.price, 0);

      const parts = [
        selectedHookahBase.name !== 'Regular Water Base' ? `Base: ${selectedHookahBase.name}` : null,
        selectedHookahChillim.name !== 'Classic Clay Head' ? `Head: ${selectedHookahChillim.name}` : null,
        selectedHookahAddOns.length > 0 ? `Add-ons: ${selectedHookahAddOns.map((a) => a.name).join(', ')}` : null,
      ].filter(Boolean);
      hookahNotes = parts.join(' • ');

      selectedOptions = {
        base: selectedHookahBase.name,
        chillim: selectedHookahChillim.name,
        addOns: selectedHookahAddOns.map((a) => a.name),
        hookahConfig: parts.join(' | ') || 'Regular Water Base',
      };
    }

    const itemToAdd = {
      ...selectedItem,
      price: selectedItem.price + addOnPrice,
      targetDestination: station,
    };

    const combinedNotes = [
      hookahNotes,
      selectedServingOption ? `Serving: ${selectedServingOption}` : '',
      specialInstructions.trim(),
    ].filter(Boolean).join(' • ');

    setCart((prev) => {
      const existing = prev.find(
        (c) => c.item.id === selectedItem.id && (c.notes || '') === combinedNotes
      );
      if (existing) {
        return prev.map((c) =>
          c.item.id === selectedItem.id && (c.notes || '') === combinedNotes
            ? { ...c, quantity: c.quantity + quantity }
            : c
        );
      }
      return [
        ...prev,
        {
          item: itemToAdd,
          quantity,
          notes: combinedNotes,
          servingOption: selectedServingOption,
          selectedOptions,
        },
      ];
    });

    setRecentlyAddedId(selectedItem.id);
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === selectedItem.id ? null : curr));
    }, 1100);

    setSelectedItem(null);
    setQuantity(1);
    setSpecialInstructions('');
    setSelectedServingOption('');
    setSelectedHookahBase(HOOKAH_BASE_OPTIONS[0]);
    setSelectedHookahChillim(HOOKAH_CHILLIM_OPTIONS[0]);
    setSelectedHookahAddOns([]);
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || isSubmittingOrder) return;
    setIsSubmittingOrder(true);

    const subtotal = cart.reduce((sum, c) => sum + c.item.price * c.quantity, 0);
    const taxRatePercent = typeof currentRestaurant?.taxPercentage === 'number' ? currentRestaurant.taxPercentage : 5.0;
    const tax = Math.round(subtotal * (taxRatePercent / 100) * 100) / 100;
    const total = Math.round((subtotal + tax + (isDeliveryMode ? cartPricing.delivFee : 0)) * 100) / 100;

    const orderItems: OrderItem[] = cart.map((c, idx) => {
      const isHookah = isHookahProduct(c.item);
      const station = isHookah ? 'HOOKAH' : getFulfillmentStation(c.item);
      return {
        id: `oi-${Date.now()}-${idx}`,
        menuItemId: c.item.id,
        name: c.item.name,
        quantity: c.quantity,
        price: c.item.price,
        notes: c.notes,
        selectedOptions: c.selectedOptions,
        targetDestination: station,
        isAlcoholic: c.item.isAlcoholic || station === 'BAR',
        alcoholPercentage: c.item.alcoholPercentage,
        glassSize: c.item.glassSize || c.item.bottleSize,
      };
    });

    const hasBarItems = orderItems.some((i) => i.targetDestination === 'BAR');
    const hasKitchenItems = orderItems.some((i) => i.targetDestination === 'KITCHEN');
    const hasHookahItems = orderItems.some((i) => i.targetDestination === 'HOOKAH');
    const activeStations = [
      hasKitchenItems && 'KITCHEN',
      hasBarItems && 'BAR',
      hasHookahItems && 'HOOKAH',
    ].filter(Boolean);
    const targetDest: 'KITCHEN' | 'BAR' | 'HOOKAH' | 'MIXED' =
      activeStations.length > 1 ? 'MIXED' : (activeStations[0] as 'KITCHEN' | 'BAR' | 'HOOKAH') || 'KITCHEN';

    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    const isNoTable = currentRestaurant?.hasTables === false;

    if (isDeliveryMode) {
      if (!deliveryName.trim()) {
        addToast('error', 'Name Required', 'Please enter your name for delivery.');
        setIsSubmittingOrder(false);
        return;
      }
      if (!deliveryPhone.trim()) {
        addToast('error', 'Phone Required', 'Please enter your phone number so our rider can reach you.');
        setIsSubmittingOrder(false);
        return;
      }
      if (!deliveryAddress.trim() && !deliveryCoords) {
        addToast('error', 'Address or GPS Required', 'Please enter your delivery address or tap Use GPS Location.');
        setIsSubmittingOrder(false);
        return;
      }
      if (
        deliverySettings &&
        typeof deliverySettings.baseLat === 'number' &&
        typeof deliverySettings.baseLng === 'number' &&
        deliveryCoords
      ) {
        const distKm = haversineKm(deliverySettings.baseLat, deliverySettings.baseLng, deliveryCoords.lat, deliveryCoords.lng);
        if (deliverySettings.maxDistanceKm > 0 && distKm > deliverySettings.maxDistanceKm) {
          addToast('error', 'Outside Delivery Zone', `Your location (${distKm.toFixed(1)} km away) is beyond our ${deliverySettings.maxDistanceKm} km limit.`);
          setIsSubmittingOrder(false);
          return;
        }
      }
    }

    try {
      const clientOrderId = `ord-cli-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const newOrd = await api.createOrder({
        id: clientOrderId,
        idempotencyKey: clientOrderId,
        restaurantId: restId,
        tableId: isDeliveryMode ? undefined : currentTable?.id,
        tableNumber: isDeliveryMode ? 'DELIVERY' : (isNoTable ? 'COUNTER' : selectedTableNum),
        tableSessionId: isDeliveryMode ? undefined : currentTableSession?.id,
        orderType: isDeliveryMode ? 'DELIVERY' : (isNoTable ? 'PICKUP' : 'DINE_IN'),
        customerName: isDeliveryMode ? deliveryName.trim() : 'Guest',
        customerPhone: isDeliveryMode ? deliveryPhone.trim() : undefined,
        deliveryMeta: isDeliveryMode
          ? {
              customerPhone: deliveryPhone.trim(),
              deliveryAddress: deliveryAddress.trim() || `GPS (${deliveryCoords?.lat.toFixed(5)}, ${deliveryCoords?.lng.toFixed(5)})`,
              landmark: deliveryLandmark.trim() || undefined,
              latitude: deliveryCoords?.lat ?? null,
              longitude: deliveryCoords?.lng ?? null,
              accuracy: deliveryCoords?.accuracy ?? null,
              liveLocationEnabled: Boolean(shareLiveLocation),
            }
          : undefined,
        items: orderItems,
        totalAmount: total,
        status: 'PENDING',
        targetDestination: targetDest,
        paymentStatus: 'UNPAID',
      });

      if (isDeliveryMode) {
        try {
          const key = `dinely_delivery_orders_${restId}`;
          const prevIds: string[] = JSON.parse(localStorage.getItem(key) || '[]');
          localStorage.setItem(key, JSON.stringify([newOrd.id, ...prevIds.filter((x) => x !== newOrd.id)].slice(0, 10)));
        } catch {}
        if (shareLiveLocation) {
          startLiveGpsSharing(newOrd.id);
        }
      } else {
        saveCustomerOrderId(newOrd.id, restId, selectedTableNum);
      }

      setCustomerOrders((prev) => [newOrd, ...prev.filter((o) => o.id !== newOrd.id)]);
      setCart([]);
      setIsCartOpen(false);
      setLatestPlacedOrder(newOrd);

      const routedTo = [
        hasKitchenItems && 'Kitchen KDS',
        hasBarItems && 'Bar Terminal',
        hasHookahItems && 'Hookah Terminal',
      ].filter(Boolean).join(' & ');

      addToast(
        'success',
        isDeliveryMode
          ? 'Delivery Order Placed'
          : newOrd.pickupCode
          ? `Pickup Code: ${newOrd.pickupCode}`
          : 'Order Transmitted',
        isDeliveryMode
          ? `Order ${newOrd.displayOrderNumber || '#' + newOrd.id.slice(-4)} received by Delivery Terminal!`
          : newOrd.pickupCode
          ? `Order confirmed! Show code ${newOrd.pickupCode} at counter.`
          : `Order ${newOrd.displayOrderNumber || '#' + newOrd.id} routed to ${routedTo || 'Kitchen'}`.trim()
      );
    } catch (err: any) {
      console.error('Order checkout failed:', err);
      addToast('error', 'Unable to Place Order', err?.message || 'Server network error. Please check connection and try again.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };


  const handleCallWaiter = () => {
    setIsCallWaiterModalOpen(true);
  };

  const handleRequestBill = async () => {
    await api.requestBill(
      selectedTableNum,
      currentRestaurant?.id,
      currentTable?.id,
      currentTableSession?.id
    );
    addToast('success', 'Bill Requested', `Your waiter is bringing the check for ${selectedTableNum}.`);
  };

  const subtotal = cart.reduce((sum, c) => sum + c.item.price * c.quantity, 0);
  const totalCartCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const cartPricing = (() => {
    const taxPct = typeof currentRestaurant?.taxPercentage === 'number' ? currentRestaurant.taxPercentage : 5;
    const taxAmt = Math.round(subtotal * (taxPct / 100) * 100) / 100;
    let distKm: number | null = null;
    let delivFee = 0;
    let outOfRange = false;
    if (isDeliveryMode && deliverySettings) {
      if (
        typeof deliverySettings.baseLat === 'number' &&
        typeof deliverySettings.baseLng === 'number' &&
        deliveryCoords
      ) {
        distKm = haversineKm(deliverySettings.baseLat, deliverySettings.baseLng, deliveryCoords.lat, deliveryCoords.lng);
        outOfRange = deliverySettings.maxDistanceKm > 0 && distKm > deliverySettings.maxDistanceKm;
        if (deliverySettings.freeAboveSubtotal > 0 && subtotal >= deliverySettings.freeAboveSubtotal) {
          delivFee = 0;
        } else {
          delivFee = Math.round(
            (deliverySettings.baseFee + Math.max(0, distKm - deliverySettings.baseDistanceKm) * deliverySettings.perKmFee) * 100
          ) / 100;
        }
      } else if (deliverySettings.freeAboveSubtotal > 0 && subtotal >= deliverySettings.freeAboveSubtotal) {
        delivFee = 0;
      } else {
        delivFee = deliverySettings.baseFee || 0;
      }
    }
    const grandTotal = Math.round((subtotal + taxAmt + delivFee) * 100) / 100;
    return { taxPct, taxAmt, distKm, delivFee, outOfRange, grandTotal };
  })();

  const hasBarDivision = Boolean(currentRestaurant?.hasBar === true || currentRestaurant?.businessType === 'BAR');
  const hasHookahDivision = Boolean(currentRestaurant?.hasHookah !== false && isModuleEnabled(currentRestaurant, 'hookah'));

  // Filter Items
  const filteredItems = menuItems.filter((item) => {
    const isHookahItem = item.targetDestination === 'HOOKAH' || getFulfillmentStation(item) === 'HOOKAH';
    const isBarItem = !isHookahItem && (item.targetDestination === 'BAR' || item.isAlcoholic || item.barCategory !== undefined);

    if (currentMenuTab === 'HOOKAH') {
      if (!isHookahItem) return false;
    } else if (currentMenuTab === 'BAR') {
      if (!isBarItem) return false;
    } else {
      if (isHookahItem || isBarItem) return false;
    }

    let matchesCat = activeCategory === 'all';
    if (!matchesCat) {
      const activeClean = activeCategory.toLowerCase().trim();

      if (currentMenuTab === 'HOOKAH') {
        const itemCatId = (item.categoryId || '').toLowerCase().trim();
        const itemCat = ((item as any).category || '').toLowerCase().trim();
        const itemDesc = (item.description || '').toLowerCase();
        const itemName = (item.name || '').toLowerCase();

        if (activeClean === 'flavours' || activeClean === 'flavors') {
          matchesCat =
            itemCatId.includes('flavor') ||
            itemCatId.includes('flavour') ||
            itemCatId.includes('classic') ||
            itemCatId.includes('hookah') ||
            itemCatId.includes('shisha') ||
            itemCat.includes('flavor') ||
            itemCat.includes('flavour') ||
            itemCat.includes('classic') ||
            itemCat.includes('shisha') ||
            itemName.includes('flavor') ||
            itemName.includes('flavour') ||
            itemName.includes('apple') ||
            itemName.includes('mint') ||
            itemName.includes('grape') ||
            itemName.includes('berry') ||
            itemName.includes('watermelon') ||
            itemCatId === 'flavours' ||
            itemCatId === 'flavors';
        } else if (activeClean === 'exotic-blends' || activeClean === 'exotic blends') {
          matchesCat =
            itemCatId.includes('exotic') ||
            itemCatId.includes('blend') ||
            itemCat.includes('exotic') ||
            itemCat.includes('blend') ||
            itemName.includes('blend') ||
            itemName.includes('exotic') ||
            itemName.includes('special') ||
            itemDesc.includes('blend') ||
            itemDesc.includes('exotic');
        } else if (activeClean === 'herbal' || activeClean === 'herbal & tobacco-free') {
          matchesCat =
            itemCatId.includes('herbal') ||
            itemCatId.includes('tobacco-free') ||
            itemCatId.includes('nicotine-free') ||
            itemCat.includes('herbal') ||
            itemCat.includes('tobacco-free') ||
            itemName.includes('herbal') ||
            itemName.includes('tobacco-free') ||
            itemDesc.includes('herbal') ||
            itemDesc.includes('tobacco-free') ||
            itemDesc.includes('nicotine');
        } else if (activeClean === 'ice-base' || activeClean === 'ice base' || activeClean === 'ice base & addons') {
          matchesCat =
            itemCatId.includes('ice') ||
            itemCatId.includes('addon') ||
            itemCatId.includes('add-on') ||
            itemCat.includes('ice') ||
            itemCat.includes('addon') ||
            itemName.includes('ice base') ||
            itemName.includes('ice') ||
            itemName.includes('addon') ||
            itemDesc.includes('ice base') ||
            itemDesc.includes('ice tip') ||
            itemDesc.includes('crushed ice');
        } else if (activeClean === 'accessories') {
          matchesCat =
            itemCatId.includes('accessor') ||
            itemCatId.includes('coal') ||
            itemCatId.includes('pipe') ||
            itemCatId.includes('head') ||
            itemCatId.includes('foil') ||
            itemCat.includes('accessor') ||
            itemCat.includes('coal') ||
            itemCat.includes('pipe') ||
            itemName.includes('coal') ||
            itemName.includes('pipe') ||
            itemName.includes('head') ||
            itemName.includes('accessory') ||
            itemName.includes('accessories');
        } else {
          matchesCat =
            itemCatId === activeClean ||
            itemCat === activeClean ||
            itemCatId.includes(activeClean) ||
            itemCat.includes(activeClean);
        }
      } else {
        const itemCatId = (item.categoryId || '').toLowerCase().trim();
        const itemBarCat = (item.barCategory || '').toLowerCase().trim();
        const matchingCategoryObj = foodCategories.find(
          (c) => c.id.toLowerCase() === activeClean || c.name.toLowerCase() === activeClean
        );
        const catName = matchingCategoryObj ? matchingCategoryObj.name.toLowerCase() : '';
        const catId = matchingCategoryObj ? matchingCategoryObj.id.toLowerCase() : '';

        matchesCat =
          itemCatId === activeClean ||
          itemBarCat === activeClean ||
          (catId !== '' && itemCatId === catId) ||
          (catName !== '' && (itemCatId === catName || itemBarCat === catName));
      }
    }

    // Dietary filter strictly applies only to Food dishes (Hookah & Bar are non-food)
    const isVegItem = item.isVegetarian !== false && item.dietaryType !== 'NON_VEG';
    const matchesDietary =
      currentMenuTab !== 'FOOD' ||
      dietaryFilter === 'ALL' ||
      (dietaryFilter === 'VEG' && isVegItem) ||
      (dietaryFilter === 'NON_VEG' && !isVegItem);

    const matchesQuery =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.brand && item.brand.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesDietary && matchesQuery;
  });

  if (restaurantError === 'RESTAURANT_NOT_FOUND') {
    return (
      <div className="min-h-screen bg-[#0b0d11] text-[#f0f2f5] flex flex-col justify-between p-6 w-full max-w-md mx-auto border-x border-white/[0.08] relative font-sans box-border overflow-x-hidden">
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
        <div className="space-y-6 text-center my-auto">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-medium uppercase bg-white/[0.04] text-white/60 border border-white/[0.08]">
              404 Venue Not Found
            </span>
            <h2 className="text-xl font-semibold text-white">Venue Not Found</h2>
            <p className="text-xs text-white/50 max-w-xs mx-auto leading-relaxed">
              The venue or restaurant you are looking for does not exist or is no longer active on Dinely. Please check the URL or ask staff for assistance.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (tableError === 'TABLE_NOT_FOUND') {
    return (
      <div className="min-h-screen bg-[#0b0d11] text-[#f0f2f5] flex flex-col justify-between p-6 w-full max-w-md mx-auto border-x border-white/[0.08] relative font-sans box-border overflow-x-hidden">
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
        <div className="space-y-6 text-center my-auto">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <QrCode className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-medium uppercase bg-white/[0.04] text-white/60 border border-white/[0.08]">
              Table Code Error
            </span>
            <h2 className="text-xl font-semibold text-white">Unrecognized Table Code</h2>
            <p className="text-xs text-white/50 max-w-xs mx-auto leading-relaxed">
              The table specified in this QR code could not be verified. Please request assistance from our floor staff.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // RESERVED TABLE BLOCK SCREEN
  const isTableReserved = currentTable && (currentTable.status === 'RESERVED' || !!currentTable.reservationDetails);

  if (isTableReserved) {
    return (
      <div className="min-h-screen bg-[#0b0d11] text-[#f0f2f5] flex flex-col justify-between p-6 w-full max-w-md mx-auto border-x border-white/[0.08] relative font-sans box-border overflow-x-hidden">
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

        <div className="space-y-6 text-center my-auto">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-medium uppercase bg-white/[0.04] text-white/60 border border-white/[0.08]">
              Table Reserved
            </span>
            <h2 className="text-xl font-semibold text-white">{selectedTableNum} is Reserved</h2>
            <p className="text-xs text-white/50">
              {currentTable.section || 'Main Dining Room'} • Capacity: {currentTable.capacity} Guests
            </p>
          </div>

          <div className="bg-[#12151b] border border-white/[0.08] p-5 rounded-xl space-y-3 text-left">
            <div className="flex items-center gap-2 text-white/80 font-medium text-xs">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>Reservation Details</span>
            </div>

            <div className="space-y-1 text-xs text-white/60 font-mono">
              <p>Guest: <strong className="text-white font-sans">{currentTable.reservationDetails?.reservedForName || 'Private Guest'}</strong></p>
              <p>Time: <strong className="text-amber-300 font-sans">{currentTable.reservationDetails?.reservationTime || '7:30 PM'}</strong></p>
              <p>Party: <strong className="text-white font-sans">{currentTable.reservationDetails?.partySize || currentTable.capacity} Persons</strong></p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              variant="brand"
              className="w-full py-3 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-black rounded-lg"
              onClick={handleCheckInAndUnlockTable}
              icon={<UserCheck className="w-4 h-4" />}
            >
              Check In as {currentTable.reservationDetails?.reservedForName || 'Reserved Guest'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isSessionEnded) {
    return (
      <div className="min-h-screen bg-[#0b0d11] text-[#f0f2f5] flex flex-col justify-between p-6 w-full max-w-md mx-auto border-x border-white/[0.08] relative font-sans box-border overflow-x-hidden">
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

        <div className="space-y-6 text-center my-auto">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-medium uppercase bg-white/[0.04] text-white/60 border border-white/[0.08]">
              Session Closed
            </span>
            <h2 className="text-xl font-semibold text-white">Thank You for Dining with Us</h2>
            <p className="text-xs text-white/50 leading-relaxed max-w-xs mx-auto">
              Your dining session for <strong className="text-white">{selectedTableNum}</strong> has concluded. We look forward to welcoming you again.
            </p>
          </div>

          <div className="bg-[#12151b] border border-white/[0.08] p-5 rounded-xl space-y-2 text-left">
            <p className="font-medium text-xs text-white">Starting a new visit?</p>
            <p className="text-xs text-white/50">
              To place a new order, tap below to refresh or re-scan your table QR code.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              variant="brand"
              className="w-full py-3 text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.12] text-white border border-white/[0.1] rounded-lg"
              onClick={async () => {
                setIsSessionEnded(false);
                await loadTableInfo();
              }}
              icon={<RefreshCw className="w-4 h-4" />}
            >
              Start New Session
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isBarTheme = currentMenuTab === 'BAR';
  const isHookahTheme = currentMenuTab === 'HOOKAH';
  const isComplimentaryEvent = currentRestaurant?.businessType === 'WEDDING_EVENT';
  const isProfessionalEvent =
    isComplimentaryEvent &&
    ((theme as any)?.eventMode === 'EVENT' ||
      currentRestaurant?.cuisine === 'Professional Event' ||
      /\b(meeting|office|conference|summit|corporate|workshop|seminar|expo|retreat)\b/i.test(
        currentRestaurant?.name || ''
      ));
  const isWeddingCelebration = isComplimentaryEvent && !isProfessionalEvent;

  return (
    <div
      className={`min-h-screen font-sans pb-52 w-full max-w-full sm:max-w-md mx-auto relative sm:border-x shadow-2xl overflow-x-hidden box-border min-w-0 ${
        isWeddingCelebration
          ? 'bg-gradient-to-b from-[#FBF6EC] via-[#F4E8D2] to-[#EAD7B7] text-[#241C14] border-[#D4AF37]/35 selection:bg-[#D4AF37]/25'
          : 'border-white/[0.12] liquid-glass-viewport text-[#F7F7F5] selection:bg-amber-500/30'
      }`}
    >
      {/* Dynamic Ambient Background Glows - strictly bounded to viewport width with zero overflow */}
      {isWeddingCelebration ? (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 w-full max-w-full contain-paint">
          {/* Top Radiant Champagne-Gold Halo */}
          <div
            className="absolute -top-16 left-1/2 -translate-x-1/2 w-[360px] h-[360px] rounded-full blur-[90px] opacity-75"
            style={{ background: 'radial-gradient(circle, rgba(212,175,55,0.38) 0%, rgba(184,134,11,0.16) 55%, transparent 75%)' }}
          />
          {/* Mid-Right Warm Rose-Bronze & Honey Blend */}
          <div
            className="absolute top-[30%] -right-12 w-[280px] h-[320px] rounded-full blur-[95px] opacity-65"
            style={{ background: 'radial-gradient(circle, rgba(217,155,130,0.34) 0%, rgba(212,175,55,0.18) 55%, transparent 75%)' }}
          />
          {/* Lower-Left Warm Amber-Gold Depth Orb */}
          <div
            className="absolute top-[65%] -left-12 w-[300px] h-[320px] rounded-full blur-[100px] opacity-65"
            style={{ background: 'radial-gradient(circle, rgba(201,138,43,0.28) 0%, rgba(232,197,116,0.18) 55%, transparent 75%)' }}
          />
        </div>
      ) : (
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 w-full max-w-full contain-paint">
        {/* Top Radiant Atmospheric Amber Halo */}
        <div
          className={`absolute -top-12 left-1/2 -translate-x-1/2 w-[340px] sm:w-[380px] h-[340px] sm:h-[380px] rounded-full blur-[90px] transition-all duration-700 pointer-events-none opacity-80 ${
            isHookahTheme
              ? 'bg-gradient-to-b from-amber-500/35 via-orange-600/25 to-transparent'
              : isBarTheme
              ? 'bg-gradient-to-b from-purple-600/40 via-indigo-600/25 to-transparent'
              : 'bg-gradient-to-b from-amber-500/35 via-amber-400/20 to-transparent'
          }`}
        />
        {/* Mid-Screen Ambient Luminous Light Well */}
        <div
          className={`absolute top-[35%] right-0 translate-x-1/4 w-[280px] sm:w-[320px] h-[320px] sm:h-[360px] rounded-full blur-[95px] pointer-events-none opacity-65 ${
            isHookahTheme
              ? 'bg-gradient-to-tr from-amber-600/30 via-rose-500/20 to-transparent'
              : isBarTheme
              ? 'bg-gradient-to-tr from-indigo-500/35 via-pink-500/20 to-transparent'
              : 'bg-gradient-to-tr from-amber-500/30 via-orange-400/20 to-transparent'
          }`}
        />
        {/* Lower Canvas Spatial Depth Orb */}
        <div
          className="absolute top-[65%] left-0 -translate-x-1/4 w-[280px] sm:w-[320px] h-[320px] sm:h-[360px] rounded-full blur-[100px] bg-gradient-to-tr from-emerald-500/20 via-amber-500/20 to-transparent pointer-events-none opacity-60"
        />
      </div>
      )}

      <ToastContainer position="top" toasts={toasts} theme={isWeddingCelebration ? 'wedding-gold' : 'dark'} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

      {/* Atmospheric Luxury Venue Hero */}
      {isWeddingCelebration ? (
        <header className="relative z-10 px-5 pt-6 pb-5 bg-white/55 backdrop-blur-2xl border-b border-[#D4AF37]/35 shadow-[0_8px_32px_rgba(140,98,35,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]">
          <div className="flex items-center justify-between mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 backdrop-blur-md border border-[#D4AF37]/40 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6E5B45] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <span className="w-2 h-2 rounded-full bg-[#B8860B] animate-pulse" />
              <span>{selectedTableNum}</span>
            </div>
            {allRestaurantTables.length > 1 && currentRestaurant?.hasTables !== false && (
              <button
                onClick={() => setIsTableSelectorModalOpen(true)}
                className="px-3 py-1 rounded-full bg-white/70 hover:bg-white/95 backdrop-blur-md border border-[#D4AF37]/40 text-[11px] font-medium text-[#241C14] transition-all shadow-[0_2px_10px_rgba(140,98,35,0.08)]"
              >
                Switch Table
              </button>
            )}
          </div>
          <div className="text-center space-y-1.5">
            {theme.logo && (
              <img
                src={theme.logo}
                alt={theme.restaurantName || currentRestaurant?.name || 'Celebration'}
                className="w-12 h-12 rounded-2xl object-cover mx-auto border border-[#D4AF37]/45 shadow-[0_4px_14px_rgba(140,98,35,0.16)] mb-1"
              />
            )}
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#9A6715]">
              Royal Wedding Celebration
            </p>
            <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[#241C14] tracking-tight">
              {theme.restaurantName || currentRestaurant?.name}
            </h1>
            <p className="text-xs font-serif italic text-[#6E5B45]">
              {theme.tagline || 'Complimentary Table Dining · Prepared Fresh for Your Table'}
            </p>
          </div>
        </header>
      ) : (
      <div className="relative h-44 sm:h-48 w-full max-w-full bg-[#11151B] overflow-hidden z-10 box-border">
        <img
          src={
            isHookahTheme
              ? theme.hookahBannerUrl || '/images/hookah-demo.webp'
              : isBarTheme
              ? theme.barBannerUrl || 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1200&auto=format&fit=crop&q=80'
              : theme.bannerUrl || (theme as any).banner || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80'
          }
          alt={theme.restaurantName}
          className="w-full h-full object-cover brightness-[0.65] transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090D] via-[#07090D]/60 to-black/30" />

        {/* Top Header Floating Liquid-Glass Badges */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-10 flex items-center justify-between">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full liquid-glass-pill text-[11px] text-white font-mono font-medium shadow-md">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="truncate">{currentRestaurant?.hasTables === false ? 'Counter Pickup' : selectedTableNum}</span>
          </div>

          <div className="flex items-center gap-2">
            {allRestaurantTables.length > 1 && currentRestaurant?.hasTables !== false && (
              <button
                onClick={() => setIsTableSelectorModalOpen(true)}
                className="px-3 py-1.5 rounded-full liquid-glass-pill hover:bg-white/[0.12] text-[11px] text-white/90 hover:text-white transition-all shadow-md active:scale-95"
              >
                Switch Table
              </button>
            )}
          </div>
        </div>

        {/* Restaurant Branding Header Row */}
        <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-end gap-3 z-10">
          <img
            src={theme.logo}
            alt={theme.restaurantName}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/20 shadow-2xl bg-[#080A0D] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight truncate drop-shadow-md">
              {theme.restaurantName}
            </h1>
            <div className="text-[11px] text-white/70 font-medium flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full liquid-glass-pill text-amber-400 font-semibold text-[10px]">
                <Star className="w-3 h-3 fill-amber-400" />
                <span>4.9</span>
              </span>
              <span>•</span>
              <span className="text-white/60 truncate">
                {isHookahTheme ? 'Premium Shisha Lounge' : isBarTheme ? 'Craft Cocktails & Spirits' : (currentRestaurant?.cuisine || 'Gourmet Dining')}
              </span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Quick Action Sticky Liquid-Glass Dock */}
      {isDeliveryMode ? (
        <div className="sticky top-0 z-30 px-3.5 py-2.5 bg-[#07090D]/85 backdrop-blur-2xl border-b border-white/[0.10] shadow-xl w-full max-w-full box-border">
          <div className="flex items-center justify-between gap-2 liquid-glass-strong px-3 py-2 rounded-2xl border border-white/15">
            <div className="flex items-center gap-2 min-w-0">
              <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-white truncate">Home Delivery</span>
              {isLiveGpsSharing && (
                <button
                  type="button"
                  onClick={stopLiveGpsSharing}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[10px] font-mono text-emerald-300"
                  title="Tap to stop sharing live GPS"
                >
                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                  <span>Live GPS ON</span>
                </button>
              )}
            </div>
            <button
              onClick={() => setIsOrderStatusModalOpen(true)}
              className="h-8 px-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Track ({customerOrders.filter((o) => o.status !== 'CANCELLED').length})</span>
            </button>
          </div>
        </div>
      ) : currentRestaurant?.hasTables !== false ? (
        <div
          className={`sticky top-0 z-30 px-3.5 py-2.5 backdrop-blur-2xl border-b w-full max-w-full box-border ${
            isWeddingCelebration
              ? 'bg-[#F8F1E3]/75 border-[#D4AF37]/30 shadow-[0_6px_24px_rgba(140,98,35,0.06)]'
              : 'bg-[#07090D]/85 border-white/[0.10] shadow-xl'
          }`}
        >
          <div
            className={`grid ${isComplimentaryEvent ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5 p-1 rounded-2xl w-full min-w-0 box-border overflow-hidden border ${
              isWeddingCelebration
                ? 'bg-white/60 backdrop-blur-xl border-[#D4AF37]/35 shadow-[0_6px_24px_rgba(140,98,35,0.08),inset_0_1px_0_rgba(255,255,255,0.8)]'
                : 'liquid-glass-strong shadow-lg border-white/15'
            }`}
          >
            <button
              onClick={handleCallWaiter}
              className={`h-10 px-1 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-98 min-w-0 overflow-hidden ${
                isWeddingCelebration
                  ? 'text-[#241C14] hover:bg-[#D4AF37]/15'
                  : 'text-white/85 hover:text-white hover:bg-white/[0.10]'
              }`}
            >
              <PhoneCall className={`w-3.5 h-3.5 shrink-0 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`} />
              <span className="truncate">{isWeddingCelebration ? 'Call Attendant' : 'Call Staff'}</span>
            </button>

            <button
              onClick={() => setIsOrderStatusModalOpen(true)}
              className={`h-10 px-1 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-98 min-w-0 overflow-hidden ${
                customerOrders.filter((o) => o.status !== 'CANCELLED').length > 0
                  ? isWeddingCelebration
                    ? 'bg-[#D4AF37]/20 border border-[#B8860B]/45 text-[#8C5A10]'
                    : 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                  : isWeddingCelebration
                  ? 'text-[#241C14] hover:bg-[#D4AF37]/15'
                  : 'text-white/85 hover:text-white hover:bg-white/[0.10]'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 shrink-0 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`} />
              <span className="truncate">Orders</span>
              {customerOrders.filter((o) => o.status !== 'CANCELLED').length > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0 ${
                  isWeddingCelebration ? 'bg-gradient-to-r from-[#9A6715] to-[#B8860B] text-white' : 'bg-amber-400 text-slate-950 font-mono'
                }`}>
                  {customerOrders.filter((o) => o.status !== 'CANCELLED').length}
                </span>
              )}
            </button>

            {!isComplimentaryEvent && (
              <button
                onClick={() => setIsBillModalOpen(true)}
                className="h-10 px-1 rounded-xl text-white/85 hover:text-white hover:bg-white/[0.10] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-98 min-w-0 overflow-hidden"
              >
                <Receipt className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">Bill</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="px-4 py-2.5 bg-white/[0.04] border-b border-white/[0.10] text-white/70 flex items-center justify-between text-xs font-mono sticky top-0 z-30 backdrop-blur-2xl w-full max-w-full box-border">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
            <span>Counter Pickup Ordering</span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.10]">PICKUP</span>
        </div>
      )}

      {/* Food ⇄ Bar ⇄ Hookah Segmented Switcher */}
      {(hasBarDivision || hasHookahDivision) && (
        <div className="px-3.5 pt-3.5 pb-1 relative z-10 w-full max-w-full box-border">
          <div className={`grid ${hasBarDivision && hasHookahDivision ? 'grid-cols-3' : 'grid-cols-2'} p-1.5 rounded-2xl text-xs font-medium gap-1.5 w-full min-w-0 box-border overflow-hidden border ${
            isWeddingCelebration
              ? 'bg-white/55 backdrop-blur-xl border-[#D4AF37]/35 shadow-[0_8px_28px_rgba(140,98,35,0.08),inset_0_1px_0_rgba(255,255,255,0.8)]'
              : 'liquid-glass-strong border-white/18 shadow-xl'
          }`}>
            <button
              onClick={() => handleSwitchMenuTab('FOOD')}
              className={`h-10 rounded-xl transition-all duration-300 flex items-center justify-center gap-1 font-bold min-w-0 overflow-hidden ${
                currentMenuTab === 'FOOD'
                  ? isWeddingCelebration
                    ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white shadow-[0_4px_16px_rgba(184,134,11,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] border border-[#E6C767]/40'
                    : 'bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 text-slate-950 shadow-[0_4px_16px_rgba(245,166,35,0.45)] border-t border-white/50'
                  : isWeddingCelebration
                  ? 'text-[#6E5B45] hover:text-[#241C14] hover:bg-white/60'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Utensils className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Food</span>
            </button>

            {hasBarDivision && (
              <button
                onClick={() => handleSwitchMenuTab('BAR')}
                className={`h-10 rounded-xl transition-all duration-300 flex items-center justify-center gap-1 font-bold min-w-0 overflow-hidden ${
                  currentMenuTab === 'BAR'
                    ? isWeddingCelebration
                      ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white shadow-[0_4px_16px_rgba(184,134,11,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] border border-[#E6C767]/40'
                      : 'bg-gradient-to-r from-purple-500 via-purple-600 to-indigo-600 text-white shadow-[0_4px_16px_rgba(168,85,247,0.45)] border-t border-white/40'
                    : isWeddingCelebration
                    ? 'text-[#6E5B45] hover:text-[#241C14] hover:bg-white/60'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Wine className={`w-3.5 h-3.5 shrink-0 ${isWeddingCelebration && currentMenuTab !== 'BAR' ? 'text-[#9A6715]' : 'text-purple-200'}`} />
                <span className="truncate">Bar</span>
                <span className={`text-[9px] px-1 py-0.2 rounded font-mono shrink-0 ${
                  currentMenuTab === 'BAR'
                    ? 'bg-black/20 text-white'
                    : isWeddingCelebration
                    ? 'bg-[#D4AF37]/20 text-[#6E5B45] border border-[#D4AF37]/30'
                    : 'bg-purple-500/20 text-purple-200 border border-purple-500/30'
                }`}>
                  21+
                </span>
              </button>
            )}

            {hasHookahDivision && (
              <button
                onClick={() => handleSwitchMenuTab('HOOKAH')}
                className={`h-10 rounded-xl transition-all duration-300 flex items-center justify-center gap-1 font-bold min-w-0 overflow-hidden ${
                  currentMenuTab === 'HOOKAH'
                    ? isWeddingCelebration
                      ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white shadow-[0_4px_16px_rgba(184,134,11,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] border border-[#E6C767]/40'
                      : 'bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 text-white shadow-[0_4px_16px_rgba(244,63,94,0.45)] border-t border-white/40'
                    : isWeddingCelebration
                    ? 'text-[#6E5B45] hover:text-[#241C14] hover:bg-white/60'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 shrink-0 ${isWeddingCelebration && currentMenuTab !== 'HOOKAH' ? 'text-[#9A6715]' : 'text-amber-200'}`} />
                <span className="truncate">Hookah</span>
                <span className={`text-[9px] px-1 py-0.2 rounded font-mono shrink-0 ${
                  currentMenuTab === 'HOOKAH'
                    ? 'bg-black/20 text-white'
                    : isWeddingCelebration
                    ? 'bg-[#D4AF37]/20 text-[#6E5B45] border border-[#D4AF37]/30'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                }`}>
                  18+
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Non-blocking Single Confirmation Banner after order checkout */}
      {latestPlacedOrder && (
        <div className={`mx-3.5 mt-3 p-3 rounded-2xl border flex items-start justify-between gap-3 shadow-lg relative z-10 w-[calc(100%-1.75rem)] box-border ${
          isWeddingCelebration
            ? 'bg-white/65 backdrop-blur-xl border-[#D4AF37]/45 shadow-[0_8px_24px_rgba(140,98,35,0.10)]'
            : 'liquid-glass border-emerald-500/35'
        }`}>
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${isWeddingCelebration ? 'text-emerald-700' : 'text-emerald-400'}`} />
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-bold truncate ${isWeddingCelebration ? 'text-[#241C14]' : 'text-emerald-300'}`}>
                Order #{latestPlacedOrder.displayOrderNumber || latestPlacedOrder.orderNumber || (latestPlacedOrder.id.length > 8 ? latestPlacedOrder.id.slice(-4) : latestPlacedOrder.id)} Transmitted!
              </p>
              <p className={`text-[11px] mt-0.5 truncate ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/70'}`}>
                Sent to preparation pass. Table: <strong className={isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}>{selectedTableNum}</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setIsOrderStatusModalOpen(true)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 ${
                isWeddingCelebration
                  ? 'bg-gradient-to-r from-[#9A6715] to-[#B8860B] text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              Track
            </button>
            <button
              onClick={() => setLatestPlacedOrder(null)}
              className={`p-1 rounded-lg ${isWeddingCelebration ? 'text-[#6E5B45] hover:text-[#241C14]' : 'text-white/40 hover:text-white'}`}
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Non-intrusive legal notice when viewing Bar / Hookah */}
      {currentMenuTab === 'BAR' && (
        <div className={`mx-3.5 mt-2.5 p-2.5 rounded-2xl border text-[11px] flex items-center gap-2 relative z-10 w-[calc(100%-1.75rem)] box-border ${
          isWeddingCelebration
            ? 'bg-white/55 backdrop-blur-xl border-[#D4AF37]/35 text-[#4A2E4B] shadow-[0_4px_16px_rgba(140,98,35,0.06)]'
            : 'liquid-glass border-purple-500/25 text-purple-200'
        }`}>
          <Wine className={`w-4 h-4 shrink-0 ${isWeddingCelebration ? 'text-[#8B4A73]' : 'text-purple-400'}`} />
          <span className="truncate">Craft Bar · 21+ Government ID required upon service.</span>
        </div>
      )}
      {currentMenuTab === 'HOOKAH' && (
        <div className={`mx-3.5 mt-2.5 p-2.5 rounded-2xl border text-[11px] flex items-center gap-2 relative z-10 w-[calc(100%-1.75rem)] box-border ${
          isWeddingCelebration
            ? 'bg-white/55 backdrop-blur-xl border-[#D4AF37]/35 text-[#6E4512] shadow-[0_4px_16px_rgba(140,98,35,0.06)]'
            : 'liquid-glass border-amber-500/25 text-amber-200'
        }`}>
          <Flame className={`w-4 h-4 shrink-0 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`} />
          <span className="truncate">Hookah Lounge · Statutory adult age (18+) required upon service.</span>
        </div>
      )}

      {/* Menu Filter Tabs & Search */}
      <div className="p-3.5 space-y-3.5 relative z-10 w-full max-w-full box-border">
        {/* Search Input with Frosted Liquid-Glass Shell */}
        <div className={`relative rounded-2xl border transition-all duration-300 w-full box-border ${
          isWeddingCelebration
            ? 'bg-white/60 backdrop-blur-xl border-[#D4AF37]/35 focus-within:border-[#B8860B] shadow-[0_6px_24px_rgba(140,98,35,0.07),inset_0_1px_0_rgba(255,255,255,0.8)]'
            : 'liquid-glass border-white/20 focus-within:border-amber-400 shadow-md'
        }`}>
          <Search className={`w-4 h-4 absolute left-3.5 top-3.5 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-white/50'}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isBarTheme
                ? 'Search cocktails, wine, spirits...'
                : isHookahTheme
                ? 'Search shisha flavours, blends...'
                : 'Search dishes, appetizers, desserts...'
            }
            className={`w-full bg-transparent text-[16px] sm:text-xs rounded-2xl pl-10 pr-9 py-2.5 focus:outline-none transition-colors font-medium ${
              isWeddingCelebration ? 'text-[#241C14] placeholder:text-[#8E7A60]' : 'text-white placeholder:text-white/40'
            }`}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className={`absolute right-3 top-3 p-0.5 ${isWeddingCelebration ? 'text-[#6E5B45] hover:text-[#241C14]' : 'text-white/50 hover:text-white'}`}
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dietary Veg/Non-Veg Quick Filter: Strictly for Food dishes */}
        {currentMenuTab === 'FOOD' && (
          <div className={`flex items-center gap-1.5 p-1 rounded-2xl text-xs w-full min-w-0 box-border overflow-hidden border ${
            isWeddingCelebration
              ? 'bg-white/55 backdrop-blur-xl border-[#D4AF37]/35 shadow-[0_6px_20px_rgba(140,98,35,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]'
              : 'liquid-glass-strong border-white/18 shadow-md'
          }`}>
            <button
              onClick={() => setDietaryFilter('ALL')}
              className={`flex-1 py-1.5 px-2 rounded-xl font-medium transition-all text-center truncate min-w-0 ${
                dietaryFilter === 'ALL'
                  ? isWeddingCelebration
                    ? 'bg-gradient-to-r from-[#D4AF37]/25 to-[#B8860B]/20 text-[#241C14] font-bold border border-[#B8860B]/40 shadow-sm'
                    : 'bg-white/15 text-white font-bold shadow-sm border border-white/20'
                  : isWeddingCelebration
                  ? 'text-[#6E5B45] hover:text-[#241C14]'
                  : 'text-white/50 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              All Dishes
            </button>

            <button
              onClick={() => setDietaryFilter('VEG')}
              className={`flex-1 py-1.5 px-2 rounded-xl font-medium transition-all flex items-center justify-center gap-1.5 truncate min-w-0 ${
                dietaryFilter === 'VEG'
                  ? isWeddingCelebration
                    ? 'bg-emerald-600/15 text-emerald-900 font-bold border border-emerald-600/40'
                    : 'bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-400/50'
                  : isWeddingCelebration
                  ? 'text-[#6E5B45] hover:text-emerald-800'
                  : 'text-white/50 hover:text-emerald-400 hover:bg-white/[0.06]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="truncate">Veg Only</span>
            </button>

            <button
              onClick={() => setDietaryFilter('NON_VEG')}
              className={`flex-1 py-1.5 px-2 rounded-xl font-medium transition-all flex items-center justify-center gap-1.5 truncate min-w-0 ${
                dietaryFilter === 'NON_VEG'
                  ? isWeddingCelebration
                    ? 'bg-rose-600/15 text-rose-900 font-bold border border-rose-600/40'
                    : 'bg-rose-500/25 text-rose-300 font-bold border border-rose-400/50'
                  : isWeddingCelebration
                  ? 'text-[#6E5B45] hover:text-rose-800'
                  : 'text-white/50 hover:text-rose-400 hover:bg-white/[0.06]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span className="truncate">Non-Veg</span>
            </button>
          </div>
        )}

        {/* Categories Horizontal Scroll with Liquid-Glass Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar scroll-smooth w-full max-w-full min-w-0">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all duration-300 shrink-0 ${
              activeCategory === 'all'
                ? isWeddingCelebration
                  ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white shadow-[0_4px_16px_rgba(184,134,11,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] border border-[#E6C767]/40'
                  : isHookahTheme
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-[0_4px_16px_rgba(217,119,6,0.45)] border-t border-white/50'
                  : isBarTheme
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-[0_4px_16px_rgba(168,85,247,0.45)] border-t border-white/50'
                  : 'bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 text-slate-950 shadow-[0_4px_16px_rgba(245,158,11,0.45)] border-t border-white/50'
                : isWeddingCelebration
                ? 'bg-white/60 backdrop-blur-md text-[#6E5B45] hover:text-[#241C14] border border-[#D4AF37]/30 shadow-[0_2px_10px_rgba(140,98,35,0.05)]'
                : 'liquid-glass-pill text-white/70 hover:text-white border border-white/18'
            }`}
          >
            {isHookahTheme ? 'All Hookah Products' : isBarTheme ? 'All Beverages' : 'All Categories'}
          </button>
          {(isHookahTheme
            ? [
                { id: 'flavours', name: 'Flavours' },
                { id: 'exotic-blends', name: 'Exotic Blends' },
                { id: 'herbal', name: 'Herbal' },
                { id: 'ice-base', name: 'Ice Base' },
                { id: 'accessories', name: 'Accessories' },
              ]
            : isBarTheme
            ? [
                { id: 'Cocktails', name: 'Cocktails' },
                { id: 'Signature Drinks', name: 'Signature' },
                { id: 'Beer', name: 'Beer' },
                { id: 'Wine', name: 'Wine' },
                { id: 'Whiskey', name: 'Whiskey' },
                { id: 'Vodka', name: 'Vodka' },
                { id: 'Rum', name: 'Rum' },
                { id: 'Gin', name: 'Gin' },
                { id: 'Champagne', name: 'Champagne' },
                { id: 'Tequila', name: 'Tequila' },
                { id: 'Mocktails', name: 'Mocktails' },
                { id: 'Shots', name: 'Shots' },
              ]
            : foodCategories.length > 0
            ? foodCategories.map((c) => ({ id: c.id, name: c.name }))
            : Array.from(new Set(menuItems.map((i) => i.categoryId).filter(Boolean))).map((catId) => ({
                id: String(catId),
                name: String(catId).replace(/^cat-/, '').replace(/[-_]/g, ' ').toUpperCase(),
              }))
          ).map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-2xl text-xs whitespace-nowrap transition-all duration-300 shrink-0 ${
                activeCategory === cat.id
                  ? isWeddingCelebration
                    ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white font-bold shadow-[0_4px_16px_rgba(184,134,11,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] border border-[#E6C767]/40'
                    : isHookahTheme
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white font-extrabold shadow-[0_4px_16px_rgba(217,119,6,0.45)] border-t border-white/50'
                    : isBarTheme
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-extrabold shadow-[0_4px_16px_rgba(168,85,247,0.45)] border-t border-white/50'
                    : 'bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 text-slate-950 font-extrabold shadow-[0_4px_16px_rgba(245,158,11,0.45)] border-t border-white/50'
                  : isWeddingCelebration
                  ? 'bg-white/60 backdrop-blur-md text-[#6E5B45] hover:text-[#241C14] border border-[#D4AF37]/30 shadow-[0_2px_10px_rgba(140,98,35,0.05)]'
                  : 'liquid-glass-pill text-white/70 hover:text-white border border-white/18'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu Items List with Elevated Liquid-Glass Cards */}
        <div className="space-y-3.5 w-full max-w-full box-border">
          {filteredItems.map((item) => {
            const isVeg = item.isVegetarian !== false && item.dietaryType !== 'NON_VEG';
            const isAvailable = item.isAvailable !== false;
            const inCart = cart.find((c) => c.item.id === item.id);
            const hasOptions = item.servingOptions && item.servingOptions.length > 0;
            const isJustAdded = recentlyAddedId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => {
                  if (isAvailable) {
                    handleDirectAddItem(item);
                  }
                }}
                className={`p-3 sm:p-4 flex gap-2.5 sm:gap-3.5 transition-all duration-300 rounded-3xl w-full max-w-full min-w-0 box-border overflow-hidden border cursor-pointer ${
                  isWeddingCelebration
                    ? 'bg-white/60 backdrop-blur-xl border-[#D4AF37]/35 hover:border-[#B8860B]/60 shadow-[0_8px_28px_rgba(140,98,35,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'liquid-glass-card shadow-xl border-white/20 hover:border-white/35 hover:shadow-[0_20px_50px_rgba(0,0,0,0.7)]'
                } ${
                  isAvailable
                    ? 'active:scale-[0.99]'
                    : 'opacity-50'
                }`}
              >
                <div className="relative shrink-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border shadow-lg shrink-0 ${
                      isWeddingCelebration
                        ? 'border-[#D4AF37]/40 bg-[#F4E8D2]'
                        : 'border-white/25 bg-[#11151B] ring-1 ring-white/10'
                    }`}
                  />
                  {item.isAlcoholic && (
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[9px] font-mono bg-black/85 text-purple-200 border border-purple-500/40 backdrop-blur-md font-bold shadow-md">
                      {item.alcoholPercentage || 40}% ABV
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between overflow-hidden py-0.5">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        {!isBarTheme && !isHookahTheme && !item.isAlcoholic && !isHookahProduct(item) && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-bold font-mono shrink-0 shadow-sm ${
                              isVeg
                                ? isWeddingCelebration
                                  ? 'border-emerald-600/40 bg-emerald-500/15 text-emerald-800'
                                  : 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                                : isWeddingCelebration
                                  ? 'border-rose-600/40 bg-rose-500/15 text-rose-800'
                                  : 'border-rose-500/50 bg-rose-500/20 text-rose-300'
                            }`}
                            title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isVeg ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            <span className="hidden sm:inline">{isVeg ? 'VEG' : 'NON-VEG'}</span>
                          </span>
                        )}
                        {(isHookahTheme || isHookahProduct(item)) && (
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-bold font-mono shrink-0 shadow-sm ${
                            isWeddingCelebration
                              ? 'border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#8C5A10]'
                              : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                          }`}>
                            <Flame className={`w-2.5 h-2.5 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`} />
                            <span className="hidden sm:inline">HOOKAH</span>
                          </span>
                        )}
                        <h3 className={`text-[15px] sm:text-base font-semibold leading-snug tracking-tight line-clamp-2 ${isWeddingCelebration ? 'text-[#241C14] font-serif' : 'text-white font-display'}`}>{item.name}</h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isAvailable && (
                          <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-500/40 font-bold">
                            SOLD OUT
                          </span>
                        )}
                      </div>
                    </div>

                    {item.brand && (
                      <p className={`text-[10px] font-mono mt-0.5 truncate uppercase tracking-wider ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-300/90'}`}>{item.brand}</p>
                    )}
                    <p className={`text-xs sm:text-[13px] line-clamp-2 mt-1 leading-relaxed font-normal ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/65'}`}>{item.description}</p>
                    {(item.glassSize || item.bottleSize) && (
                      <p className={`text-[10px] font-mono mt-0.5 truncate ${isWeddingCelebration ? 'text-[#8E7A60]' : 'text-white/45'}`}>
                        Serving: {item.glassSize || item.bottleSize}
                      </p>
                    )}
                  </div>

                  <div className={`flex items-center justify-between mt-2.5 pt-2 border-t gap-1.5 min-w-0 ${isWeddingCelebration ? 'border-[#D4AF37]/25' : 'border-white/[0.10]'}`}>
                    {isComplimentaryEvent ? (
                      <span className={`text-[11px] font-medium ${
                        isWeddingCelebration ? 'font-serif italic text-[#9A6715]' : 'text-white/55'
                      }`}>
                        Complimentary
                      </span>
                    ) : (
                      <span className="text-[15px] sm:text-base font-mono font-semibold tabular-nums text-amber-300 shrink-0 tracking-tight drop-shadow-[0_1px_6px_rgba(245,158,11,0.35)]">
                        {formatPrice(item.price)}
                      </span>
                    )}

                    <div className="shrink-0">
                      {isAvailable ? (
                        inCart ? (
                          <div
                            className={`flex items-center gap-1 rounded-xl p-1 shadow-md shrink-0 border ${
                              isWeddingCelebration
                                ? 'bg-white/80 border-[#B8860B]/45'
                                : 'liquid-glass-pill border-amber-400/60'
                            }`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => handleUpdateItemQuantity(item.id, inCart.quantity - 1)}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center active:scale-90 transition-all ${
                                isWeddingCelebration ? 'text-[#9A6715] hover:bg-[#D4AF37]/15' : 'text-amber-300 hover:bg-white/10'
                              }`}
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                            <span className={`font-mono text-xs font-extrabold min-w-[18px] text-center ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}`}>
                              {inCart.quantity}
                            </span>
                            <button
                              onClick={() => handleUpdateItemQuantity(item.id, inCart.quantity + 1)}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center active:scale-90 transition-all ${
                                isWeddingCelebration ? 'text-[#9A6715] hover:bg-[#D4AF37]/15' : 'text-amber-300 hover:bg-white/10'
                              }`}
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDirectAddItem(item);
                            }}
                            className={`h-8 sm:h-9 px-3.5 sm:px-4 min-w-[64px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all duration-300 active:scale-95 shadow-lg shrink-0 whitespace-nowrap ${
                              isJustAdded
                                ? 'bg-emerald-500 text-slate-950 scale-105'
                                : isWeddingCelebration
                                ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white shadow-[0_4px_16px_rgba(184,134,11,0.35),inset_0_1px_0_rgba(255,255,255,0.3)] border border-[#E6C767]/45'
                                : 'bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 shadow-[0_4px_16px_rgba(245,158,11,0.45)] border-t border-white/60'
                            }`}
                          >
                            {isJustAdded ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                                <span>{hasOptions ? 'Options' : isHookahProduct(item) ? 'Customize' : 'Add'}</span>
                              </>
                            )}
                          </button>
                        )
                      ) : (
                        <span className="text-[10px] font-mono py-1 px-2.5 rounded-xl font-medium bg-white/[0.04] text-white/40 border border-white/[0.06] cursor-not-allowed shrink-0">
                          Sold Out
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredItems.length === 0 && (
            <div className={`p-8 text-center border border-dashed rounded-3xl text-xs space-y-2 w-full box-border ${
              isWeddingCelebration
                ? 'bg-white/55 backdrop-blur-xl border-[#D4AF37]/40 text-[#6E5B45] shadow-[0_8px_28px_rgba(140,98,35,0.07),inset_0_1px_0_rgba(255,255,255,0.8)]'
                : 'liquid-glass border-white/[0.08] text-white/40'
            }`}>
              {isHookahTheme ? (
                <>
                  <Flame className={`w-8 h-8 mx-auto opacity-80 ${isWeddingCelebration ? 'text-[#B8860B]' : 'text-amber-400'}`} />
                  <p className={`font-semibold ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white/80'}`}>No Hookah or Shisha products currently available.</p>
                  <p className={`text-[11px] max-w-xs mx-auto leading-relaxed ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/50'}`}>
                    {isWeddingCelebration
                      ? 'No shisha blends are currently listed for this celebration. Please check Food or Bar, or call an attendant for assistance.'
                      : 'This venue has not activated any shisha blends yet. Restaurant owners can configure hookah flavors, coal options, and pricing under Owner OS > Menu & Pricing > Hookah & Shisha.'}
                  </p>
                </>
              ) : isBarTheme ? (
                <>
                  <Wine className={`w-8 h-8 mx-auto opacity-80 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-purple-400'}`} />
                  <p className={`font-semibold ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white/80'}`}>No bar drinks currently available in this category.</p>
                </>
              ) : (
                <p className={isWeddingCelebration ? 'text-[#6E5B45] font-medium' : ''}>No items found in this category.</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Customer Footer Attribution */}
      <footer className={`py-8 px-4 text-center text-xs border-t mt-8 mb-16 space-y-1 relative z-10 ${
        isWeddingCelebration
          ? 'text-[#6E5B45] border-[#D4AF37]/25'
          : 'text-slate-500 border-white/[0.06]'
      }`}>
        <p className={`font-semibold ${isWeddingCelebration ? 'text-[#241C14] font-serif' : 'text-slate-400'}`}>{currentRestaurant?.name || 'Restaurant'}</p>
        <div className={`flex items-center justify-center gap-1.5 text-[11px] pt-1 ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-slate-500 font-mono'}`}>
          <span>Powered by</span>
          <DinelyLogoMark size={14} className="opacity-80 inline-block" />
          <span className={`font-bold ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-slate-300'}`}>Dinely</span>
        </div>
      </footer>

      {/* Floating Cart Liquid-Glass Sticky Dock */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-4 inset-x-0 mx-auto w-[calc(100%-2rem)] max-w-md z-40 safe-bottom">
          <button
            onClick={() => setIsCartOpen(true)}
            className={`w-full font-bold p-3.5 rounded-2xl flex items-center justify-between transition-all active:scale-[0.99] group border ${
              isWeddingCelebration
                ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white shadow-[0_12px_36px_rgba(184,134,11,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] border-[#E6C767]/50'
                : 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 shadow-[0_12px_36px_rgba(245,166,35,0.4)] border-amber-300/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono text-xs font-black ${
                isWeddingCelebration ? 'bg-white/20 text-white' : 'bg-[#0a0c10]/20 text-slate-950'
              }`}>
                {totalCartCount}
              </div>
              <div className="text-left">
                <span className={`text-[10px] font-bold uppercase tracking-wider block ${isWeddingCelebration ? 'text-white/80' : 'text-slate-950/70'}`}>Review Cart</span>
                <span className={`text-xs font-black ${isWeddingCelebration ? 'text-white' : 'text-slate-950'}`}>{totalCartCount} {totalCartCount === 1 ? 'item' : 'items'}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 font-mono text-sm font-black">
              {!isComplimentaryEvent && <span>{formatPrice(subtotal)}</span>}
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>
      )}

      {/* Item Selection & Customization Bottom Sheet Drawer */}
      {selectedItem && (
        <div
          className={`fixed inset-0 z-50 flex items-end justify-center backdrop-blur-md transition-opacity ${
            isWeddingCelebration ? 'bg-[#241C14]/45' : 'bg-black/80'
          }`}
          onClick={() => setSelectedItem(null)}
        >
          <div
            className={`w-full max-w-md border-t border-x rounded-t-3xl p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto safe-bottom ${
              isWeddingCelebration
                ? 'bg-[#FAF4E8]/94 backdrop-blur-2xl border-[#D4AF37]/45 text-[#241C14] shadow-[0_-16px_48px_rgba(140,98,35,0.22),inset_0_1px_0_rgba(255,255,255,0.85)]'
                : 'liquid-glass-strong bg-[#0e1117]/95 border-white/[0.14] shadow-[0_-16px_48px_rgba(0,0,0,0.7)]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center justify-between pb-3 border-b ${isWeddingCelebration ? 'border-[#D4AF37]/25' : 'border-white/[0.08]'}`}>
              <div className="flex items-center gap-2 min-w-0">
                {isHookahProduct(selectedItem) ? (
                  <span className="text-[9px] font-mono px-2 py-0.5 rounded font-medium shrink-0 bg-amber-500/20 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                    <Flame className="w-2.5 h-2.5 text-amber-400" /> HOOKAH
                  </span>
                ) : selectedItem.targetDestination === 'BAR' || selectedItem.isAlcoholic ? (
                  <span className="text-[9px] font-mono px-2 py-0.5 rounded font-medium shrink-0 bg-purple-500/20 text-purple-300 border border-purple-400/30 flex items-center gap-1">
                    <Wine className="w-2.5 h-2.5 text-purple-400" /> BAR
                  </span>
                ) : (
                  <span
                    className={`text-[9px] font-mono px-2 py-0.5 rounded font-medium shrink-0 ${
                      selectedItem.isVegetarian !== false && selectedItem.dietaryType !== 'NON_VEG'
                        ? isWeddingCelebration
                          ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-600/35'
                          : 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
                        : isWeddingCelebration
                          ? 'bg-rose-500/15 text-rose-800 border border-rose-600/35'
                          : 'bg-rose-950/80 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {selectedItem.isVegetarian !== false && selectedItem.dietaryType !== 'NON_VEG' ? 'VEG' : 'NON-VEG'}
                  </span>
                )}
                <h3 className={`font-bold text-sm tracking-tight truncate ${isWeddingCelebration ? 'text-[#241C14] font-serif' : 'text-white'}`}>{selectedItem.name}</h3>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className={`p-1.5 rounded-xl transition-colors ${
                  isWeddingCelebration ? 'text-[#6E5B45] hover:text-[#241C14] hover:bg-[#D4AF37]/15' : 'text-white/50 hover:text-white hover:bg-white/[0.08]'
                }`}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`relative rounded-2xl overflow-hidden border ${isWeddingCelebration ? 'border-[#D4AF37]/35 bg-[#F4E8D2]' : 'border-white/[0.08] bg-[#11151B]'}`}>
              <img src={selectedItem.image} alt={selectedItem.name} className="w-full h-36 object-cover" />
            </div>

            {selectedItem.brand && (
              <p className={`font-mono text-xs font-medium ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`}>Brand: {selectedItem.brand}</p>
            )}

            <p className={`leading-relaxed text-xs ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/60'}`}>{selectedItem.description}</p>

            {/* Hookah Customization & Add-ons Configuration */}
            {isHookahProduct(selectedItem) && (() => {
              const hookahCfg = resolveHookahCustomization(currentRestaurant);
              return (
                <div className="space-y-5 pt-3 border-t border-white/[0.08]">
                  {/* 1. Base Upgrade */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white text-xs flex items-center gap-2 tracking-tight">
                        <span className="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-400/25 flex items-center justify-center">
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        </span>
                        Hookah Base
                      </span>
                      <span className="text-[10px] text-amber-300/80 font-mono uppercase tracking-wider">Required · 1</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {hookahCfg.bases.map((base) => {
                        const isSelected = selectedHookahBase.id === base.id;
                        return (
                          <button
                            key={base.id}
                            type="button"
                            onClick={() => setSelectedHookahBase(base)}
                            className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 backdrop-blur-xl ${
                              isSelected
                                ? 'bg-amber-500/15 border-amber-400/70 text-white shadow-[0_8px_24px_rgba(245,158,11,0.12),inset_0_1px_0_rgba(255,255,255,0.12)]'
                                : 'bg-white/[0.035] border-white/[0.1] text-white/75 hover:bg-white/[0.07] hover:border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2.5">
                                <span className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected ? 'border-amber-400 bg-amber-400' : 'border-white/30 bg-white/[0.03]'
                                }`}>
                                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-black" />}
                                </span>
                                <span className="text-[13px] font-semibold text-white">{base.name}</span>
                              </div>
                              {base.description && (
                                <p className="text-[11px] text-white/50 mt-1 pl-6.5 leading-snug">{base.description}</p>
                              )}
                            </div>
                            <span className={`text-xs font-mono font-semibold shrink-0 px-2 py-0.5 rounded-lg ${
                              base.price > 0 ? 'text-amber-300 bg-amber-500/10' : 'text-emerald-300 bg-emerald-500/10'
                            }`}>
                              {base.price > 0 ? `+${formatPrice(base.price)}` : 'FREE'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Head / Chillum Selection */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white text-xs flex items-center gap-2 tracking-tight">
                        <span className="w-6 h-6 rounded-lg bg-orange-500/15 border border-orange-400/25 flex items-center justify-center">
                          <Flame className="w-3.5 h-3.5 text-orange-300" />
                        </span>
                        Head / Chillum Type
                      </span>
                      <span className="text-[10px] text-amber-300/80 font-mono uppercase tracking-wider">Required · 1</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {hookahCfg.heads.map((chillim) => {
                        const isSelected = selectedHookahChillim.id === chillim.id;
                        return (
                          <button
                            key={chillim.id}
                            type="button"
                            onClick={() => setSelectedHookahChillim(chillim)}
                            className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 backdrop-blur-xl ${
                              isSelected
                                ? 'bg-amber-500/15 border-amber-400/70 text-white shadow-[0_8px_24px_rgba(245,158,11,0.12),inset_0_1px_0_rgba(255,255,255,0.12)]'
                                : 'bg-white/[0.035] border-white/[0.1] text-white/75 hover:bg-white/[0.07] hover:border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2.5">
                                <span className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected ? 'border-amber-400 bg-amber-400' : 'border-white/30 bg-white/[0.03]'
                                }`}>
                                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-black" />}
                                </span>
                                <span className="text-[13px] font-semibold text-white">{chillim.name}</span>
                              </div>
                              {chillim.description && (
                                <p className="text-[11px] text-white/50 mt-1 pl-6.5 leading-snug">{chillim.description}</p>
                              )}
                            </div>
                            <span className={`text-xs font-mono font-semibold shrink-0 px-2 py-0.5 rounded-lg ${
                              chillim.price > 0 ? 'text-amber-300 bg-amber-500/10' : 'text-emerald-300 bg-emerald-500/10'
                            }`}>
                              {chillim.price > 0 ? `+${formatPrice(chillim.price)}` : 'FREE'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Extra Add-ons & Accessories (Multi-Select) */}
                  {hookahCfg.extras.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white text-xs flex items-center gap-2 tracking-tight">
                          <span className="w-6 h-6 rounded-lg bg-white/[0.07] border border-white/[0.12] flex items-center justify-center">
                            <Plus className="w-3.5 h-3.5 text-white/80" />
                          </span>
                          Accessories &amp; Extras
                        </span>
                        <span className="text-[10px] text-white/45 font-mono uppercase tracking-wider">Optional</span>
                      </div>
                      <div className="space-y-2">
                        {hookahCfg.extras.map((addon) => {
                          const isChecked = selectedHookahAddOns.some((a) => a.id === addon.id);
                          return (
                            <button
                              key={addon.id}
                              type="button"
                              onClick={() => {
                                setSelectedHookahAddOns((prev) =>
                                  isChecked ? prev.filter((a) => a.id !== addon.id) : [...prev, addon]
                                );
                              }}
                              className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 backdrop-blur-xl ${
                                isChecked
                                  ? 'bg-amber-500/15 border-amber-400/70 text-white shadow-[0_8px_24px_rgba(245,158,11,0.12),inset_0_1px_0_rgba(255,255,255,0.12)]'
                                  : 'bg-white/[0.035] border-white/[0.1] text-white/75 hover:bg-white/[0.07] hover:border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                  isChecked ? 'border-amber-400 bg-amber-400 text-black' : 'border-white/30 bg-white/[0.03]'
                                }`}>
                                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold text-white">{addon.name}</p>
                                  {addon.description && (
                                    <p className="text-[11px] text-white/50 mt-0.5 leading-snug">{addon.description}</p>
                                  )}
                                </div>
                              </div>
                              <span className="text-xs font-mono font-semibold text-amber-300 shrink-0 px-2 py-0.5 rounded-lg bg-amber-500/10">
                                +{formatPrice(addon.price)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {selectedItem.servingOptions && selectedItem.servingOptions.length > 0 && (
              <div className="space-y-1.5">
                <span className="font-medium text-white/80 block text-xs">Serving Option</span>
                <div className="flex flex-wrap gap-2">
                  {selectedItem.servingOptions.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setSelectedServingOption(opt)}
                      className={`px-3.5 py-1.5 rounded-xl border text-xs font-mono transition-all ${
                        selectedServingOption === opt
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold shadow-sm'
                          : 'liquid-glass-pill text-white/70 hover:border-white/20'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between py-2.5 border-y border-white/[0.08]">
              <span className="font-semibold text-white/80 text-xs">Quantity</span>
              <div className="flex items-center gap-3 liquid-glass border border-white/[0.08] p-1 rounded-xl">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="h-8 w-8 flex items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/[0.06] active:scale-95 transition-all"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-xs text-white min-w-[20px] text-center">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="h-8 w-8 flex items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/[0.06] active:scale-95 transition-all"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <input
              type="text"
              placeholder="Preparation notes (e.g. less spicy, extra ice)..."
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              className="w-full bg-[#080A0D] text-white text-[16px] sm:text-xs rounded-xl px-3.5 py-2.5 border border-white/[0.08] focus:border-amber-400/60 focus:outline-none placeholder:text-white/30"
            />

            <button
              onClick={handleAddToCart}
              className="w-full py-3.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl shadow-lg transition-all active:scale-[0.99] flex items-center justify-center gap-2"
            >
              <span>Add to Order</span>
              <span>·</span>
              <span className="font-mono font-bold">
                {formatPrice(
                  (selectedItem.price +
                    (isHookahProduct(selectedItem)
                      ? selectedHookahBase.price +
                        selectedHookahChillim.price +
                        selectedHookahAddOns.reduce((s, a) => s + a.price, 0)
                      : 0)) *
                    quantity
                )}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Cart Review & Checkout Bottom Sheet Drawer */}
      {isCartOpen && (
        <div
          className={`fixed inset-0 z-50 flex items-end justify-center backdrop-blur-md transition-opacity ${
            isWeddingCelebration ? 'bg-[#241C14]/45' : 'bg-black/80'
          }`}
          onClick={() => setIsCartOpen(false)}
        >
          <div
            className={`w-full max-w-md border-t border-x rounded-t-3xl p-5 sm:p-6 space-y-3.5 max-h-[88vh] flex flex-col safe-bottom ${
              isWeddingCelebration
                ? 'bg-[#FAF4E8]/94 backdrop-blur-2xl border-[#D4AF37]/45 text-[#241C14] shadow-[0_-16px_48px_rgba(140,98,35,0.22),inset_0_1px_0_rgba(255,255,255,0.85)]'
                : 'liquid-glass-strong bg-[#0e1117]/95 border-white/[0.14] shadow-[0_-16px_48px_rgba(0,0,0,0.7)]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`shrink-0 flex items-center justify-between pb-3 border-b ${isWeddingCelebration ? 'border-[#D4AF37]/25' : 'border-white/[0.08]'}`}>
              <div className="flex items-center gap-2">
                <ShoppingBag className={`w-4 h-4 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`} />
                <h3 className={`font-bold text-sm ${isWeddingCelebration ? 'text-[#241C14] font-serif' : 'text-white'}`}>Your Order Cart ({totalCartCount})</h3>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className={`p-1.5 rounded-xl transition-colors ${
                  isWeddingCelebration ? 'text-[#6E5B45] hover:text-[#241C14] hover:bg-[#D4AF37]/15' : 'text-white/50 hover:text-white hover:bg-white/[0.08]'
                }`}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
            <div className="space-y-2">
              {cart.map((c, idx) => (
                <div key={idx} className={`p-3 rounded-2xl border flex items-center justify-between ${
                  isWeddingCelebration
                    ? 'bg-white/65 border-[#D4AF37]/30 shadow-[0_2px_10px_rgba(140,98,35,0.05)]'
                    : 'liquid-glass border-white/[0.08]'
                }`}>
                  <div className="space-y-0.5 min-w-0 flex-1 pr-2">
                    <p className={`font-medium text-xs truncate ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}`}>
                      <span className={`font-mono font-bold mr-1.5 ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400'}`}>{c.quantity}×</span>
                      {c.item.name}
                    </p>
                    {c.servingOption && (
                      <p className={`text-[10px] font-mono ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/50'}`}>Serving: {c.servingOption}</p>
                    )}
                    {c.notes && <p className={`text-[10px] italic truncate ${isWeddingCelebration ? 'text-[#9A6715]' : 'text-amber-400/80'}`}>{c.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className={`flex items-center gap-1 border rounded-lg px-1 py-0.5 ${
                      isWeddingCelebration ? 'bg-white/80 border-[#D4AF37]/35' : 'bg-black/40 border-white/[0.08]'
                    }`}>
                      <button
                        onClick={() => {
                          setCart((prev) =>
                            prev
                              .map((item, i) => (i === idx ? { ...item, quantity: item.quantity - 1 } : item))
                              .filter((item) => item.quantity > 0)
                          );
                        }}
                        className={`p-1 transition-colors ${isWeddingCelebration ? 'text-[#9A6715] hover:text-[#241C14]' : 'text-white/60 hover:text-white'}`}
                        title="Decrease"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className={`font-mono text-xs font-semibold px-1 ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}`}>{c.quantity}</span>
                      <button
                        onClick={() => {
                          setCart((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, quantity: item.quantity + 1 } : item))
                          );
                        }}
                        className={`p-1 transition-colors ${isWeddingCelebration ? 'text-[#9A6715] hover:text-[#241C14]' : 'text-white/60 hover:text-white'}`}
                        title="Increase"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    {!isComplimentaryEvent && (
                      <span className="font-mono font-semibold text-xs text-white min-w-[50px] text-right">
                        {formatPrice(c.item.price * c.quantity)}
                      </span>
                    )}
                    <button
                      onClick={() => {
                        setCart((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className={`p-1 transition-colors ${isWeddingCelebration ? 'text-[#8E7A60] hover:text-rose-600' : 'text-white/40 hover:text-rose-400'}`}
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {isDeliveryMode && (
              <div className="p-3.5 liquid-glass rounded-2xl border border-white/[0.10] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Delivery Details & GPS</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleUseCurrentGps}
                    disabled={isFetchingGps}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{isFetchingGps ? 'Locating...' : deliveryCoords ? 'GPS Pinned ✓' : 'Use My GPS'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Your Full Name *"
                    value={deliveryName}
                    onChange={(e) => setDeliveryName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0c10] border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50"
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number *"
                    value={deliveryPhone}
                    onChange={(e) => setDeliveryPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0c10] border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                <textarea
                  rows={2}
                  placeholder="Full Delivery Address (House/Flat, Street, Area) *"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0c10] border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50 resize-none"
                />

                <input
                  type="text"
                  placeholder="Landmark / Gate Instructions (optional)"
                  value={deliveryLandmark}
                  onChange={(e) => setDeliveryLandmark(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0c10] border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50"
                />

                {gpsError && (
                  <p className="text-[11px] text-rose-300">{gpsError}</p>
                )}

                {deliveryCoords && deliverySettings && typeof deliverySettings.baseLat === 'number' && typeof deliverySettings.baseLng === 'number' && (() => {
                  const dKm = haversineKm(deliverySettings.baseLat!, deliverySettings.baseLng!, deliveryCoords.lat, deliveryCoords.lng);
                  const inRange = !(deliverySettings.maxDistanceKm > 0 && dKm > deliverySettings.maxDistanceKm);
                  return (
                    <div className={`px-3 py-2 rounded-xl border text-[11px] font-medium flex items-center justify-between ${
                      inRange
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                    }`}>
                      <span>
                        {inRange
                          ? `✓ In Delivery Range (${dKm.toFixed(1)} km away)`
                          : `✗ Outside ${deliverySettings.maxDistanceKm} km range (${dKm.toFixed(1)} km)`}
                      </span>
                      <span className="font-mono text-[10px]">Max {deliverySettings.maxDistanceKm} km</span>
                    </div>
                  );
                })()}

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 cursor-pointer select-none">
                  <div className="flex items-center gap-2 min-w-0">
                    <Radio className={`w-3.5 h-3.5 shrink-0 ${shareLiveLocation ? 'text-emerald-400 animate-pulse' : 'text-white/40'}`} />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-white">Share Live GPS Location</p>
                      <p className="text-[10px] text-white/60 truncate">Lets our delivery rider track your live pin</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={shareLiveLocation}
                    onChange={(e) => setShareLiveLocation(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                </label>
              </div>
            )}
            </div>

            <div className="shrink-0 space-y-3 pt-1">
            {!isComplimentaryEvent && (
            <div className="p-3.5 liquid-glass rounded-2xl border border-white/[0.08] space-y-1.5 font-mono text-xs">
              <div className="flex justify-between text-white/60">
                <span>Subtotal ({totalCartCount} {totalCartCount === 1 ? 'item' : 'items'})</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {cartPricing.taxPct > 0 && (
                <div className="flex justify-between text-white/60">
                  <span>GST / Taxes ({cartPricing.taxPct}%)</span>
                  <span>{formatPrice(cartPricing.taxAmt)}</span>
                </div>
              )}
              {isDeliveryMode && (
                <div className="flex justify-between text-white/75">
                  <span>
                    Delivery Fee{cartPricing.distKm !== null ? ` (${cartPricing.distKm.toFixed(1)} km)` : ''}
                  </span>
                  <span className={cartPricing.delivFee === 0 ? 'text-emerald-400 font-semibold' : ''}>
                    {cartPricing.delivFee === 0 ? 'FREE' : formatPrice(cartPricing.delivFee)}
                  </span>
                </div>
              )}
              {cartPricing.outOfRange && deliverySettings && (
                <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-sans">
                  Your location ({cartPricing.distKm?.toFixed(1)} km away) is outside our {deliverySettings.maxDistanceKm} km delivery zone.
                </div>
              )}
              <div className="flex justify-between text-white font-semibold text-xs pt-2 border-t border-white/[0.08]">
                <span>Total Payable</span>
                <span className="text-amber-400 font-bold">{formatPrice(cartPricing.grandTotal)}</span>
              </div>
            </div>
            )}

            {/* Inline Age Requirement Checkbox if Bar or Hookah items present */}
            {cart.some((c) => c.item.isAlcoholic || c.item.targetDestination === 'BAR' || c.item.targetDestination === 'HOOKAH') && (
              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isAgeConfirmed}
                  onChange={(e) => {
                    setIsAgeConfirmed(e.target.checked);
                    if (typeof window !== 'undefined' && e.target.checked) {
                      sessionStorage.setItem('dinely_age_verified', 'true');
                    }
                  }}
                  className="mt-0.5 w-4 h-4 rounded text-amber-500 focus:ring-0 bg-black/40 border-amber-400/40"
                />
                <span className="leading-tight">
                  I confirm I meet statutory age requirements (21+ Bar / 18+ Hookah). Valid ID required upon delivery.
                </span>
              </label>
            )}

            {/* Single Clear Primary Action: Place Order */}
            <button
              disabled={isSubmittingOrder || cart.length === 0 || (cart.some((c) => c.item.isAlcoholic || c.item.targetDestination === 'BAR' || c.item.targetDestination === 'HOOKAH') && !isAgeConfirmed)}
              onClick={handleCheckout}
              className={`w-full py-3.5 text-xs font-bold rounded-xl shadow-xl flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
                isWeddingCelebration
                  ? 'bg-gradient-to-r from-[#9A6715] via-[#B8860B] to-[#9A6715] text-white border border-[#E6C767]/45 shadow-[0_8px_24px_rgba(184,134,11,0.35)]'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {isSubmittingOrder ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Transmitting Order to Pass...</span>
                </>
              ) : (
                <>
                  <span>{isComplimentaryEvent ? `Send Order to Kitchen · ${totalCartCount} ${totalCartCount === 1 ? 'item' : 'items'}` : `Place Order · ${formatPrice(cartPricing.grandTotal)}`}</span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Switcher Modal */}
      <Modal
        isOpen={isTableSelectorModalOpen}
        onClose={() => setIsTableSelectorModalOpen(false)}
        title="Switch Dining Table"
        theme={isWeddingCelebration ? 'wedding-gold' : 'dark'}
      >
        <div className="space-y-4 text-xs font-sans">
          <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
            {allRestaurantTables.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedTableNum(t.tableNumber);
                  setIsTableSelectorModalOpen(false);
                }}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  t.tableNumber === selectedTableNum
                    ? isWeddingCelebration
                      ? 'bg-[#D4AF37]/20 border-[#B8860B]/60 text-[#8C5A10] font-semibold'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-400 font-semibold'
                    : isWeddingCelebration
                    ? 'bg-white/60 border-[#D4AF37]/30 text-[#241C14] hover:border-[#B8860B]/50'
                    : 'liquid-glass border-white/[0.08] text-white/80 hover:border-white/20'
                }`}
              >
                <span className="font-mono text-xs font-semibold">{t.tableNumber}</span>
                <span className={`text-[10px] ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/40'}`}>{t.section || 'Main Area'}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Call Waiter Modal */}
      <CallWaiterModal
        isOpen={isCallWaiterModalOpen}
        onClose={() => setIsCallWaiterModalOpen(false)}
        tableNumber={selectedTableNum}
        tableId={
          currentTable?.id ||
          (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tableId')) ||
          (currentRestaurant?.id ? `tbl-${currentRestaurant.id}-${selectedTableNum.toLowerCase().replace(/\s+/g, '_')}` : undefined)
        }
        tableSessionId={currentTableSession?.id}
        restaurantId={
          currentRestaurant?.id ||
          (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('restaurant') || undefined : undefined) ||
          ''
        }
        isWeddingCelebration={isWeddingCelebration}
        hideBillOption={isComplimentaryEvent}
        onRequestSuccess={(title, note) => {
          addToast(
            'success',
            `${title} Requested`,
            note
              ? `Note: "${note}" sent to floor waiter for ${selectedTableNum}.`
              : `Assistance requested for ${selectedTableNum}.`
          );
        }}
      />

      {/* LIVE ORDER STATUS TRACKER MODAL */}
      <Modal
        isOpen={isOrderStatusModalOpen}
        onClose={() => setIsOrderStatusModalOpen(false)}
        title="Live Order Status & Progress"
        theme={isWeddingCelebration ? 'wedding-gold' : 'dark'}
      >
        <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          {isDeliveryMode &&
            customerOrders.some(
              (o) =>
                o.status === 'DELIVERED' ||
                o.status === 'COMPLETED' ||
                o.status === 'SERVED' ||
                o.deliveryStatus === 'DELIVERED'
            ) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const remaining = customerOrders.filter(
                      (o) =>
                        o.status !== 'DELIVERED' &&
                        o.status !== 'COMPLETED' &&
                        o.status !== 'CANCELLED' &&
                        o.status !== 'SERVED' &&
                        o.deliveryStatus !== 'DELIVERED'
                    );
                    setCustomerOrders(remaining);
                    const rId = currentRestaurant?.id;
                    if (rId) {
                      try {
                        localStorage.setItem(`dinely_delivery_orders_${rId}`, JSON.stringify(remaining.map((o) => o.id)));
                      } catch {}
                    }
                    if (remaining.length === 0) setIsOrderStatusModalOpen(false);
                  }}
                  className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  Clear Delivered Orders
                </button>
              </div>
            )}
          {customerOrders.filter((o) => o.status !== 'CANCELLED').length === 0 ? (
            <div className={`p-8 text-center rounded-xl border space-y-2 ${
              isWeddingCelebration
                ? 'bg-white/60 border-[#D4AF37]/30 text-[#6E5B45]'
                : 'liquid-glass border-white/[0.08] text-white/40'
            }`}>
              <Clock className={`w-8 h-8 mx-auto ${isWeddingCelebration ? 'text-[#B8860B]/60' : 'text-white/20'}`} />
              <h4 className={`font-semibold text-xs ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}`}>No Active Orders Yet</h4>
              <p className={`text-[11px] ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/40'}`}>Items you order will appear here with live kitchen status & prep countdowns.</p>
            </div>
          ) : (
            customerOrders
              .filter((o) => o.status !== 'CANCELLED')
              .map((order) => (
                <CustomerLiveTracker
                  key={order.id}
                  order={order}
                  onUpdateOrder={(updated) => {
                    setCustomerOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
                  }}
                />
              ))
          )}
        </div>
      </Modal>

      {/* STICKY FLOATING ACTIVE SESSION ORDER STATUS BAR */}
      {(() => {
        const activeOrders = customerOrders.filter((o) => o.status !== 'CANCELLED');
        if (activeOrders.length === 0) return null;
        const allDelivered = activeOrders.every(
          (o) =>
            o.status === 'DELIVERED' ||
            o.status === 'COMPLETED' ||
            o.status === 'SERVED' ||
            o.deliveryStatus === 'DELIVERED'
        );
        return (
        <div
          className={`fixed inset-x-0 mx-auto w-[calc(100%-2rem)] max-w-md z-40 transition-all duration-300 safe-bottom ${
            totalCartCount > 0 ? 'bottom-20' : 'bottom-4'
          }`}
        >
          <div
            onClick={() => {
              const restId = currentRestaurant?.id;
              if (restId) {
                if (isDeliveryMode) {
                  try {
                    const savedIds: string[] = JSON.parse(localStorage.getItem(`dinely_delivery_orders_${restId}`) || '[]');
                    if (savedIds.length > 0) {
                      Promise.all(savedIds.slice(0, 10).map((id) => api.getOrderById(id).catch(() => null)))
                        .then((fetched) => {
                          const valid = fetched.filter((o): o is Order => Boolean(o && o.id));
                          if (valid.length > 0) setCustomerOrders(valid);
                        })
                        .catch(() => {});
                    }
                  } catch {}
                } else {
                  api.getCustomerOrders(restId, currentTable?.id || selectedTableNum, currentTableSession?.id)
                    .then((orders) => {
                      if (Array.isArray(orders)) setCustomerOrders(orders);
                    })
                    .catch(() => {});
                }
              }
              setIsOrderStatusModalOpen(true);
            }}
            className={`border p-3 rounded-2xl backdrop-blur-2xl flex items-center justify-between gap-3 cursor-pointer group transition-all ${
              isWeddingCelebration
                ? 'bg-[#FAF4E8]/85 border-[#D4AF37]/45 shadow-[0_12px_32px_rgba(140,98,35,0.18),inset_0_1px_0_rgba(255,255,255,0.85)] hover:border-[#B8860B]'
                : 'liquid-glass-strong border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.6)] hover:border-amber-400/40'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                isWeddingCelebration
                  ? 'bg-emerald-500/15 border-emerald-600/30 text-emerald-700'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              }`}>
                <Clock className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-bold truncate ${isWeddingCelebration ? 'text-[#241C14]' : 'text-white'}`}>
                    {allDelivered ? 'Order Delivered ✓' : 'Live Order In Progress'}
                  </span>
                  <span className={`w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0 ${allDelivered ? '' : 'animate-pulse'}`} />
                </div>
                <p className={`text-[11px] font-mono truncate ${isWeddingCelebration ? 'text-[#6E5B45]' : 'text-white/60'}`}>
                  {activeOrders.length} {activeOrders.length === 1 ? 'Order' : 'Orders'}
                  {!isComplimentaryEvent && ` · Total: ₹${activeOrders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2)}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 whitespace-nowrap shadow-sm ${
                isWeddingCelebration
                  ? 'bg-gradient-to-r from-[#9A6715] to-[#B8860B] text-white'
                  : 'bg-white/[0.08] group-hover:bg-amber-500 group-hover:text-black text-white'
              }`}>
                <span>Track</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </span>
            </div>
          </div>
        </div>
        );
      })()}

      {/* RUNNING TABLE BILL MODAL */}
      <CustomerBillModal
        isOpen={isBillModalOpen}
        onClose={() => setIsBillModalOpen(false)}
        tableNumber={selectedTableNum}
        currentRestaurant={currentRestaurant}
        tableSession={currentTableSession}
        onCallWaiter={handleCallWaiter}
      />
    </div>
  );
};
