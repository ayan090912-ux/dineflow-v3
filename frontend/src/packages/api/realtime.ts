// Production Real-Time Event Bus & WebSocket Synchronization for Dinely Cloud
// Connects to production FastAPI WebSocket server with event deduplication, scoped channels, and auto-reconnection
import { getValidFirebaseIdToken } from '../auth/firebase';

export type RealTimeEventType =
  | 'OrderCreated'
  | 'OrderAccepted'
  | 'OrderStarted'
  | 'ETAUpdated'
  | 'TimerPaused'
  | 'TimerResumed'
  | 'OrderReady'
  | 'OrderDelivered'
  | 'OrderCompleted'
  | 'WaiterCalled'
  | 'BillRequested'
  | 'BillPaid'
  | 'BillClosed'
  | 'CustomerRequestCreated'
  | 'CustomerRequestAccepted'
  | 'CustomerRequestUpdated'
  | 'CustomerRequestCompleted'
  | 'service_request_created'
  | 'service_request_updated'
  | 'table_session_closed'
  | 'table_status_updated'
  | 'order_created'
  | 'order_ready'
  | 'order_status_updated'
  | 'BroadcastMessage'
  | 'TableStatusChanged'
  | 'TableStatusUpdated'
  | 'TableMerged'
  | 'TableUnmerged'
  | 'TableReserved'
  | 'TableSessionClosed'
  | 'TableCleared'
  | 'BusinessDayClosed'
  | 'BusinessDayOpened'
  | 'RESTAURANT_APPROVED'
  | 'StaffStatusUpdated'
  | 'menu_item_created'
  | 'menu_item_updated'
  | 'menu_item_deleted'
  | 'menu_item_availability_changed'
  | 'MenuItemCreated'
  | 'MenuItemUpdated'
  | 'MenuItemDeleted'
  | 'RECONNECTED';


export interface RealTimeEventPayload {
  eventId?: string;
  type: RealTimeEventType | string;
  orderId?: string;
  billId?: string;
  tableSessionId?: string;
  grandTotal?: number;
  paymentMethod?: string;
  parentOrderId?: string;
  ticketId?: string;
  station?: 'KITCHEN' | 'BAR' | 'HOOKAH';
  restaurantId?: string;
  restaurantName?: string;
  tableNumber?: string;
  tableId?: string;
  tableIds?: string[];
  table?: any;
  summary?: any;
  groupLabel?: string;
  estimatedPrepTimeMinutes?: number;
  etaTargetTimestamp?: string;
  reason?: string;
  timestamp: string;
  actor?: string;
  waiterName?: string;
  barStatus?: string;
  kitchenStatus?: string;
  hookahStatus?: string;
  status?: string;
  sessionId?: string;
  businessDayId?: string;
  employeeId?: string;
  menuItemId?: string;
  requestType?: string;
  customTitle?: string;
  name?: string;
  role?: string;
  lastLoginAt?: string;
  enabledModules?: string[];
  hasKitchen?: boolean;
  hasWaiter?: boolean;
  hasBar?: boolean;
  hasHookah?: boolean;
  hasInventory?: boolean;
  hasBilling?: boolean;
  hasTables?: boolean;
  data?: any;
  payload?: any;
}

type EventListener = (event: RealTimeEventPayload) => void;

function getWebSocketUrl(restaurantId: string, role: string = 'CUSTOMER', tableSessionId?: string, explicitToken?: string, explicitChannel?: string): string {
  let wsProto = 'wss:';
  let host = 'dinely.food';

  const cleanRole = (role || 'CUSTOMER').trim().toUpperCase();
  const roleLower = cleanRole.toLowerCase();
  const token = explicitToken || (typeof window !== 'undefined'
    ? (
        localStorage.getItem(`dinely_staff_token_${roleLower}`) ||
        sessionStorage.getItem(`dinely_staff_token_${roleLower}`) ||
        (cleanRole === 'KITCHEN' ? (localStorage.getItem('dinely_staff_token_chef') || sessionStorage.getItem('dinely_staff_token_chef')) : null) ||
        (cleanRole === 'BAR' ? (localStorage.getItem('dinely_staff_token_bartender') || sessionStorage.getItem('dinely_staff_token_bartender')) : null) ||
        (cleanRole === 'HOOKAH' ? (localStorage.getItem('dinely_staff_token_shisha') || sessionStorage.getItem('dinely_staff_token_shisha')) : null) ||
        localStorage.getItem('dinely_staff_token') ||
        sessionStorage.getItem('dinely_staff_token') ||
        localStorage.getItem('dinely_staff_token_staff') ||
        localStorage.getItem('dinely_platform_admin_id_token') ||
        sessionStorage.getItem('dinely_admin_token') ||
        localStorage.getItem('dinely_auth_token') ||
        sessionStorage.getItem('dinely_auth_token') ||
        ''
      )
    : '');
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';

  const cleanRest = (restaurantId || 'global').trim();
  const canonicalChannel = explicitChannel || (
    cleanRole === 'PLATFORM_ADMIN' || cleanRest.toLowerCase() === 'platform:admin'
      ? 'platform:admin'
      : `restaurant:${cleanRest}:${cleanRole.toLowerCase()}`
  );
  const channelQuery = `&channel=${encodeURIComponent(canonicalChannel)}`;

  if (typeof window !== 'undefined') {
    const cap = (window as any).Capacitor;
    const isNative = Boolean(
      cap?.isNativePlatform?.() ||
        window.location.protocol === 'capacitor:' ||
        Boolean(import.meta.env?.VITE_MOBILE_APP_TARGET)
    );
    if (isNative) {
      const baseWs = (import.meta.env?.VITE_WS_URL || 'wss://dinely.food/api/v1/ws').trim().replace(/^ws:\/\//, 'wss://');
      return `${baseWs}?restaurant_id=${encodeURIComponent(cleanRest)}&role=${encodeURIComponent(cleanRole)}${channelQuery}${tableSessionId ? `&table_session_id=${encodeURIComponent(tableSessionId)}` : ''}${tokenQuery}`;
    }
    const loc = window.location;
    wsProto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
    const h = loc.hostname;
    const isDev =
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h.endsWith('.localhost') ||
      h.includes('localhost') ||
      /^192\.168\./.test(h) ||
      /^10\./.test(h);

    if (isDev) {
      const devHost = (h.endsWith('.localhost') || h.includes('localhost')) ? '127.0.0.1' : h;
      return `${wsProto}//${devHost}:8000/api/v1/ws?restaurant_id=${encodeURIComponent(cleanRest)}&role=${encodeURIComponent(cleanRole)}${channelQuery}${tableSessionId ? `&table_session_id=${encodeURIComponent(tableSessionId)}` : ''}${tokenQuery}`;
    }

    // In AWS production, proxy WebSocket via same-origin host (e.g. wss://dinely.food/api/v1/ws or wss://<slug>.dinely.food/api/v1/ws)
    return `${wsProto}//${loc.host}/api/v1/ws?restaurant_id=${encodeURIComponent(cleanRest)}&role=${encodeURIComponent(cleanRole)}${channelQuery}${tableSessionId ? `&table_session_id=${encodeURIComponent(tableSessionId)}` : ''}${tokenQuery}`;
  }

  if (typeof process !== 'undefined' && process.env?.VITE_WS_URL) {
    return `${process.env.VITE_WS_URL}?restaurant_id=${encodeURIComponent(cleanRest)}&role=${encodeURIComponent(cleanRole)}${channelQuery}${tableSessionId ? `&table_session_id=${encodeURIComponent(tableSessionId)}` : ''}${tokenQuery}`;
  }

  return `wss://dinely.food/api/v1/ws?restaurant_id=${encodeURIComponent(cleanRest)}&role=${encodeURIComponent(cleanRole)}${channelQuery}${tableSessionId ? `&table_session_id=${encodeURIComponent(tableSessionId)}` : ''}${tokenQuery}`;
}

export type ConnectionStatusType = 'CONNECTED' | 'CONNECTING' | 'RECONNECTING' | 'DISCONNECTED';
type StatusListener = (status: ConnectionStatusType) => void;

class RealTimeEventBus {
  private listeners: Set<EventListener> = new Set();
  private statusListeners: Set<StatusListener> = new Set();
  private channel: BroadcastChannel | null = null;
  private ws: WebSocket | null = null;
  private processedEventIds: Set<string> = new Set();
  private status: ConnectionStatusType = 'DISCONNECTED';
  private currentRestaurantId: string | null = null;
  private currentRole: string = 'CUSTOMER';
  private currentChannel: string | null = null;
  private currentTableSessionId: string | null = null;
  private currentExplicitToken: string | null = null;
  private reconnectTimer: any = null;
  private pingInterval: any = null;

  private reconnectAttempts: number = 0;
  private consecutiveAuthFailures: number = 0;
  private tokenRefreshProvider: (() => Promise<string | null>) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel('dinely_realtime_eta_channel');
        this.channel.onmessage = (e) => {
          if (e.data && e.data.type) {
            this.notifyListeners(e.data, false);
          }
        };
      } catch (err) {
        console.warn('BroadcastChannel fallback setup:', err);
      }
    }

    // Auto-reconnect & state sync on tab visibility recovery
    if (typeof window !== 'undefined') {
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.currentRestaurantId) {
          if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            console.log('[WS_VISIBILITY_RECOVERY] Tab became active, reconnecting...');
            this.connect(this.currentRestaurantId, this.currentRole, this.currentTableSessionId || undefined);
          }
        }
      });
      window.addEventListener('online', () => {
        if (this.currentRestaurantId) {
          console.log('[WS_NETWORK_ONLINE] Network restored, reconnecting...');
          this.connect(this.currentRestaurantId, this.currentRole, this.currentTableSessionId || undefined);
        }
      });
    }
  }

  public getStatus(): ConnectionStatusType {
    return this.status;
  }

  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(newStatus: ConnectionStatusType) {
    if (this.status === newStatus) return;
    this.status = newStatus;
    this.statusListeners.forEach((fn) => {
      try {
        fn(newStatus);
      } catch (e) {}
    });
  }

  public setTokenRefreshProvider(provider: () => Promise<string | null>) {
    this.tokenRefreshProvider = provider;
  }

  public connect(restaurantId: string, role: string = 'CUSTOMER', tableSessionId?: string, explicitToken?: string, channel?: string) {
    if (!restaurantId) return;

    const cleanRest = restaurantId.trim();
    const cleanRole = (role || 'CUSTOMER').trim().toUpperCase();
    const normalizedRole = cleanRole === 'RESTAURANT_OWNER' ? 'OWNER' : cleanRole;
    const currentNormalizedRole = (this.currentRole || 'CUSTOMER').trim().toUpperCase() === 'RESTAURANT_OWNER' ? 'OWNER' : (this.currentRole || 'CUSTOMER').trim().toUpperCase();

    // Prevent redundant socket recreation if already connected or connecting to this tenant & role
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) &&
      this.currentRestaurantId === cleanRest &&
      currentNormalizedRole === normalizedRole &&
      this.currentTableSessionId === (tableSessionId || null) &&
      (!channel || this.currentChannel === channel)
    ) {
      return;
    }

    this.disconnect();

    this.currentRestaurantId = cleanRest;
    this.currentRole = normalizedRole;
    this.currentTableSessionId = tableSessionId || null;
    this.currentChannel = channel || null;
    if (explicitToken !== undefined) {
      this.currentExplicitToken = explicitToken;
    }

    // Strict Tenant Isolation: Scope in-browser BroadcastChannel to this tenant only
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        if (this.channel) {
          this.channel.close();
        }
        this.channel = new BroadcastChannel(`dinely_realtime_${cleanRest}`);
        this.channel.onmessage = (e) => {
          if (e.data && e.data.type) {
            this.notifyListeners(e.data, false);
          }
        };
      } catch (err) {
        console.warn('BroadcastChannel setup:', err);
      }
    }

    // Only skip external WebSocket when offline demo mock is active
    if (cleanRest.startsWith('demo-') && typeof window !== 'undefined' && (window as any).__DINELY_DEMO_MOCK__ === true) {
      this.setStatus('CONNECTED');
      return;
    }

    this.setStatus(this.reconnectAttempts > 0 ? 'RECONNECTING' : 'CONNECTING');

    const openSocket = (resolvedToken?: string) => {
      const wsUrl = getWebSocketUrl(cleanRest, normalizedRole, tableSessionId, resolvedToken || this.currentExplicitToken || undefined, this.currentChannel || undefined);
      console.log('[WS_CONNECTING] URL:', wsUrl.replace(/([?&]token=)[^&]+/i, '$1[REDACTED]'));

      try {
        this.ws = new WebSocket(wsUrl);
        this.bindSocketHandlers(cleanRest, normalizedRole);
      } catch (err) {
        console.error('[WS_INIT_ERROR]:', err);
        this.setStatus('DISCONNECTED');
      }
    };

    const hasStoredStaffToken = typeof window !== 'undefined' && Boolean(
      this.currentExplicitToken ||
      localStorage.getItem(`dinely_staff_token_${normalizedRole.toLowerCase()}`) ||
      sessionStorage.getItem(`dinely_staff_token_${normalizedRole.toLowerCase()}`) ||
      localStorage.getItem('dinely_staff_token') ||
      localStorage.getItem('dinely_auth_token')
    );

    if (!hasStoredStaffToken && normalizedRole !== 'CUSTOMER') {
      getValidFirebaseIdToken()
        .then((fbToken) => {
          if (fbToken) this.currentExplicitToken = fbToken;
          openSocket(fbToken || undefined);
        })
        .catch(() => openSocket());
      return;
    }

    openSocket();
  }

  private bindSocketHandlers(cleanRest: string, normalizedRole: string) {
    if (!this.ws) return;
    try {

      this.ws.onopen = () => {
        console.log('[WS_CONNECTED] Scoped to restaurant:', cleanRest, 'role:', normalizedRole, 'channel:', this.currentChannel || 'auto');
        const wasReconnecting = this.reconnectAttempts > 0;
        this.setStatus('CONNECTED');
        this.reconnectAttempts = 0;
        this.consecutiveAuthFailures = 0;
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }

        if (this.pingInterval) clearInterval(this.pingInterval);
        this.pingInterval = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send('ping');
          }
        }, 20000);

        if (wasReconnecting) {
          this.notifyListeners({
            type: 'RECONNECTED',
            restaurantId: cleanRest,
            timestamp: new Date().toISOString(),
          }, false);
        }
      };

      this.ws.onmessage = (msgEvent) => {
        if (msgEvent.data === 'pong') return;

        try {
          const raw = JSON.parse(msgEvent.data);
          const eventId = raw.event_id || raw.eventId || (raw.payload && (raw.payload.eventId || raw.payload.event_id));

          if (eventId) {
            if (this.processedEventIds.has(eventId)) {
              return; // Event deduplication
            }
            this.processedEventIds.add(eventId);
            if (this.processedEventIds.size > 500) {
              const first = Array.from(this.processedEventIds)[0];
              this.processedEventIds.delete(first);
            }
          }

          const payloadObj = raw.payload || {};
          const restId = raw.restaurant_id || raw.restaurantId || payloadObj.restaurantId || payloadObj.restaurant_id;
          const tblNum = raw.table_number || raw.tableNumber || payloadObj.tableNumber || payloadObj.table_number;
          const tblSessId = raw.table_session_id || raw.tableSessionId || payloadObj.tableSessionId || payloadObj.table_session_id;
          const correlationId = raw.correlation_id || raw.correlationId || payloadObj.correlation_id || payloadObj.correlationId;

          const mappedPayload: RealTimeEventPayload = {
            eventId,
            type: raw.type,
            restaurantId: restId,
            tableNumber: tblNum,
            tableSessionId: tblSessId,
            timestamp: raw.timestamp || new Date().toISOString(),
            ...payloadObj,
            payload: payloadObj,
            data: payloadObj,
            order: payloadObj,
            ...(correlationId ? { correlationId, correlation_id: correlationId } : {}),
          };

          // Dispatch event exactly once to listeners
          this.notifyListeners(mappedPayload, false);
        } catch (err) {
          console.error('[WS_MESSAGE_PARSE_ERROR]:', err);
        }
      };

      this.ws.onclose = async (event: CloseEvent) => {
        this.setStatus('DISCONNECTED');
        if (this.pingInterval) {
          clearInterval(this.pingInterval);
          this.pingInterval = null;
        }

        // If closed with code 1008 (Unauthorized) or 1006 (handshake 403 on expired Firebase token), attempt token refresh
        if (event.code === 1008 || (event.code === 1006 && (this.currentRole === 'PLATFORM_ADMIN' || this.currentRole === 'OWNER'))) {
          this.consecutiveAuthFailures++;

          // Attempt token refresh via provider first, then Firebase
          if (this.tokenRefreshProvider) {
            try {
              const refreshed = await this.tokenRefreshProvider();
              if (refreshed) {
                this.currentExplicitToken = refreshed;
              }
            } catch (err) {
              console.warn('[WS_TOKEN_REFRESH_FAILED]:', err);
            }
          } else if (typeof window !== 'undefined') {
            try {
              const freshToken = await getValidFirebaseIdToken(true);
              if (freshToken) {
                this.currentExplicitToken = freshToken;
                localStorage.setItem('dinely_auth_token', freshToken);
                if (this.currentRole === 'PLATFORM_ADMIN' || this.currentRole === 'ADMIN') {
                  localStorage.setItem('dinely_platform_admin_id_token', freshToken);
                  sessionStorage.setItem('dinely_admin_token', freshToken);
                }
              }
            } catch (tokErr) {
              console.warn('[WS_TOKEN_REFRESH_FAILED]:', tokErr);
            }
          }

          // Strict infinite reconnect loop prevention: halt on persistent auth rejection
          if (this.consecutiveAuthFailures >= 3) {
            console.warn('[WS_AUTH_HALTED] Halting WebSocket reconnection: authentication failed 3 consecutive times (code 1008). No infinite reconnect loop.');
            this.setStatus('DISCONNECTED');
            return;
          }
        } else {
          this.consecutiveAuthFailures = 0;
        }

        this.reconnectAttempts++;

        // Bound maximum reconnect attempts across all network errors
        if (this.reconnectAttempts > 6) {
          console.warn('[WS_RECONNECT_CEILING] Halting automatic WebSocket reconnection due to maximum attempts reached.');
          this.setStatus('DISCONNECTED');
          return;
        }

        const backoffMs = Math.min(2000 * Math.pow(1.5, Math.min(this.reconnectAttempts, 5)), 10000);
        console.log(`[WS_DISCONNECTED] Reconnecting attempt #${this.reconnectAttempts} in ${Math.round(backoffMs)}ms... (code: ${event.code})`);
        this.setStatus('RECONNECTING');

        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
          if (this.currentRestaurantId) {
            this.connect(
              this.currentRestaurantId,
              this.currentRole,
              this.currentTableSessionId || undefined,
              this.currentExplicitToken || undefined,
              this.currentChannel || undefined
            );
          }
        }, backoffMs);
      };

      this.ws.onerror = (_err) => {
        console.warn('[WS_ERROR]: Network or socket issue encountered');
      };
    } catch (e) {
      console.error('[WS_INIT_FAILED]:', e);
      this.setStatus('DISCONNECTED');
    }
  }

  private getEventAlias(type: string): string | null {
    const aliases: Record<string, string> = {
      order_created: 'OrderCreated',
      OrderCreated: 'order_created',
      order_ready: 'OrderReady',
      OrderReady: 'order_ready',
      order_status_updated: 'OrderStatusUpdated',
      service_request_created: 'CustomerRequestCreated',
      CustomerRequestCreated: 'service_request_created',
      service_request_updated: 'CustomerRequestUpdated',
      CustomerRequestUpdated: 'service_request_updated',
      table_session_closed: 'TableSessionClosed',
      TableSessionClosed: 'table_session_closed',
      table_status_updated: 'TableStatusUpdated',
      TableStatusUpdated: 'table_status_updated',
      BillRequested: 'bill_updated',
      BillPaid: 'payment_updated',
    };
    return aliases[type] || null;
  }

  public disconnect() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      // Detach all handlers before closing to prevent unwanted onclose event execution
      this.ws.onopen = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      try {
        this.ws.close(1000, 'Intentional disconnect');
      } catch (e) {}
      this.ws = null;
    }
    this.setStatus('DISCONNECTED');
  }

  public subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public emit(type: RealTimeEventType, payload: Partial<RealTimeEventPayload>): RealTimeEventPayload {
    const fullPayload: RealTimeEventPayload = {
      type,
      timestamp: new Date().toISOString(),
      actor: payload.actor || 'System',
      ...payload,
    };

    this.notifyListeners(fullPayload, true);

    if (this.channel) {
      try {
        this.channel.postMessage(fullPayload);
      } catch (err) {}
    }

    return fullPayload;
  }

  public publish(type: RealTimeEventType, payload: Partial<RealTimeEventPayload>): RealTimeEventPayload {
    return this.emit(type, payload);
  }

  public isEventProcessed(eventId?: string): boolean {
    if (!eventId) return false;
    return this.processedEventIds.has(eventId);
  }

  public markEventProcessed(eventId?: string): void {
    if (!eventId) return;
    this.processedEventIds.add(eventId);
    if (this.processedEventIds.size > 500) {
      const first = Array.from(this.processedEventIds)[0];
      this.processedEventIds.delete(first);
    }
  }

  private notifyListeners(event: RealTimeEventPayload, isLocal: boolean) {
    // Client-side tenant guard: do not process events for other restaurants unless platform admin
    if (
      event.restaurantId &&
      this.currentRestaurantId &&
      this.currentRole !== 'PLATFORM_ADMIN'
    ) {
      const evRest = event.restaurantId.toLowerCase().trim();
      const curRest = this.currentRestaurantId.toLowerCase().trim();
      const isDirectMatch = evRest === curRest;
      const isSubdomainMatch = typeof window !== 'undefined' && (
        window.location.hostname.includes(evRest) ||
        window.location.hostname.includes(curRest) ||
        (localStorage.getItem('dinely_restaurant_id') || '').toLowerCase().trim() === evRest ||
        (sessionStorage.getItem('dinely_restaurant_id') || '').toLowerCase().trim() === evRest ||
        (localStorage.getItem('dinely_active_restaurant_id') || '').toLowerCase().trim() === evRest
      );

      if (!isDirectMatch && !isSubdomainMatch) {
        return;
      }
    }

    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error('Error in realtime listener:', err);
      }
    });
  }
}

export const realtimeBus = new RealTimeEventBus();
