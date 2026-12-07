import {
  Order,
  FulfillmentTicket,
  getFulfillmentStation,
} from '../../types';
import { BaseApiClient } from '../core/baseClient';
import {
  delay,
  getApiBaseUrl,
  normalizeOrder,
} from '../core/helpers';
import { realtimeBus } from '../realtime';

export class OrderClient {
  constructor(private base: BaseApiClient) {}

  async getOrders(
    restaurantId?: string,
    options?: { station?: 'KITCHEN' | 'BAR' | 'HOOKAH' | string; activeOnly?: boolean; businessDayId?: string; eventId?: string; excludeEvents?: boolean }
  ): Promise<Order[]> {
    const targetId = this.base.resolveTenantRestaurantId(restaurantId);
    if (!targetId) return [];

    try {
      let endpoint = `/orders/restaurant/${encodeURIComponent(targetId)}`;
      const params = new URLSearchParams();
      if (options?.station) {
        params.append('station', options.station);
      }
      if (options?.activeOnly) {
        params.append('active_only', 'true');
      }
      if (options?.businessDayId) {
        params.append('business_day_id', options.businessDayId);
      }
      if (options?.eventId) {
        params.append('event_id', options.eventId);
      }
      if (options?.excludeEvents) {
        params.append('exclude_events', 'true');
      }
      const qs = params.toString();
      if (qs) {
        endpoint += `?${qs}`;
      }

      const rawOrds = await this.base.executeProtectedRequest<any[]>(
        endpoint,
        { method: 'GET' }
      );
      if (Array.isArray(rawOrds)) {
        const remoteOrds: Order[] = rawOrds.map((data: any) => normalizeOrder(data));
        if (!options?.station && !options?.eventId) {
          const remoteIds = new Set(remoteOrds.map((o) => o.id));
          this.base.orders = this.base.orders
            .filter((o) => o.restaurantId !== targetId && !remoteIds.has(o.id))
            .concat(remoteOrds);
          this.base.saveDatabase();
        }
        return remoteOrds;
      }
    } catch (e) {
      console.warn('API fetch for getOrders failed:', e);
    }

    this.base.loadDatabase();
    return this.base.orders
      .filter((o) => {
        if (o.restaurantId !== targetId) return false;
        if (options?.eventId && o.eventId !== options.eventId) return false;
        if (options?.excludeEvents && o.eventId) return false;
        if (options?.activeOnly) {
          const isFinished = o.status === 'COMPLETED' || o.status === 'DELIVERED' || o.status === 'CANCELLED';
          if (isFinished) return false;
        }
        if (options?.station) {
          const st = options.station.toUpperCase();
          const hasStationItem = (o.items || []).some(
            (item: any) => getFulfillmentStation(item) === st
          );
          if (!hasStationItem) return false;
        }
        return true;
      })
      .map(normalizeOrder);
  }

  async getEventOrders(
    eventId: string,
    restaurantId?: string,
    options?: { station?: string; activeOnly?: boolean }
  ): Promise<Order[]> {
    return this.getOrders(restaurantId, { ...options, eventId });
  }

  async getCustomerOrders(restaurantId?: string, tableId?: string, tableSessionId?: string): Promise<Order[]> {
    const targetRestId = this.base.resolveTenantRestaurantId(restaurantId);
    if (!targetRestId) return [];

    try {
      const apiBase = getApiBaseUrl();
      let url = `${apiBase}/orders/customer?restaurant_id=${encodeURIComponent(targetRestId)}`;
      if (tableSessionId) {
        url += `&table_session_id=${encodeURIComponent(tableSessionId)}`;
      }
      if (tableId) {
        url += `&table_id=${encodeURIComponent(tableId)}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const rawOrds = await res.json();
        if (Array.isArray(rawOrds)) {
          const remoteOrds: Order[] = rawOrds.map((data: any) => normalizeOrder(data));
          return remoteOrds;
        }
      }
    } catch (e) {
      console.warn('API GET for customer orders failed:', e);
    }

    this.base.loadDatabase();
    return this.base.orders
      .filter(
        (o) =>
          o.restaurantId === targetRestId &&
          (tableSessionId ? o.tableSessionId === tableSessionId : tableId ? o.tableId === tableId || o.tableNumber === tableId : true)
      )
      .map(normalizeOrder);
  }

  async getOrderById(orderId: string): Promise<Order | null> {
    const cached = this.base.orders.find((o) => o.id === orderId);
    if (cached) return normalizeOrder(cached);

    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/orders/${encodeURIComponent(orderId)}`);
      if (res.ok) {
        const raw = await res.json();
        return normalizeOrder(raw);
      }
    } catch (e) {
      console.warn(`[getOrderById] Failed to fetch order ${orderId}:`, e);
    }
    return null;
  }

  async createOrder(orderData: Partial<Order>): Promise<Order> {
    const restId = this.base.resolveTenantRestaurantId(orderData.restaurantId) || this.base.getCurrentRestaurantId();
    if (!restId) throw new Error("No active restaurant selected for order creation");

    try {
      const apiBase = getApiBaseUrl();
      const isEventOrder = Boolean(orderData.eventId) || orderData.orderType === 'WEDDING_EVENT';
      const isDeliveryOrder = orderData.orderType === 'DELIVERY';
      const payload = {
        id: orderData.id,
        restaurantId: restId,
        tableId: isDeliveryOrder ? undefined : (orderData.tableId || (isEventOrder ? undefined : `tbl-${restId}-${(orderData.tableNumber || 'Table 01').toLowerCase().replace(/\s+/g, '_')}`)),
        tableNumber: isDeliveryOrder ? 'DELIVERY' : (orderData.tableNumber || 'Table 01'),
        tableSessionId: isDeliveryOrder ? undefined : (orderData.tableSessionId || (isEventOrder ? undefined : `sess-${restId}-${Date.now()}`)),
        customerName: orderData.customerName || 'Guest',
        notes: orderData.notes || '',
        orderType: orderData.orderType || (isEventOrder ? 'WEDDING_EVENT' : 'DINE_IN'),
        eventId: orderData.eventId || undefined,
        eventName: orderData.eventName || undefined,
        idempotencyKey: (orderData as any).idempotencyKey || undefined,
        legalDrinkingAgeAffirmed: (orderData as any).legalDrinkingAgeAffirmed,
        customerPhone: (orderData as any).customerPhone || undefined,
        customerEmail: (orderData as any).customerEmail || undefined,
        deliveryAddress: (orderData as any).deliveryAddress || orderData.deliveryMeta?.deliveryAddress || undefined,
        deliveryLandmark: (orderData as any).deliveryLandmark || orderData.deliveryMeta?.landmark || undefined,
        deliveryLat: (orderData as any).deliveryLat ?? orderData.deliveryMeta?.latitude ?? undefined,
        deliveryLng: (orderData as any).deliveryLng ?? orderData.deliveryMeta?.longitude ?? undefined,
        liveLocationEnabled: (orderData as any).liveLocationEnabled ?? orderData.deliveryMeta?.liveLocationEnabled ?? undefined,
        deliveryMeta: orderData.deliveryMeta || undefined,
        items: (orderData.items || []).map((i) => ({
          id: i.id,
          menuItemId: i.menuItemId || i.id,
          name: i.name,
          price: isEventOrder ? undefined : (typeof i.price === 'number' ? i.price : parseFloat(i.price as any) || 0),
          quantity: i.quantity,
          notes: i.notes || '',
          targetDestination: i.targetDestination || getFulfillmentStation(i),
          isAlcoholic: Boolean(i.isAlcoholic),
        })),
      };

      const idempotencyKey = (orderData as any).idempotencyKey || orderData.id || `ord-idem-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      payload.idempotencyKey = idempotencyKey;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      };

      const res = await fetch(`${apiBase}/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        if (data && data.id) {
          const createdOrd: Order = {
            id: data.id,
            displayOrderNumber: data.order_number || data.orderNumber || data.displayOrderNumber || (data.id ? `#ORD-${String(data.id).slice(-4)}` : '#ORD-1'),
            restaurantId: data.restaurant_id || restId,
            tableId: data.table_id || payload.tableId,
            tableNumber: data.table_number || payload.tableNumber,
            tableSessionId: data.table_session_id || payload.tableSessionId,
            status: data.status || 'PENDING',
            kitchenStatus: data.kitchen_status || 'PENDING',
            barStatus: data.bar_status || 'PENDING',
            customerName: data.customer_name || 'Guest',
            notes: data.notes || '',
            orderType: data.order_type || data.orderType || payload.orderType,
            eventId: data.event_id || data.eventId || payload.eventId,
            eventName: data.event_name || data.eventName || payload.eventName,
            pickupCode: data.pickup_code || data.pickupCode || (orderData as any).pickupCode,
            pickupStatus: data.pickup_status || data.pickupStatus || 'UNCLAIMED',
            claimedAt: data.claimed_at || data.claimedAt,
            idempotencyKey: data.idempotency_key || data.idempotencyKey || idempotencyKey,
            items: (data.items || data.items_json || payload.items || []).map((i: any) => ({
              id: i.id || `oi-${data.id}`,
              menuItemId: i.menuItemId || i.menu_item_id || i.id,
              name: i.name,
              quantity: i.quantity,
              price: isEventOrder ? undefined : (typeof i.price === 'number' ? i.price : parseFloat(i.price) || 0),
              notes: i.notes || '',
              targetDestination: i.targetDestination || getFulfillmentStation(i),
            })),
            totalAmount: isEventOrder ? 0 : (data.total_amount || orderData.totalAmount || 0),
            taxAmount: isEventOrder ? 0 : (data.tax_amount || 0),
            subtotal: isEventOrder ? 0 : (data.subtotal || 0),
            tipAmount: isEventOrder ? 0 : (data.tip_amount || orderData.tipAmount || 0),
            taxBreakdown: isEventOrder ? [] : (data.tax_breakdown || []),
            estimatedPrepTimeMinutes: data.estimated_prep_time_minutes ?? data.estimatedPrepTimeMinutes ?? undefined,
            etaTargetTimestamp: data.eta_target_timestamp || undefined,
            paymentStatus: data.payment_status || 'UNPAID',
            createdAt: data.created_at || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          this.base.orders.unshift(createdOrd);
          this.base.saveDatabase();
          realtimeBus.emit('OrderCreated' as any, {
            orderId: createdOrd.id,
            restaurantId: createdOrd.restaurantId,
            tableId: createdOrd.tableId,
            tableNumber: createdOrd.tableNumber,
            tableSessionId: createdOrd.tableSessionId,
            data: createdOrd,
          });
          return createdOrd;
        }
      } else {
        let errorDetail = '';
        try {
          const errJson = await res.json();
          errorDetail = errJson.detail || errJson.message || JSON.stringify(errJson);
        } catch (_) {
          errorDetail = await res.text();
        }
        throw new Error(errorDetail || `Server returned status ${res.status}`);
      }
    } catch (e: any) {
      console.error('API POST for createOrder failed:', e);
      throw new Error(e?.message || 'Failed to connect to backend database.');
    }
    throw new Error('Failed to create order');
  }

  async getFulfillmentTickets(restaurantId?: string, station?: 'KITCHEN' | 'BAR'): Promise<FulfillmentTicket[]> {
    this.base.loadDatabase();
    await delay(50);
    const targetId = this.base.resolveTenantRestaurantId(restaurantId);
    if (!targetId) return [];

    this.ensureFulfillmentTickets(targetId);

    return this.base.fulfillmentTickets.filter(
      (t) => t.restaurantId === targetId && (!station || t.station === station)
    );
  }

  public ensureFulfillmentTickets(restaurantId: string) {
    const ordersForRest = this.base.orders.filter((o) => o.restaurantId === restaurantId);
    ordersForRest.forEach((o) => {
      const kitchenItems = o.items.filter((i) => getFulfillmentStation(i) === 'KITCHEN');
      const barItems = o.items.filter((i) => getFulfillmentStation(i) === 'BAR');
      const hookahItems = o.items.filter((i) => getFulfillmentStation(i) === 'HOOKAH');

      if (kitchenItems.length > 0) {
        const existingK = this.base.fulfillmentTickets.find(
          (t) => t.parentOrderId === o.id && t.station === 'KITCHEN'
        );
        if (!existingK) {
          this.base.fulfillmentTickets.push({
            id: `K-TICKET-${o.id}`,
            parentOrderId: o.id,
            restaurantId: o.restaurantId,
            tableNumber: o.tableNumber,
            tableSessionId: o.tableSessionId,
            station: 'KITCHEN',
            status: (o.kitchenStatus as any) || (o.status === 'READY' ? 'READY' : o.status === 'PREPARING' ? 'PREPARING' : 'PENDING'),
            items: kitchenItems,
            createdAt: o.createdAt,
            updatedAt: o.updatedAt,
            customerName: o.customerName,
            orderType: o.orderType,
          });
        }
      }

      if (barItems.length > 0) {
        const existingB = this.base.fulfillmentTickets.find(
          (t) => t.parentOrderId === o.id && t.station === 'BAR'
        );
        if (!existingB) {
          this.base.fulfillmentTickets.push({
            id: `B-TICKET-${o.id}`,
            parentOrderId: o.id,
            restaurantId: o.restaurantId,
            tableNumber: o.tableNumber,
            tableSessionId: o.tableSessionId,
            station: 'BAR',
            status: (o.barStatus as any) || (o.status === 'READY' ? 'READY' : o.status === 'PREPARING' ? 'PREPARING' : 'PENDING'),
            items: barItems,
            createdAt: o.createdAt,
            updatedAt: o.updatedAt,
            customerName: o.customerName,
            orderType: o.orderType,
          });
        }
      }

      if (hookahItems.length > 0) {
        const existingH = this.base.fulfillmentTickets.find(
          (t) => t.parentOrderId === o.id && t.station === 'HOOKAH'
        );
        if (!existingH) {
          this.base.fulfillmentTickets.push({
            id: `H-TICKET-${o.id}`,
            parentOrderId: o.id,
            restaurantId: o.restaurantId,
            tableNumber: o.tableNumber,
            tableSessionId: o.tableSessionId,
            station: 'HOOKAH',
            status: (o.hookahStatus as any) || (o.status === 'READY' ? 'READY' : o.status === 'PREPARING' ? 'PREPARING' : 'PENDING'),
            items: hookahItems,
            createdAt: o.createdAt,
            updatedAt: o.updatedAt,
            customerName: o.customerName,
            orderType: o.orderType,
          });
        }
      }
    });
    this.base.saveDatabase();
  }

  async updateFulfillmentTicketStatus(
    ticketIdOrOrderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED' | any,
    station?: 'KITCHEN' | 'BAR' | string
  ) {
    await delay(100);
    const ticket = this.base.fulfillmentTickets.find((t) => {
      if (t.id === ticketIdOrOrderId) return true;
      if (t.parentOrderId === ticketIdOrOrderId) {
        if (station) return t.station === station;
        return true;
      }
      return false;
    });

    if (!ticket) return null;

    ticket.status = status;
    ticket.updatedAt = new Date().toISOString();
    if (status === 'COMPLETED') {
      ticket.completedAt = new Date().toISOString();
    }

    let allReady = false;
    let allCompleted = false;
    const parentOrder = this.base.orders.find((o) => o.id === ticket.parentOrderId);
    if (parentOrder) {
      if (ticket.station === 'KITCHEN') {
        parentOrder.kitchenStatus = status;
        if (status === 'COMPLETED') parentOrder.kitchenCompletedAt = new Date().toISOString();
      } else if (ticket.station === 'BAR') {
        parentOrder.barStatus = status;
        if (status === 'COMPLETED') parentOrder.barCompletedAt = new Date().toISOString();
      } else if (ticket.station === 'HOOKAH') {
        parentOrder.hookahStatus = status;
        if (status === 'COMPLETED') parentOrder.hookahCompletedAt = new Date().toISOString();
      }

      const orderTickets = this.base.fulfillmentTickets.filter((t) => t.parentOrderId === parentOrder.id);
      allReady = orderTickets.every((t) => t.status === 'READY' || t.status === 'COMPLETED');
      allCompleted = orderTickets.every((t) => t.status === 'COMPLETED');

      if (allCompleted) {
        parentOrder.status = 'COMPLETED';
      } else if (allReady) {
        parentOrder.status = 'READY';
        parentOrder.readyAt = new Date().toISOString();
      } else if (orderTickets.some((t) => t.status === 'PREPARING' || t.status === 'ACCEPTED')) {
        if (parentOrder.status !== 'READY' && parentOrder.status !== 'DELIVERED' && parentOrder.status !== 'COMPLETED') {
          parentOrder.status = 'PREPARING';
        }
      }
      parentOrder.updatedAt = new Date().toISOString();
    }

    this.base.saveDatabase();

    const targetOrderId = parentOrder?.id || ticket.parentOrderId || ticketIdOrOrderId;
    if (targetOrderId) {
      try {
        const updateBody: any = { station: ticket.station };
        if (ticket.station === 'KITCHEN') {
          updateBody.kitchenStatus = status;
        } else if (ticket.station === 'BAR') {
          updateBody.barStatus = status;
        } else if (ticket.station === 'HOOKAH') {
          updateBody.hookahStatus = status;
        }
        if (allCompleted) {
          updateBody.status = 'COMPLETED';
        } else if (allReady) {
          updateBody.status = 'READY';
        } else if (status === 'PREPARING' || status === 'ACCEPTED') {
          updateBody.status = 'PREPARING';
        }

        const apiBase = getApiBaseUrl();
        const roleName = ticket.station || 'KITCHEN';
        const token =
          localStorage.getItem(`dinely_staff_token_${roleName.toLowerCase()}`) ||
          localStorage.getItem('dinely_auth_token') ||
          '';
        fetch(`${apiBase}/orders/${encodeURIComponent(targetOrderId)}/status`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(updateBody),
        }).catch((err) => console.warn('[updateFulfillmentTicketStatus] PUT error:', err));
      } catch (e) {
        console.warn('[updateFulfillmentTicketStatus] Backend status persist:', e);
      }
    }

    realtimeBus.emit('FulfillmentTicketUpdated' as any, {
      ticketId: ticket.id,
      parentOrderId: ticket.parentOrderId,
      restaurantId: ticket.restaurantId,
      station: ticket.station,
      status: ticket.status,
      data: ticket,
    });

    if (ticket.station === 'BAR') {
      realtimeBus.emit('BarStatusUpdated' as any, {
        orderId: ticket.parentOrderId,
        restaurantId: ticket.restaurantId,
        barStatus: status,
        data: parentOrder,
      });
    } else {
      realtimeBus.emit('KitchenStatusUpdated' as any, {
        orderId: ticket.parentOrderId,
        restaurantId: ticket.restaurantId,
        kitchenStatus: status,
        data: parentOrder,
      });
    }

    return ticket;
  }

  async acceptOrder(orderId: string, prepTime: number) {
    let order = this.base.orders.find((o) => o.id === orderId);
    const targetEta = new Date(Date.now() + prepTime * 60000).toISOString();

    try {
      const resp = await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'PREPARING',
            kitchenStatus: 'PREPARING',
            estimatedPrepTimeMinutes: prepTime,
            etaTargetTimestamp: targetEta,
          }),
        },
        'KITCHEN'
      );
      if (resp && resp.id) {
        const normalized = normalizeOrder(resp);
        const idx = this.base.orders.findIndex((o) => o.id === normalized.id);
        if (idx !== -1) {
          this.base.orders[idx] = { ...this.base.orders[idx], ...normalized };
        } else {
          this.base.orders.unshift(normalized);
        }
        order = this.base.orders.find((o) => o.id === orderId);
      }
    } catch (e) {
      console.warn('Backend acceptOrder failed, updating local state:', e);
    }

    if (order) {
      order.status = 'IN_KITCHEN';
      order.kitchenStatus = 'PREPARING';
      order.estimatedPrepTimeMinutes = prepTime;
      order.acceptedAt = new Date().toISOString();
      order.etaTargetTimestamp = targetEta;
      order.isTimerPaused = false;
      this.base.saveDatabase();

      realtimeBus.emit('OrderAccepted' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        data: order,
      });

      realtimeBus.emit('ETAUpdated' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        estimatedPrepTimeMinutes: prepTime,
        etaTargetTimestamp: targetEta,
        data: order,
      });
    }
    return order;
  }

  async updateOrderETA(orderId: string, deltaOrMins: number, reason?: string, note?: string) {
    let order = this.base.orders.find((o) => o.id === orderId);
    const currentMins = order?.estimatedPrepTimeMinutes || 15;
    let newMins = currentMins;
    const isDelta = deltaOrMins === 5 || deltaOrMins === -5;

    if (isDelta) {
      newMins = Math.max(1, currentMins + deltaOrMins);
    } else {
      newMins = Math.max(1, deltaOrMins);
    }

    const baseTime = order?.etaTargetTimestamp ? new Date(order.etaTargetTimestamp).getTime() : Date.now();
    const newTargetTimestamp = isDelta
      ? new Date(baseTime + deltaOrMins * 60000).toISOString()
      : new Date(Date.now() + newMins * 60000).toISOString();

    if (order) {
      order.estimatedPrepTimeMinutes = newMins;
      order.etaTargetTimestamp = newTargetTimestamp;
      if (reason || note) {
        if (!order.etaHistory) order.etaHistory = [];
        order.etaHistory.unshift({
          timestamp: new Date().toISOString(),
          oldEta: currentMins,
          newEta: newMins,
          previousMinutes: currentMins,
          newMinutes: newMins,
          changedBy: 'Kitchen Chef',
          reason: reason || note || 'Adjusted by Chef',
          updatedBy: 'Kitchen Chef',
        });
      }
      this.base.saveDatabase();
    }

    try {
      const resp = await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/eta`,
        {
          method: 'PUT',
          body: JSON.stringify({
            deltaMinutes: isDelta ? deltaOrMins : undefined,
            estimatedPrepTimeMinutes: newMins,
            targetTimestamp: newTargetTimestamp,
            etaTargetTimestamp: newTargetTimestamp,
            reason: reason || note || 'Adjusted by Chef',
          }),
        },
        'KITCHEN'
      );
      if (resp && resp.id) {
        const normalized = normalizeOrder(resp);
        const idx = this.base.orders.findIndex((o) => o.id === normalized.id);
        if (idx !== -1) {
          this.base.orders[idx] = { ...this.base.orders[idx], ...normalized };
        } else {
          this.base.orders.unshift(normalized);
        }
        order = this.base.orders.find((o) => o.id === orderId);
        this.base.saveDatabase();
      }
    } catch (e) {
      console.warn('Backend /orders/eta failed, fallback to /status:', e);
      try {
        await this.base.executeProtectedRequest<any>(
          `/orders/${encodeURIComponent(orderId)}/status`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              estimatedPrepTimeMinutes: newMins,
              etaTargetTimestamp: newTargetTimestamp,
            }),
          },
          'KITCHEN'
        );
      } catch (err2) {
        console.warn('Backend fallback to /status failed:', err2);
      }
    }

    const updatedOrder = order || {
      id: orderId,
      estimatedPrepTimeMinutes: newMins,
      etaTargetTimestamp: newTargetTimestamp,
    };

    realtimeBus.emit('ETAUpdated' as any, {
      orderId: orderId,
      restaurantId: order?.restaurantId,
      tableNumber: order?.tableNumber,
      estimatedPrepTimeMinutes: newMins,
      etaTargetTimestamp: newTargetTimestamp,
      data: updatedOrder,
    });
    realtimeBus.emit('order_status_updated' as any, updatedOrder);

    return updatedOrder;
  }

  async toggleOrderTimer(orderId: string) {
    await delay(100);
    const order = this.base.orders.find((o) => o.id === orderId);
    if (order) {
      order.isTimerPaused = !order.isTimerPaused;
      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('ETAUpdated' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        data: order,
      });
    }
    return order;
  }

  async markOrderReady(orderId: string) {
    try {
      await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: 'PUT',
          body: JSON.stringify({ status: 'READY', kitchenStatus: 'READY' }),
        }
      );
    } catch (e) {
      console.warn('API PUT for markOrderReady failed:', e);
    }

    const order = this.base.orders.find((o) => o.id === orderId);
    if (order) {
      order.status = 'READY';
      order.readyAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('OrderReady' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        data: order,
      });
    }
    return order;
  }

  async requestWaiter(orderId: string, station: string = 'KITCHEN', notes?: string) {
    try {
      await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/request-waiter`,
        {
          method: 'POST',
          body: JSON.stringify({ station, notes }),
        }
      );
    } catch (e) {
      console.warn('API POST for requestWaiter failed:', e);
    }

    const order = this.base.orders.find((o) => o.id === orderId);
    if (order) {
      const st = station.toUpperCase();
      if (st === 'KITCHEN') {
        order.kitchenStatus = 'READY';
        (order as any).kitchenWaiterRequested = true;
      } else if (st === 'BAR') {
        order.barStatus = 'READY';
        (order as any).barWaiterRequested = true;
      } else if (st === 'HOOKAH') {
        order.hookahStatus = 'READY';
        (order as any).hookahWaiterRequested = true;
      }
      order.deliveryStatus = 'WAITING_FOR_WAITER';
      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('WaiterRequested' as any, {
        orderId: order.id,
        station: st as any,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        data: order,
      });
    }
    return order;
  }

  async collectOrder(orderId: string, station?: string, waiterName?: string) {
    let apiResp: any = null;
    try {
      apiResp = await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/collect`,
        {
          method: 'POST',
          body: JSON.stringify({ station, waiterName }),
        },
        'WAITER'
      );
    } catch (e: any) {
      console.warn('API POST for collectOrder failed:', e);
      // Re-throw 409 Conflict (e.g., claimed by another waiter) or other explicit errors
      if (e?.status === 409 || e?.statusCode === 409 || e?.message?.includes('already been collected')) {
        throw e;
      }
    }

    const order = this.base.orders.find((o) => o.id === orderId);
    if (order) {
      order.deliveryStatus = 'COLLECTED';
      if (waiterName) (order as any).claimedBy = waiterName;
      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('OrderCollected' as any, {
        orderId: order.id,
        station: station as any,
        waiterName,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        data: order,
      });
      realtimeBus.emit('order_status_updated' as any, order);
    }
    return order;
  }

  async deliverOrder(orderId: string, station?: string, waiterName?: string) {
    const order = this.base.orders.find((o) => o.id === orderId);
    try {
      await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/deliver`,
        {
          method: 'POST',
          body: JSON.stringify({ station, waiterName }),
        },
        'WAITER'
      );
    } catch (e) {
      try {
        await this.base.executeProtectedRequest<any>(
          `/orders/${encodeURIComponent(orderId)}/status`,
          {
            method: 'PUT',
            body: JSON.stringify({ status: 'DELIVERED', deliveryStatus: 'DELIVERED' }),
          },
          'WAITER'
        );
      } catch (err2) {
        console.warn('API deliverOrder failed:', err2);
      }
    }

    if (order) {
      if (!station || station === 'ALL') {
        order.status = 'DELIVERED';
        order.deliveryStatus = 'DELIVERED';
        order.kitchenStatus = 'COMPLETED';
        order.barStatus = 'COMPLETED';
        order.hookahStatus = 'COMPLETED';
        order.deliveredAt = new Date().toISOString();
      } else {
        const st = station.toUpperCase();
        if (st === 'KITCHEN') order.kitchenStatus = 'COMPLETED';
        if (st === 'BAR') order.barStatus = 'COMPLETED';
        if (st === 'HOOKAH') order.hookahStatus = 'COMPLETED';
        const kDone = !order.kitchenStatus || order.kitchenStatus === 'COMPLETED';
        const bDone = !order.barStatus || order.barStatus === 'COMPLETED';
        const hDone = !order.hookahStatus || order.hookahStatus === 'COMPLETED';
        if (kDone && bDone && hDone) {
          order.status = 'DELIVERED';
          order.deliveryStatus = 'DELIVERED';
          order.deliveredAt = new Date().toISOString();
        }
      }
      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('OrderDelivered', {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        data: order,
      });
    }

    return order;
  }

  async updateOrderStatus(orderId: string, statusOrPayload: any) {
    const payload = typeof statusOrPayload === 'string' ? { status: statusOrPayload } : (statusOrPayload || {});
    try {
      await this.base.executeProtectedRequest<any>(
        `/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
    } catch (e) {
      console.warn('API PUT for updateOrderStatus failed:', e);
    }

    const order = this.base.orders.find((o) => o.id === orderId);
    if (order) {
      if (payload.status) order.status = payload.status;
      if (payload.paymentStatus) order.paymentStatus = payload.paymentStatus;
      if (payload.paymentMethod) order.paymentMethod = payload.paymentMethod;
      this.base.saveDatabase();
    }
    return order;
  }

  async dispatchDeliveryOrderToKitchen(orderId: string): Promise<Order | null> {
    const resp = await this.base.executeProtectedRequest<any>(
      `/orders/${encodeURIComponent(orderId)}/dispatch-kitchen`,
      { method: 'POST' }
    );
    return resp && resp.id ? normalizeOrder(resp) : null;
  }

  async rejectDeliveryOrder(orderId: string, reason?: string): Promise<Order | null> {
    const resp = await this.base.executeProtectedRequest<any>(
      `/orders/${encodeURIComponent(orderId)}/reject-delivery`,
      {
        method: 'POST',
        body: JSON.stringify({ reason: reason || 'Declined by Delivery Terminal' }),
      }
    );
    return resp && resp.id ? normalizeOrder(resp) : null;
  }

  async getDeliverySettings(restaurantId: string) {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/restaurants/${encodeURIComponent(restaurantId)}/delivery-settings`);
    if (!res.ok) return null;
    return res.json();
  }

  async updateDeliverySettings(restaurantId: string, settings: any) {
    return this.base.executeProtectedRequest<any>(
      `/restaurants/${encodeURIComponent(restaurantId)}/delivery-settings`,
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      }
    );
  }

  async updateDeliveryLocation(
    orderId: string,
    loc: { latitude: number; longitude: number; accuracy?: number; address?: string; liveLocationEnabled?: boolean }
  ): Promise<Order | null> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/orders/${encodeURIComponent(orderId)}/delivery-location`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loc),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.id ? normalizeOrder(data) : null;
  }

  async markRiderPaymentReceived(
    orderId: string,
    paymentMethod: 'CASH' | 'UPI' = 'UPI'
  ): Promise<Order | null> {
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/orders/${encodeURIComponent(orderId)}/rider-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentMethod }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.id ? normalizeOrder(data) : null;
  }

  async updateKitchenStatus(
    orderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED',
    scope?: any,
    options?: { estimatedPrepTimeMinutes?: number; etaTargetTimestamp?: string }
  ) {
    const order = this.base.orders.find((o) => o.id === orderId);
    const barReady = !order?.barStatus || order.barStatus === 'READY' || order.barStatus === 'COMPLETED';
    const hookahReady = !order?.hookahStatus || order.hookahStatus === 'READY' || order.hookahStatus === 'COMPLETED';
    const isParentReady = (status === 'READY' && barReady && hookahReady);
    const orderStatus = isParentReady ? 'READY' : (status === 'PREPARING' || status === 'ACCEPTED' ? 'PREPARING' : (order?.status || 'PREPARING'));

    const bodyPayload: any = {
      status: isParentReady ? 'READY' : (order?.status || orderStatus),
      kitchenStatus: status,
    };
    if (options?.estimatedPrepTimeMinutes !== undefined) {
      bodyPayload.estimatedPrepTimeMinutes = options.estimatedPrepTimeMinutes;
    }
    if (options?.etaTargetTimestamp !== undefined) {
      bodyPayload.etaTargetTimestamp = options.etaTargetTimestamp;
    }

    await this.base.executeProtectedRequest<any>(
      `/orders/${encodeURIComponent(orderId)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify(bodyPayload),
      },
      scope
    );

    if (order) {
      order.kitchenStatus = status;
      if (options?.estimatedPrepTimeMinutes !== undefined) {
        order.estimatedPrepTimeMinutes = options.estimatedPrepTimeMinutes;
      }
      if (options?.etaTargetTimestamp !== undefined) {
        order.etaTargetTimestamp = options.etaTargetTimestamp;
      }
      if (status === 'COMPLETED') {
        order.kitchenCompletedAt = new Date().toISOString();
      }

      if (isParentReady) {
        order.status = 'READY';
        order.readyAt = new Date().toISOString();
      } else if (status === 'PREPARING' || status === 'ACCEPTED') {
        if (order.status !== 'READY' && order.status !== 'DELIVERED' && order.status !== 'COMPLETED') {
          order.status = 'PREPARING';
        }
      }

      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('KitchenStatusUpdated' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        kitchenStatus: status,
        data: order,
      });

      if (order.status === 'READY') {
        realtimeBus.emit('OrderReady' as any, {
          orderId: order.id,
          restaurantId: order.restaurantId,
          tableNumber: order.tableNumber,
          data: order,
        });
      }
    }
    return order;
  }

  async updateBarStatus(
    orderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED',
    scope?: any,
    options?: { estimatedPrepTimeMinutes?: number; etaTargetTimestamp?: string }
  ) {
    const order = this.base.orders.find((o) => o.id === orderId);
    const kitchenReady = !order?.kitchenStatus || order.kitchenStatus === 'READY' || order.kitchenStatus === 'COMPLETED';
    const hookahReady = !order?.hookahStatus || order.hookahStatus === 'READY' || order.hookahStatus === 'COMPLETED';
    const isParentReady = (status === 'READY' && kitchenReady && hookahReady);
    const orderStatus = isParentReady ? 'READY' : (status === 'PREPARING' || status === 'ACCEPTED' ? 'PREPARING' : (order?.status || 'PREPARING'));

    const bodyPayload: any = {
      station: 'BAR',
      status: isParentReady ? 'READY' : (order?.status || orderStatus),
      barStatus: status,
    };
    if (options?.estimatedPrepTimeMinutes !== undefined) {
      bodyPayload.estimatedPrepTimeMinutes = options.estimatedPrepTimeMinutes;
    }
    if (options?.etaTargetTimestamp !== undefined) {
      bodyPayload.etaTargetTimestamp = options.etaTargetTimestamp;
    }

    await this.base.executeProtectedRequest<any>(
      `/orders/${encodeURIComponent(orderId)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify(bodyPayload),
      },
      scope
    );

    if (order) {
      order.barStatus = status;
      if (options?.estimatedPrepTimeMinutes !== undefined) {
        order.estimatedPrepTimeMinutes = options.estimatedPrepTimeMinutes;
      }
      if (options?.etaTargetTimestamp !== undefined) {
        order.etaTargetTimestamp = options.etaTargetTimestamp;
      }
      if (status === 'COMPLETED') {
        order.barCompletedAt = new Date().toISOString();
      }

      if (isParentReady) {
        order.status = 'READY';
        order.readyAt = new Date().toISOString();
      } else if (status === 'PREPARING' || status === 'ACCEPTED') {
        if (order.status !== 'READY' && order.status !== 'DELIVERED' && order.status !== 'COMPLETED') {
          order.status = 'PREPARING';
        }
      }

      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('BarStatusUpdated' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        barStatus: status,
        data: order,
      });

      if (order.status === 'READY') {
        realtimeBus.emit('OrderReady' as any, {
          orderId: order.id,
          restaurantId: order.restaurantId,
          tableNumber: order.tableNumber,
          data: order,
        });
      }
    }
    return order;
  }

  async updateHookahStatus(
    orderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED',
    scope?: any,
    options?: { estimatedPrepTimeMinutes?: number; etaTargetTimestamp?: string }
  ) {
    const order = this.base.orders.find((o) => o.id === orderId);
    const kitchenReady = !order?.kitchenStatus || order.kitchenStatus === 'READY' || order.kitchenStatus === 'COMPLETED';
    const barReady = !order?.barStatus || order.barStatus === 'READY' || order.barStatus === 'COMPLETED';
    const isParentReady = (status === 'READY' && kitchenReady && barReady);
    const orderStatus = isParentReady ? 'READY' : (status === 'PREPARING' || status === 'ACCEPTED' ? 'PREPARING' : (order?.status || 'PREPARING'));

    const bodyPayload: any = {
      station: 'HOOKAH',
      status: isParentReady ? 'READY' : (order?.status || orderStatus),
      hookahStatus: status,
    };
    if (options?.estimatedPrepTimeMinutes !== undefined) {
      bodyPayload.estimatedPrepTimeMinutes = options.estimatedPrepTimeMinutes;
    }
    if (options?.etaTargetTimestamp !== undefined) {
      bodyPayload.etaTargetTimestamp = options.etaTargetTimestamp;
    }

    await this.base.executeProtectedRequest<any>(
      `/orders/${encodeURIComponent(orderId)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify(bodyPayload),
      },
      scope
    );

    if (order) {
      order.hookahStatus = status;
      if (options?.estimatedPrepTimeMinutes !== undefined) {
        order.estimatedPrepTimeMinutes = options.estimatedPrepTimeMinutes;
      }
      if (options?.etaTargetTimestamp !== undefined) {
        order.etaTargetTimestamp = options.etaTargetTimestamp;
      }
      if (status === 'COMPLETED') {
        order.hookahCompletedAt = new Date().toISOString();
      }

      if (isParentReady) {
        order.status = 'READY';
        order.readyAt = new Date().toISOString();
      } else if (status === 'PREPARING' || status === 'ACCEPTED') {
        if (order.status !== 'READY' && order.status !== 'DELIVERED' && order.status !== 'COMPLETED') {
          order.status = 'PREPARING';
        }
      }

      order.updatedAt = new Date().toISOString();
      this.base.saveDatabase();

      realtimeBus.emit('HookahStatusUpdated' as any, {
        orderId: order.id,
        restaurantId: order.restaurantId,
        tableNumber: order.tableNumber,
        hookahStatus: status,
        data: order,
      });

      if (order.status === 'READY') {
        realtimeBus.emit('OrderReady' as any, {
          orderId: order.id,
          restaurantId: order.restaurantId,
          tableNumber: order.tableNumber,
          data: order,
        });
      }
    }
    return order;
  }

  async getKitchenAnalytics(restaurantId?: string) {
    await delay(50);
    const targetId = this.base.resolveTenantRestaurantId(restaurantId);
    const kitchenOrders = this.base.orders.filter(
      (o) => o.restaurantId === targetId && o.items.some((i) => i.targetDestination === 'KITCHEN' || getFulfillmentStation(i) === 'KITCHEN')
    );
    const completed = kitchenOrders.filter(
      (o) => o.kitchenStatus === 'COMPLETED' || o.status === 'DELIVERED' || o.status === 'COMPLETED' || o.status === 'READY'
    );

    let totalPrepMins = 0;
    completed.forEach((o) => {
      const created = new Date(o.createdAt).getTime();
      const updated = new Date(o.updatedAt || o.createdAt).getTime();
      const diffMins = Math.max(1, Math.round((updated - created) / (1000 * 60)));
      totalPrepMins += diffMins;
    });
    const avgPrepTimeMinutes = completed.length > 0 ? Number((totalPrepMins / completed.length).toFixed(1)) : 0;

    const onTimeCount = completed.filter((o) => {
      const targetEta = o.estimatedPrepTimeMinutes || 15;
      const created = new Date(o.createdAt).getTime();
      const updated = new Date(o.updatedAt || o.createdAt).getTime();
      const diffMins = (updated - created) / (1000 * 60);
      return diffMins <= targetEta + 2;
    }).length;

    const onTimeDeliveryRate = completed.length > 0 ? Number(((onTimeCount / completed.length) * 100).toFixed(1)) : 100;
    const activeKitchenStations = Array.from(new Set(kitchenOrders.flatMap((o) => o.items.map((i) => i.category || 'Kitchen')))).length || 1;
    const activeQueue = kitchenOrders.filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED').length;
    const kitchenLoadPercent = Math.min(100, Math.round((activeQueue / 10) * 100));

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = new Date();
    const dailyPerformance = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const dayName = days[d.getDay()];
      const dayOrders = completed.filter((o) => {
        const oDate = new Date(o.createdAt);
        return oDate.toDateString() === d.toDateString();
      });
      let dayPrepMins = 0;
      dayOrders.forEach((o) => {
        const created = new Date(o.createdAt).getTime();
        const updated = new Date(o.updatedAt || o.createdAt).getTime();
        dayPrepMins += Math.max(1, Math.round((updated - created) / (1000 * 60)));
      });
      const avgTime = dayOrders.length > 0 ? Number((dayPrepMins / dayOrders.length).toFixed(1)) : 0;
      return { day: dayName, avgTime, count: dayOrders.length };
    });

    return {
      avgPrepTimeMinutes,
      totalOrdersPrepared: completed.length,
      onTimeDeliveryRate,
      activeKitchenStations,
      kitchenLoadPercent,
      etaAccuracyPercent: onTimeDeliveryRate,
      dailyPerformance,
    };
  }

  async getSmartETARecommendation(_itemNames?: any) {
    await delay(100);
    return {
      recommendedMinutes: 15,
      confidenceScore: 0.95,
      kitchenLoadFactor: 'MODERATE',
      reasons: ['Base recipe prep time: 12m', 'Current line volume: +3m'],
    };
  }

  async createCustomerOrder(orderData: any) {
    return this.createOrder(orderData);
  }

  async getBarAnalytics(restaurantId?: string) {
    await delay(100);
    const targetId = this.base.resolveTenantRestaurantId(restaurantId);
    const barItems = this.base.menuItems.filter((m) => m.restaurantId === targetId && (m.targetDestination === 'BAR' || m.isAlcoholic));
    const barOrders = this.base.orders.filter(
      (o) => o.restaurantId === targetId && (o.targetDestination === 'BAR' || o.targetDestination === 'MIXED' || o.items.some((i) => i.targetDestination === 'BAR' || i.isAlcoholic))
    );

    const barRevenue = barOrders.reduce((sum, o) => {
      const drinkSum = o.items.filter((i) => i.targetDestination === 'BAR' || i.isAlcoholic).reduce((s, i) => s + i.price * i.quantity, 0);
      return sum + (drinkSum || o.totalAmount);
    }, 0);

    return {
      todayBarRevenue: barRevenue || 1240.5,
      totalBarOrders: barOrders.length || 18,
      topSellingDrinks: barItems.length > 0
        ? barItems.slice(0, 4).map((i) => ({ name: i.name, salesCount: 24, revenue: i.price * 24 }))
        : [
            { name: 'Smoked Old Fashioned', salesCount: 32, revenue: 576 },
            { name: 'Craft IPA Pint', salesCount: 28, revenue: 252 },
            { name: 'Vintage Cabernet Sauvignon', salesCount: 19, revenue: 342 },
          ],
      mostPopularCategory: 'Cocktails & Craft Spirits',
      avgPrepTimeMinutes: 4.5,
      alcoholSalesRatioPercent: 42,
      peakBarHours: '8:00 PM - 11:00 PM',
    };
  }

  async lookupOrderPickupCode(restaurantId: string, code: string): Promise<Order> {
    const targetId = this.base.resolveTenantRestaurantId(restaurantId);
    const cleanCode = (code || '').trim().replace(/^#/, '');
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/orders/lookup-code/${encodeURIComponent(cleanCode)}?restaurantId=${encodeURIComponent(targetId)}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Order with code '${code}' not found.`);
    }
    const data = await res.json();
    return normalizeOrder(data);
  }

  async redeemOrderPickupCode(restaurantId: string, code: string, redeemedBy?: string, force?: boolean): Promise<Order> {
    const targetId = this.base.resolveTenantRestaurantId(restaurantId);
    const cleanCode = (code || '').trim().replace(/^#/, '');
    const apiBase = getApiBaseUrl();
    const res = await fetch(`${apiBase}/orders/redeem-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: cleanCode,
        restaurantId: targetId,
        redeemedBy: redeemedBy || 'Counter Staff',
        force: Boolean(force),
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Failed to redeem coupon code '${code}'.`);
    }
    const data = await res.json();
    const normalized = normalizeOrder(data);
    this.base.orders = this.base.orders.map((o) => (o.id === normalized.id ? normalized : o));
    this.base.saveDatabase();
    realtimeBus.emit('OrderUpdated' as any, {
      orderId: normalized.id,
      restaurantId: normalized.restaurantId,
      status: 'COMPLETED',
      data: normalized,
    });
    return normalized;
  }
}


