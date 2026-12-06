import { api } from '../../packages/api/client';
import type {
  Restaurant,
  MenuCategory,
  MenuItem,
  Table,
  Order,
  Employee,
  InventoryItem,
  BusinessDay,
  CustomerRequest,
  User,
} from '../../packages/types';

export type DemoPresetType = 'RESTAURANT' | 'FOOD_CART' | 'BAR';

let originalFetch: typeof window.fetch | null = null;

function buildSeedData(preset: DemoPresetType) {
  const restId = `demo-${preset.toLowerCase()}-01`;
  const now = new Date().toISOString();

  const venueName =
    preset === 'FOOD_CART'
      ? 'Mumbai Street Rolls (Demo)'
      : preset === 'BAR'
        ? 'THE START Lounge (Demo)'
        : 'THE START Bistro (Demo)';

  const enabledModules =
    preset === 'FOOD_CART'
      ? ['kitchen', 'billing', 'tables', 'inventory']
      : ['kitchen', 'bar', 'waiter', 'billing', 'tables', 'hookah', 'inventory'];

  const restaurant: Restaurant = {
    id: restId,
    orgId: 'demo-org-01',
    name: venueName,
    slug: 'demo',
    publicSlug: 'demo',
    cuisine: preset === 'FOOD_CART' ? 'Street Food & Rolls' : 'Multi-Cuisine & Lounge',
    businessType: preset === 'FOOD_CART' ? 'FOOD_CART' : preset === 'BAR' ? 'BAR' : 'RESTAURANT',
    hasBar: preset !== 'FOOD_CART',
    hasTables: true,
    hasKitchen: true,
    hasWaiter: preset !== 'FOOD_CART',
    hasInventory: true,
    hasBilling: true,
    enabledModules,
    address: 'Demo Avenue, Bandra West',
    city: 'Mumbai',
    country: 'India',
    phone: '+91 98765 00000',
    email: 'demo@dinely.food',
    taxPercentage: 5,
    invoicePrefix: 'INV-',
    invoiceStartingNumber: 1001,
    currency: 'INR (₹)',
    timezone: 'Asia/Kolkata',
    isApproved: true,
    status: 'OPEN',
    lifecycleStatus: 'LIVE',
    rating: 4.9,
    activeOrdersCount: 2,
    tablesCount: preset === 'FOOD_CART' ? 4 : 6,
    totalTablesCount: preset === 'FOOD_CART' ? 4 : 6,
    theme: {
      restaurantId: restId,
      restaurantName: venueName,
      logo: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80',
      primaryColor: '#f59e0b',
      secondaryColor: '#1e293b',
      accentColor: '#f59e0b',
      backgroundColor: '#0b0d11',
      textColor: '#f8fafc',
      fontFamily: 'sans',
      borderRadius: 'lg',
    } as any,
  };

  const categories: MenuCategory[] = [
    { id: 'cat-1', restaurantId: restId, name: 'Starters & Appetizers', sortOrder: 1, isActive: true } as any,
    { id: 'cat-2', restaurantId: restId, name: 'Main Course', sortOrder: 2, isActive: true } as any,
    { id: 'cat-3', restaurantId: restId, name: 'Beverages & Drinks', sortOrder: 3, isActive: true } as any,
  ];

  const menuItems: MenuItem[] = [
    {
      id: 'item-1',
      restaurantId: restId,
      categoryId: 'cat-1',
      name: 'Crispy Truffle Fries',
      description: 'Hand-cut fries tossed in white truffle oil & aged parmesan.',
      price: 280,
      image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&auto=format&fit=crop&q=80',
      isVeg: true,
      isAvailable: true,
      station: 'KITCHEN',
      prepTimeMinutes: 10,
    } as any,
    {
      id: 'item-2',
      restaurantId: restId,
      categoryId: 'cat-2',
      name: 'Truffle Mushroom Risotto',
      description: 'Creamy arborio rice with wild mushrooms & thyme.',
      price: 450,
      image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=300&auto=format&fit=crop&q=80',
      isVeg: true,
      isAvailable: true,
      station: 'KITCHEN',
      prepTimeMinutes: 15,
    } as any,
    {
      id: 'item-3',
      restaurantId: restId,
      categoryId: 'cat-2',
      name: 'Classic Smash Burger',
      description: 'Double seared patty, aged cheddar & brioche bun.',
      price: 380,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&auto=format&fit=crop&q=80',
      isVeg: false,
      isAvailable: true,
      station: 'KITCHEN',
      prepTimeMinutes: 14,
    } as any,
    {
      id: 'item-4',
      restaurantId: restId,
      categoryId: 'cat-3',
      name: 'Smoked Old Fashioned',
      description: 'Small-batch bourbon, demerara & charred orange.',
      price: 540,
      image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&auto=format&fit=crop&q=80',
      isVeg: true,
      isAvailable: true,
      station: 'BAR',
      prepTimeMinutes: 5,
    } as any,
  ];

  const tableLabels =
    preset === 'FOOD_CART'
      ? ['Counter 01', 'Pickup 02', 'Pickup 03', 'Kiosk 04']
      : ['01', '02', '03', '04', '05', '06'];

  const tables: Table[] = tableLabels.map((num, idx) => ({
    id: `tbl-${idx + 1}`,
    restaurantId: restId,
    tableNumber: num,
    name: preset === 'FOOD_CART' ? num : `Table ${num}`,
    capacity: 4,
    status: idx === 0 || idx === 2 ? 'OCCUPIED' : 'AVAILABLE',
    qrToken: `demo-qr-${num}`,
    qrCodeUrl: `${window.location.origin}/demo?type=${preset}&view=customer&table=${encodeURIComponent(num)}`,
  })) as any;

  const orders: Order[] = [
    {
      id: 'ord-demo-101',
      orderNumber: 'ORD-1041',
      restaurantId: restId,
      tableId: 'tbl-3',
      tableNumber: tableLabels[2] || '03',
      status: 'PREPARING',
      orderType: 'DINE_IN',
      items: [
        { id: 'oi-1', menuItemId: 'item-1', name: 'Crispy Truffle Fries', quantity: 1, price: 280, station: 'KITCHEN', status: 'PREPARING' } as any,
      ],
      subtotal: 280,
      tax: 14,
      total: 294,
      paymentStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    } as any,
    {
      id: 'ord-demo-102',
      orderNumber: 'ORD-1040',
      restaurantId: restId,
      tableId: 'tbl-2',
      tableNumber: tableLabels[1] || '02',
      status: 'READY',
      orderType: 'DINE_IN',
      items: [
        { id: 'oi-2', menuItemId: 'item-3', name: 'Classic Smash Burger', quantity: 2, price: 380, station: 'KITCHEN', status: 'READY' } as any,
      ],
      subtotal: 760,
      tax: 38,
      total: 798,
      paymentStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    } as any,
  ];

  const employees: Employee[] = [
    { id: 'emp-1', restaurantId: restId, name: 'Ayan Amity', username: 'owner_demo', role: 'OWNER', isActive: true, email: 'demo@dinely.food' } as any,
    { id: 'emp-2', restaurantId: restId, name: 'Chef Kabir', username: 'kitchen_demo', role: 'KITCHEN', isActive: true } as any,
    { id: 'emp-3', restaurantId: restId, name: 'Riya Sharma', username: 'waiter_demo', role: 'WAITER', isActive: true } as any,
    { id: 'emp-4', restaurantId: restId, name: 'Vikram Rao', username: 'bar_demo', role: 'BAR', isActive: true } as any,
  ];

  const inventory: InventoryItem[] = [
    { id: 'inv-1', restaurantId: restId, name: 'Truffle Oil', category: 'Pantry', currentStock: 12, unit: 'bottles', minStockLevel: 4 } as any,
    { id: 'inv-2', restaurantId: restId, name: 'Craft Pilsner Keg', category: 'Bar', currentStock: 4, unit: 'kegs', minStockLevel: 2 } as any,
    { id: 'inv-3', restaurantId: restId, name: 'Brioche Buns', category: 'Bakery', currentStock: 45, unit: 'pcs', minStockLevel: 15 } as any,
  ];

  const businessDay: BusinessDay = {
    id: 'day-demo-1',
    restaurantId: restId,
    status: 'OPEN',
    openedAt: now,
    openedBy: 'Ayan Amity',
  } as any;

  const customerRequests: CustomerRequest[] = [
    {
      id: 'creq-1',
      restaurantId: restId,
      tableId: 'tbl-1',
      tableNumber: tableLabels[0] || '01',
      type: 'WATER',
      status: 'PENDING',
      createdAt: now,
    } as any,
  ];

  const ownerUser: User = {
    id: 'demo-owner-1',
    name: 'Ayan Amity (Demo)',
    email: 'demo@dinely.food',
    role: 'OWNER',
    restaurantId: restId,
    scope: 'OWNER',
  } as any;

  return {
    restaurant,
    categories,
    menuItems,
    tables,
    orders,
    employees,
    inventory,
    businessDay,
    customerRequests,
    ownerUser,
  };
}

function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function installDemoEnvironment(preset: DemoPresetType): Restaurant {
  const seed = buildSeedData(preset);

  api.restaurants = [seed.restaurant];
  api.categories = [...seed.categories];
  api.menuItems = [...seed.menuItems];
  api.tables = [...seed.tables];
  api.orders = [...seed.orders];
  api.employees = [...seed.employees];
  api.inventory = [...seed.inventory];
  api.businessDays = [seed.businessDay];
  api.customerRequests = [...seed.customerRequests];
  api.bills = [];
  api.notifications = [];
  api.currentUsersByScope.OWNER = seed.ownerUser;
  api.currentUsersByScope.STAFF = seed.ownerUser;
  api.currentUsersByScope.KITCHEN = seed.ownerUser;
  api.currentUsersByScope.WAITER = seed.ownerUser;
  api.currentUsersByScope.BAR = seed.ownerUser;

  if (typeof window !== 'undefined') {
    if (sessionStorage.getItem('dinely_demo_prev_owner_token') === null) {
      sessionStorage.setItem('dinely_demo_prev_owner_token', sessionStorage.getItem('dinely_owner_token') || '');
    }
    if (sessionStorage.getItem('dinely_demo_prev_staff_token') === null) {
      sessionStorage.setItem('dinely_demo_prev_staff_token', sessionStorage.getItem('dinely_staff_token') || '');
    }
    sessionStorage.setItem('dinely_owner_token', 'demo-owner-token');
    sessionStorage.setItem('dinely_staff_token', 'demo-staff-token');
  }

  if (!originalFetch) {
    originalFetch = window.fetch.bind(window);
  }

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    if (!urlStr.includes('/api/v1')) {
      return originalFetch!(input, init);
    }

    const method = (init?.method || 'GET').toUpperCase();
    let body: any = {};
    if (init?.body && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch {}
    }

    const u = new URL(urlStr, window.location.origin);
    const p = u.pathname;

    if (p.includes('/auth/me')) return jsonResp(seed.ownerUser);
    if (p.includes('/restaurants/public/resolve')) return jsonResp(seed.restaurant);
    if (p.match(/\/restaurants\/[^/]+\/overview/) || p.includes('/analytics')) {
      return jsonResp({
        grossSales: api.orders.filter((o) => o.paymentStatus === 'PAID').reduce((s, o) => s + (o.total || 0), 0),
        netSales: api.orders.filter((o) => o.paymentStatus === 'PAID').reduce((s, o) => s + (o.subtotal || 0), 0),
        activeOrdersCount: api.orders.filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED').length,
        settledReceiptsCount: api.orders.filter((o) => o.paymentStatus === 'PAID').length,
        occupiedTablesCount: api.tables.filter((t) => t.status === 'OCCUPIED').length,
        totalTablesCount: api.tables.length,
      });
    }
    if (p.match(/\/restaurants\/[^/]+$/) || p.endsWith('/restaurants')) {
      return jsonResp(p.endsWith('/restaurants') ? api.restaurants : seed.restaurant);
    }

    // Menu Categories & Items
    if (p.includes('/categories')) {
      if (method === 'POST') {
        const created = { id: `cat-${Date.now()}`, restaurantId: seed.restaurant.id, isActive: true, sortOrder: api.categories.length + 1, ...body };
        api.categories.push(created);
        return jsonResp(created, 201);
      }
      return jsonResp(api.categories);
    }
    if (p.includes('/menu')) {
      if (method === 'POST') {
        const created = { id: `item-${Date.now()}`, restaurantId: seed.restaurant.id, isAvailable: true, isVeg: true, station: 'KITCHEN', ...body };
        api.menuItems.unshift(created);
        return jsonResp(created, 201);
      }
      if (method === 'PATCH' || method === 'PUT') {
        const id = p.split('/').pop();
        api.menuItems = api.menuItems.map((m) => (m.id === id ? { ...m, ...body } : m));
        return jsonResp(api.menuItems.find((m) => m.id === id) || {});
      }
      if (method === 'DELETE') {
        const id = p.split('/').pop();
        api.menuItems = api.menuItems.filter((m) => m.id !== id);
        return jsonResp({ ok: true });
      }
      return jsonResp({ categories: api.categories, items: api.menuItems });
    }

    // Tables
    if (p.includes('/tables')) {
      if (method === 'POST') {
        const num = body.tableNumber || body.name || String(api.tables.length + 1).padStart(2, '0');
        const created: any = {
          id: `tbl-${Date.now()}`,
          restaurantId: seed.restaurant.id,
          tableNumber: num,
          name: `Table ${num}`,
          capacity: body.capacity || 4,
          status: 'AVAILABLE',
          qrToken: `demo-qr-${num}`,
        };
        api.tables.push(created);
        return jsonResp(created, 201);
      }
      if (method === 'DELETE') {
        const id = p.split('/').pop();
        api.tables = api.tables.filter((t) => t.id !== id);
        return jsonResp({ ok: true });
      }
      return jsonResp(api.tables);
    }

    // Orders
    if (p.includes('/orders')) {
      if (method === 'POST') {
        const created: any = {
          id: `ord-${Date.now()}`,
          orderNumber: `ORD-${1042 + api.orders.length}`,
          restaurantId: seed.restaurant.id,
          status: 'NEW',
          paymentStatus: 'PENDING',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ...body,
        };
        api.orders.unshift(created);
        return jsonResp(created, 201);
      }
      if (method === 'PATCH' || method === 'PUT') {
        const parts = p.split('/');
        const id = parts[parts.length - 1] === 'status' ? parts[parts.length - 2] : parts[parts.length - 1];
        api.orders = api.orders.map((o) => (o.id === id ? { ...o, ...body, updatedAt: new Date().toISOString() } : o));
        return jsonResp(api.orders.find((o) => o.id === id) || {});
      }
      return jsonResp(api.orders);
    }

    // Employees / Staff
    if (p.includes('/employees') || p.includes('/staff')) {
      if (method === 'POST') {
        const created: any = { id: `emp-${Date.now()}`, restaurantId: seed.restaurant.id, isActive: true, ...body };
        api.employees.push(created);
        return jsonResp(created, 201);
      }
      if (method === 'DELETE') {
        const id = p.split('/').pop();
        api.employees = api.employees.filter((e) => e.id !== id);
        return jsonResp({ ok: true });
      }
      return jsonResp(api.employees);
    }

    // Inventory
    if (p.includes('/inventory')) {
      return jsonResp(api.inventory);
    }

    // Business Day
    if (p.includes('/business-days') || p.includes('/day')) {
      if (p.includes('/current') || method === 'GET') {
        return jsonResp(api.businessDays[0]);
      }
      return jsonResp(api.businessDays[0]);
    }

    // Customer Requests / Notifications / Billing
    if (p.includes('/customer-requests') || p.includes('/requests')) {
      if (method === 'POST') {
        const created: any = { id: `creq-${Date.now()}`, restaurantId: seed.restaurant.id, status: 'PENDING', createdAt: new Date().toISOString(), ...body };
        api.customerRequests.unshift(created);
        return jsonResp(created, 201);
      }
      return jsonResp(api.customerRequests);
    }
    if (p.includes('/notifications')) return jsonResp(api.notifications);
    if (p.includes('/bills') || p.includes('/billing')) return jsonResp(api.bills);
    if (p.includes('/bar')) return jsonResp({ categories: [], items: api.menuItems.filter((m) => (m as any).station === 'BAR') });

    return jsonResp({});
  };

  return seed.restaurant;
}

export function restoreDemoEnvironment() {
  if (originalFetch) {
    window.fetch = originalFetch;
    originalFetch = null;
  }
  if (typeof window !== 'undefined') {
    const prevOwner = sessionStorage.getItem('dinely_demo_prev_owner_token');
    if (prevOwner !== null) {
      if (prevOwner) sessionStorage.setItem('dinely_owner_token', prevOwner);
      else sessionStorage.removeItem('dinely_owner_token');
      sessionStorage.removeItem('dinely_demo_prev_owner_token');
    }
    const prevStaff = sessionStorage.getItem('dinely_demo_prev_staff_token');
    if (prevStaff !== null) {
      if (prevStaff) sessionStorage.setItem('dinely_staff_token', prevStaff);
      else sessionStorage.removeItem('dinely_staff_token');
      sessionStorage.removeItem('dinely_demo_prev_staff_token');
    }
  }
}
