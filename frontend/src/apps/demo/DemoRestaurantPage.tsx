import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  LayoutDashboard,
  ShoppingBag,
  ChefHat,
  Grid,
  UtensilsCrossed,
  Users,
  Package,
  Palette,
  Settings as SettingsIcon,
  Clock,
  CheckCircle2,
  Plus,
  Minus,
  Trash2,
  Flame,
  Receipt,
  Wine,
  Truck,
  Calendar,
  PhoneCall,
  RotateCcw,
  ArrowRight,
  Search,
  Smartphone,
  Store,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { DinelyLogo } from '../../packages/ui';

type VenuePresetKey = 'RESTAURANT' | 'FOOD_CART' | 'BAR';
type SidebarTab =
  | 'overview'
  | 'waiter'
  | 'delivery'
  | 'pos'
  | 'floorplan'
  | 'kitchen'
  | 'bar'
  | 'hookah'
  | 'inventory'
  | 'billing'
  | 'menu'
  | 'staff'
  | 'day'
  | 'branding'
  | 'setup'
  | 'customer';

type StationType = 'FOOD' | 'BAR' | 'HOOKAH';

interface DemoMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  veg: boolean;
  station: StationType;
  available: boolean;
  image: string;
}

interface DemoOrder {
  id: string;
  table: string;
  items: { itemId: string; name: string; qty: number; price: number; station: StationType }[];
  status: 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'PAID';
  createdAt: string;
  total: number;
}

interface ServiceRequest {
  id: string;
  table: string;
  type: 'CALL_STAFF' | 'WATER' | 'BILL_REQUEST';
  time: string;
  resolved: boolean;
}

const IDLE_RESET_SECONDS = 300; // 5-minute inactivity auto-reset

const PRESETS: Record<
  VenuePresetKey,
  {
    title: string;
    subtitle: string;
    badge: string;
    venueName: string;
    tables: string[];
    menu: DemoMenuItem[];
    orders: DemoOrder[];
    staff: { id: string; name: string; role: string; terminal: string }[];
  }
> = {
  RESTAURANT: {
    title: 'Restaurant OS',
    subtitle: 'Full dining tables, QR menu, Kitchen KDS, Waiter Terminal, Inventory & Billing.',
    badge: 'FULL DINING OS',
    venueName: 'Dinely Demo Bistro',
    tables: ['Table 01', 'Table 02', 'Table 03', 'Table 04', 'Table 05', 'Table 06'],
    menu: [
      {
        id: 'm1',
        name: 'Crispy Truffle Fries',
        description: 'Hand-cut fries tossed in white truffle oil & aged parmesan.',
        price: 280,
        veg: true,
        station: 'FOOD',
        available: true,
        image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'm2',
        name: 'Truffle Mushroom Risotto',
        description: 'Creamy arborio rice with wild mushrooms, mascarpone & thyme.',
        price: 450,
        veg: true,
        station: 'FOOD',
        available: true,
        image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'm3',
        name: 'Classic Smash Burger',
        description: 'Double seared patty, aged cheddar & brioche bun.',
        price: 380,
        veg: false,
        station: 'FOOD',
        available: true,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'm4',
        name: 'Smoked Old Fashioned',
        description: 'Small-batch bourbon, demerara & charred orange.',
        price: 540,
        veg: true,
        station: 'BAR',
        available: true,
        image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&auto=format&fit=crop&q=80',
      },
    ],
    orders: [
      {
        id: 'ORD-1041',
        table: 'Table 03',
        items: [{ itemId: 'm1', name: 'Crispy Truffle Fries', qty: 1, price: 280, station: 'FOOD' }],
        status: 'PREPARING',
        createdAt: '2m ago',
        total: 280,
      },
      {
        id: 'ORD-1039',
        table: 'Table 05',
        items: [{ itemId: 'm2', name: 'Truffle Mushroom Risotto', qty: 2, price: 450, station: 'FOOD' }],
        status: 'PAID',
        createdAt: '15m ago',
        total: 900,
      },
    ],
    staff: [
      { id: 's1', name: 'Aarav Mehta', role: 'OWNER', terminal: 'Owner OS' },
      { id: 's2', name: 'Chef Kabir', role: 'KITCHEN', terminal: 'Kitchen KDS' },
      { id: 's3', name: 'Riya Sharma', role: 'WAITER', terminal: 'Waiter Terminal' },
    ],
  },
  FOOD_CART: {
    title: 'Food Cart OS',
    subtitle: 'Fast counter & pickup QR ordering, token queue, live prep & instant settlement.',
    badge: 'CART & QSR OS',
    venueName: 'Mumbai Street Rolls (Demo)',
    tables: ['Counter QR', 'Pickup 01', 'Pickup 02', 'Kiosk 01'],
    menu: [
      {
        id: 'fc1',
        name: 'Double Egg Kathi Roll',
        description: 'Flaky paratha wrapped with spiced paneer & mint chutney.',
        price: 160,
        veg: false,
        station: 'FOOD',
        available: true,
        image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'fc2',
        name: 'Paneer Tikka Frankie',
        description: 'Char-grilled cottage cheese cubes with pickled onions.',
        price: 180,
        veg: true,
        station: 'FOOD',
        available: true,
        image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'fc3',
        name: 'Masala Nimbu Soda',
        description: 'Chilled sparkling lime with roasted cumin & black salt.',
        price: 80,
        veg: true,
        station: 'BAR',
        available: true,
        image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=300&auto=format&fit=crop&q=80',
      },
    ],
    orders: [
      {
        id: 'TOK-204',
        table: 'Counter QR',
        items: [{ itemId: 'fc2', name: 'Paneer Tikka Frankie', qty: 2, price: 180, station: 'FOOD' }],
        status: 'READY',
        createdAt: '1m ago',
        total: 360,
      },
    ],
    staff: [
      { id: 'fs1', name: 'Rohan Verma', role: 'OWNER', terminal: 'Cart OS' },
      { id: 'fs2', name: 'Suresh', role: 'KITCHEN', terminal: 'Prep Counter' },
    ],
  },
  BAR: {
    title: 'Bar & Lounge OS',
    subtitle: 'Bar 21+ & Hookah 18+ multi-station routing, lounge tables, tabs & bottle stock.',
    badge: 'BAR & HOOKAH OS',
    venueName: 'THE START Lounge (Demo)',
    tables: ['VIP 01', 'VIP 02', 'Bar Stool 01', 'Lounge 04', 'Deck 01'],
    menu: [
      {
        id: 'b1',
        name: 'Smoked Old Fashioned',
        description: 'Small-batch bourbon, demerara, aromatic bitters & charred orange.',
        price: 540,
        veg: true,
        station: 'BAR',
        available: true,
        image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'b2',
        name: 'Craft Lager Pint',
        description: 'Crisp cold-filtered craft pilsner served at 2°C.',
        price: 340,
        veg: true,
        station: 'BAR',
        available: true,
        image: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'b3',
        name: 'Watermelon Chill & Mint',
        description: 'Signature ice-chamber shisha blend with fresh mint finish.',
        price: 799,
        veg: true,
        station: 'HOOKAH',
        available: true,
        image: 'https://images.unsplash.com/photo-1527661591475-527312dd65f5?w=300&auto=format&fit=crop&q=80',
      },
      {
        id: 'b4',
        name: 'Crispy Truffle Fries',
        description: 'Bar bites with white truffle oil & aged parmesan.',
        price: 280,
        veg: true,
        station: 'FOOD',
        available: true,
        image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&auto=format&fit=crop&q=80',
      },
    ],
    orders: [
      {
        id: 'TAB-881',
        table: 'VIP 01',
        items: [
          { itemId: 'b1', name: 'Smoked Old Fashioned', qty: 2, price: 540, station: 'BAR' },
          { itemId: 'b3', name: 'Watermelon Chill & Mint', qty: 1, price: 799, station: 'HOOKAH' },
        ],
        status: 'PREPARING',
        createdAt: '3m ago',
        total: 1879,
      },
    ],
    staff: [
      { id: 'bs1', name: 'Ayan Amity', role: 'OWNER', terminal: 'Owner OS' },
      { id: 'bs2', name: 'Vikram Rao', role: 'BAR', terminal: 'Bar Terminal' },
      { id: 'bs3', name: 'Riya Sharma', role: 'WAITER', terminal: 'Waiter Terminal' },
    ],
  },
};

const INITIAL_INVENTORY = [
  { id: 'inv1', name: 'Truffle Oil (500ml)', stock: 12, unit: 'bottles', min: 4 },
  { id: 'inv2', name: 'Craft Pilsner Keg', stock: 4, unit: 'kegs', min: 2 },
  { id: 'inv3', name: 'Mint Shisha Blend', stock: 22, unit: 'packs', min: 6 },
];

interface DemoRestaurantPageProps {
  onBackHome: () => void;
  onStartTrial: () => void;
}

export const DemoRestaurantPage: React.FC<DemoRestaurantPageProps> = ({
  onBackHome,
  onStartTrial,
}) => {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialPresetParam = (urlParams.get('type') as VenuePresetKey | null) || null;
  const initialViewParam = urlParams.get('view');
  const initialTableParam = urlParams.get('table');

  const [selectedPreset, setSelectedPreset] = useState<VenuePresetKey | null>(initialPresetParam);
  const [activeTab, setActiveTab] = useState<SidebarTab>(
    initialViewParam === 'customer' ? 'customer' : 'overview'
  );
  const [venueName, setVenueName] = useState(PRESETS.RESTAURANT.venueName);
  const [dayOpen, setDayOpen] = useState(true);
  const [tables, setTables] = useState<string[]>(PRESETS.RESTAURANT.tables);
  const [staff, setStaff] = useState(PRESETS.RESTAURANT.staff);
  const [inventory, setInventory] = useState(INITIAL_INVENTORY);
  const [menu, setMenu] = useState<DemoMenuItem[]>(PRESETS.RESTAURANT.menu);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<DemoOrder[]>(PRESETS.RESTAURANT.orders);
  const [requests, setRequests] = useState<ServiceRequest[]>([
    { id: 'req-1', table: 'Table 01', type: 'WATER', time: '1m ago', resolved: false },
  ]);

  const [selectedTable, setSelectedTable] = useState(initialTableParam || PRESETS.RESTAURANT.tables[0]);
  const [stationFilter, setStationFilter] = useState<StationType>('FOOD');
  const [dietFilter, setDietFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(IDLE_RESET_SECONDS);

  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('320');
  const [newDishStation, setNewDishStation] = useState<StationType>('FOOD');
  const [newDishVeg, setNewDishVeg] = useState(true);
  const [newTableName, setNewTableName] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('WAITER');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  const loadPreset = useCallback((key: VenuePresetKey) => {
    const p = PRESETS[key];
    setSelectedPreset(key);
    setVenueName(p.venueName);
    setDayOpen(true);
    setTables(p.tables);
    setSelectedTable(p.tables[0]);
    setStaff(p.staff);
    setMenu(p.menu);
    setOrders(p.orders);
    setCart({});
    setRequests([{ id: 'req-1', table: p.tables[0], type: 'WATER', time: '1m ago', resolved: false }]);
    setStationFilter(key === 'BAR' ? 'BAR' : 'FOOD');
    setActiveTab(initialViewParam === 'customer' ? 'customer' : 'overview');
    setIdleSecondsLeft(IDLE_RESET_SECONDS);
  }, [initialViewParam]);

  // Initialize from ?type= if opened via QR code link
  useEffect(() => {
    if (initialPresetParam && PRESETS[initialPresetParam]) {
      loadPreset(initialPresetParam);
    }
  }, [initialPresetParam, loadPreset]);

  // BroadcastChannel sync so QR scans opened in a new tab sync with the Owner OS / Kitchen KDS
  const broadcastChannel = useMemo(
    () => (typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('dinely_demo_sync') : null),
    []
  );

  useEffect(() => {
    if (!broadcastChannel) return;
    broadcastChannel.onmessage = (ev) => {
      const msg = ev.data;
      if (msg?.type === 'NEW_ORDER') {
        setOrders((prev) => [msg.order, ...prev]);
        notify(`QR Order ${msg.order.id} received from ${msg.order.table}!`);
      } else if (msg?.type === 'NEW_REQUEST') {
        setRequests((prev) => [msg.req, ...prev]);
        notify(`Table alert from ${msg.req.table}`);
      } else if (msg?.type === 'SYNC_MENU') {
        setMenu(msg.menu);
      }
    };
    return () => broadcastChannel.close();
  }, [broadcastChannel]);

  // Inactivity auto-reset countdown (5 minutes idle -> resets back to clean original demo)
  useEffect(() => {
    if (!selectedPreset) return;
    const bump = () => setIdleSecondsLeft(IDLE_RESET_SECONDS);
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    const timer = setInterval(() => {
      setIdleSecondsLeft((prev) => {
        if (prev <= 1) {
          loadPreset(selectedPreset);
          notify('Demo auto-reset after inactivity.');
          return IDLE_RESET_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      clearInterval(timer);
    };
  }, [selectedPreset, loadPreset]);

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (!item.available) return false;
      if (item.station !== stationFilter) return false;
      if (dietFilter === 'VEG' && !item.veg) return false;
      if (dietFilter === 'NON_VEG' && item.veg) return false;
      if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [menu, stationFilter, dietFilter, searchQuery]);

  const cartItems = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => {
          const item = menu.find((m) => m.id === id);
          return item ? { ...item, qty } : null;
        })
        .filter(Boolean) as (DemoMenuItem & { qty: number })[],
    [cart, menu]
  );

  const cartTotal = useMemo(() => cartItems.reduce((s, i) => s + i.price * i.qty, 0), [cartItems]);

  const updateCart = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      const copy = { ...prev };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  };

  const submitCustomerOrder = () => {
    if (cartItems.length === 0) return;
    const newOrder: DemoOrder = {
      id: `ORD-${1042 + orders.length}`,
      table: selectedTable,
      items: cartItems.map((c) => ({
        itemId: c.id,
        name: c.name,
        qty: c.qty,
        price: c.price,
        station: c.station,
      })),
      status: 'NEW',
      createdAt: 'Just now',
      total: cartTotal,
    };
    setOrders((prev) => [newOrder, ...prev]);
    broadcastChannel?.postMessage({ type: 'NEW_ORDER', order: newOrder });
    setCart({});
    notify(`Order ${newOrder.id} sent to Kitchen KDS, Bar & Owner OS!`);
  };

  const fireServiceRequest = (type: ServiceRequest['type']) => {
    const req: ServiceRequest = { id: `req-${Date.now()}`, table: selectedTable, type, time: 'Just now', resolved: false };
    setRequests((prev) => [req, ...prev]);
    broadcastChannel?.postMessage({ type: 'NEW_REQUEST', req });
    notify(`${type === 'BILL_REQUEST' ? 'Bill Request' : 'Staff Call'} sent to Waiter Terminal!`);
  };

  const advanceOrderStatus = (orderId: string, nextStatus: DemoOrder['status']) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
    notify(`Order ${orderId} marked ${nextStatus}.`);
  };

  const resolveRequest = (reqId: string) => {
    setRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, resolved: true } : r)));
    notify('Customer request fulfilled.');
  };

  const handleAddDemoDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDishName.trim()) return;
    const item: DemoMenuItem = {
      id: `m-${Date.now()}`,
      name: newDishName.trim(),
      description: 'Added live in Owner Menu & Pricing.',
      price: Math.max(50, Number(newDishPrice) || 299),
      veg: newDishVeg,
      station: newDishStation,
      available: true,
      image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&auto=format&fit=crop&q=80',
    };
    const nextMenu = [item, ...menu];
    setMenu(nextMenu);
    broadcastChannel?.postMessage({ type: 'SYNC_MENU', menu: nextMenu });
    setNewDishName('');
    notify(`Added "${item.name}" — live in Customer QR!`);
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newTableName.trim() || `Table ${String(tables.length + 1).padStart(2, '0')}`;
    if (tables.includes(label)) return;
    setTables((prev) => [...prev, label]);
    setNewTableName('');
    notify(`Created ${label} with scannable QR code!`);
  };

  const deleteTable = (label: string) => {
    if (tables.length <= 1) return;
    setTables((prev) => {
      const next = prev.filter((t) => t !== label);
      if (selectedTable === label && next.length > 0) setSelectedTable(next[0]);
      return next;
    });
    notify(`Deleted ${label}.`);
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;
    const terminalMap: Record<string, string> = {
      OWNER: 'Owner OS',
      KITCHEN: 'Kitchen KDS',
      WAITER: 'Waiter Terminal',
      BAR: 'Bar Terminal',
    };
    setStaff((prev) => [
      ...prev,
      { id: `s-${Date.now()}`, name: newStaffName.trim(), role: newStaffRole, terminal: terminalMap[newStaffRole] || 'Staff Portal' },
    ]);
    setNewStaffName('');
    notify(`Added ${newStaffName.trim()}.`);
  };

  // STEP 1: VENUE TYPE PICKER (Restaurant vs Food Cart vs Bar & Lounge)
  if (!selectedPreset) {
    return (
      <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col justify-between p-6 sm:p-12 font-sans">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
          <button type="button" onClick={onBackHome} className="bg-transparent border-none cursor-pointer">
            <DinelyLogo size="md" />
          </button>
          <button
            type="button"
            onClick={onStartTrial}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-amber-500 text-slate-950 cursor-pointer"
          >
            Create Real Restaurant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-w-5xl w-full mx-auto my-auto py-12 space-y-8">
          <div className="text-center space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              INTERACTIVE LIVE DEMO • NO SIGN-UP REQUIRED
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
              Choose which OS demo you want to try
            </h1>
            <p className="text-slate-400 max-w-2xl mx-auto text-sm sm:text-base">
              Pick your venue type to launch an exact replica of the DINELY Operating System. Add menu items, scan table QR codes, place orders, and test Kitchen & Waiter terminals—everything resets automatically when you're done.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(['RESTAURANT', 'FOOD_CART', 'BAR'] as VenuePresetKey[]).map((key) => {
              const p = PRESETS[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => loadPreset(key)}
                  className="text-left p-6 rounded-2xl bg-[#10141F] hover:bg-[#141A29] border border-white/10 hover:border-amber-500/50 transition-all cursor-pointer flex flex-col justify-between gap-6 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {p.badge}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                    </div>
                    <h2 className="text-xl font-bold text-white">{p.title}</h2>
                    <p className="text-sm text-slate-400 leading-relaxed">{p.subtitle}</p>
                  </div>
                  <div className="text-xs font-mono text-emerald-400 pt-3 border-t border-white/10">
                    Launch {p.venueName} →
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-center text-xs text-slate-500 font-mono">
          Session-only sandbox • Automatically resets after 5 minutes of inactivity
        </div>
      </div>
    );
  }

  const paidOrders = orders.filter((o) => o.status === 'PAID');
  const activeOrders = orders.filter((o) => o.status !== 'PAID');
  const grossSales = paidOrders.reduce((s, o) => s + o.total, 0);
  const netSales = Math.round(grossSales / 1.05);
  const occupiedTables = new Set(activeOrders.map((o) => o.table)).size;
  const barSales = paidOrders.reduce(
    (s, o) => s + o.items.filter((i) => i.station === 'BAR').reduce((a, b) => a + b.price * b.qty, 0),
    0
  );
  const foodSales = grossSales - barSales;
  const barTickets = orders.filter((o) => o.items.some((i) => i.station === 'BAR')).length;
  const foodTickets = orders.filter((o) => o.items.some((i) => i.station === 'FOOD')).length;

  const minsLeft = Math.floor(idleSecondsLeft / 60);
  const secsLeft = String(idleSecondsLeft % 60).padStart(2, '0');

  const sidebarSections: {
    group: string;
    items: { id: SidebarTab; label: string; icon: React.ReactNode; pill?: string; pillColor?: string }[];
  }[] = [
    {
      group: 'OPERATIONS',
      items: [
        { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'customer', label: 'Customer QR', icon: <Smartphone className="w-4 h-4" />, pill: 'TRY', pillColor: 'bg-amber-500/20 text-amber-300' },
        { id: 'waiter', label: 'Waiter Terminal', icon: <PhoneCall className="w-4 h-4" />, pill: 'LIVE', pillColor: 'bg-emerald-500/20 text-emerald-300' },
        { id: 'delivery', label: 'Delivery Terminal', icon: <Truck className="w-4 h-4" /> },
        { id: 'pos', label: 'POS Orders', icon: <ShoppingBag className="w-4 h-4" />, pill: String(orders.length), pillColor: 'bg-white/10 text-slate-300' },
        { id: 'floorplan', label: 'Floorplan & QR', icon: <Grid className="w-4 h-4" /> },
      ],
    },
    {
      group: 'PRODUCTION',
      items: [
        { id: 'kitchen', label: 'Kitchen KDS', icon: <ChefHat className="w-4 h-4" /> },
        { id: 'bar', label: 'Bar Terminal', icon: <Wine className="w-4 h-4" />, pill: 'BAR', pillColor: 'bg-purple-500/20 text-purple-300' },
        { id: 'hookah', label: 'Hookah Terminal', icon: <Flame className="w-4 h-4" />, pill: 'HOOKAH', pillColor: 'bg-orange-500/20 text-orange-300' },
        { id: 'inventory', label: 'Inventory Stock', icon: <Package className="w-4 h-4" /> },
      ],
    },
    {
      group: 'MANAGEMENT',
      items: [
        { id: 'billing', label: 'Billing & Invoices', icon: <Receipt className="w-4 h-4" /> },
        { id: 'menu', label: 'Menu & Pricing', icon: <UtensilsCrossed className="w-4 h-4" /> },
        { id: 'staff', label: 'Staff & Shifts', icon: <Users className="w-4 h-4" /> },
        { id: 'day', label: 'Day Management', icon: <Calendar className="w-4 h-4" />, pill: dayOpen ? 'OPEN' : 'CLOSED', pillColor: dayOpen ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300' },
        { id: 'branding', label: 'Branding & Theme', icon: <Palette className="w-4 h-4" /> },
        { id: 'setup', label: 'Terminals & Setup', icon: <SettingsIcon className="w-4 h-4" /> },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex font-sans">
      <aside className="w-64 shrink-0 bg-[#0A0D14] border-r border-white/[0.08] hidden lg:flex flex-col justify-between">
        <div className="p-4 space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <button type="button" onClick={onBackHome} className="bg-transparent border-none cursor-pointer">
              <DinelyLogo size="sm" />
            </button>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-white/10 text-slate-300">OWNER OS</span>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-3">
            <img
              src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80"
              alt={venueName}
              className="w-9 h-9 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">{venueName}</div>
              <div className="text-[11px] text-slate-400">Main Outlet • {tables.length} Tables</div>
            </div>
          </div>

          <nav className="space-y-5">
            {sidebarSections.map((sec) => (
              <div key={sec.group} className="space-y-1">
                <div className="px-2 text-[10px] font-mono tracking-wider text-slate-500">{sec.group}</div>
                {sec.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        active ? 'bg-white/[0.10] text-white border border-white/10' : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">{item.icon}<span>{item.label}</span></span>
                      {item.pill && <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${item.pillColor}`}>{item.pill}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#0A0D14]/90 backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              {PRESETS[selectedPreset].title} • Auto-reset in {minsLeft}:{secsLeft}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedPreset(null)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            >
              Switch Venue Type
            </button>
            <button
              type="button"
              onClick={() => loadPreset(selectedPreset)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
            <button
              type="button"
              onClick={onStartTrial}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
            >
              Create Your Restaurant
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-sm shadow-2xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono text-emerald-400">DINELY / {venueName.toUpperCase()} / DASHBOARD</div>
                <h1 className="text-2xl font-bold text-white mt-1">Executive Overview</h1>
                <p className="text-sm text-slate-400">Live performance metrics, revenue analytics, and station status across your demo venue.</p>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#10141F]">
                <img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80" alt="Venue" className="w-full h-40 object-cover opacity-40" />
                <div className="p-5 flex flex-wrap items-center justify-between gap-4 -mt-12 relative z-10">
                  <div className="flex items-center gap-4">
                    <img src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80" alt={venueName} className="w-16 h-16 rounded-2xl object-cover border border-white/20 shadow-xl" />
                    <div>
                      <h2 className="text-xl font-bold text-white">{venueName}</h2>
                      <p className="text-xs text-slate-300">Main Branch • {PRESETS[selectedPreset].title}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button type="button" onClick={() => setActiveTab('customer')} className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer">Launch Customer QR</button>
                    <button type="button" onClick={() => setActiveTab('waiter')} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold text-xs cursor-pointer">Launch Waiter OS</button>
                    <button type="button" onClick={() => setActiveTab('kitchen')} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold text-xs cursor-pointer">Kitchen KDS</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10"><div className="text-[10px] font-mono text-emerald-400">TODAY'S GROSS SALES</div><div className="text-2xl font-bold text-emerald-400 mt-1">₹{grossSales}.00</div></div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10"><div className="text-[10px] font-mono text-slate-400">NET SALES</div><div className="text-2xl font-bold text-white mt-1">₹{netSales}.00</div></div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10"><div className="text-[10px] font-mono text-sky-400">ACTIVE ORDERS</div><div className="text-2xl font-bold text-sky-400 mt-1">{activeOrders.length}</div></div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10"><div className="text-[10px] font-mono text-amber-400">SETTLED RECEIPTS</div><div className="text-2xl font-bold text-amber-400 mt-1">{paidOrders.length}</div></div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10"><div className="text-[10px] font-mono text-purple-400">FLOOR OCCUPANCY</div><div className="text-2xl font-bold text-purple-400 mt-1">{occupiedTables} / {tables.length}</div></div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10"><div className="text-[10px] font-mono text-slate-400">FULFILLED TODAY</div><div className="text-2xl font-bold text-white mt-1">{paidOrders.length}</div></div>
              </div>

              <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-purple-300"><Wine className="w-4 h-4" /><span>Bar & Beverage Analytics</span></div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">BAR ACTIVE</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]"><div className="text-[10px] font-mono text-slate-400">BAR SALES</div><div className="text-xl font-bold text-amber-400 mt-1">₹{barSales}.00</div><div className="text-[11px] text-slate-500 mt-1">{barTickets} drink tickets</div></div>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]"><div className="text-[10px] font-mono text-slate-400">KITCHEN FOOD SALES</div><div className="text-xl font-bold text-white mt-1">₹{foodSales}.00</div><div className="text-[11px] text-slate-500 mt-1">{foodTickets} food tickets</div></div>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]"><div className="text-[10px] font-mono text-slate-400">DAY STATUS</div><div className={`text-xl font-bold mt-1 ${dayOpen ? 'text-emerald-400' : 'text-rose-400'}`}>{dayOpen ? 'OPEN' : 'CLOSED'}</div><div className="text-[11px] text-slate-500 mt-1">Demo Shift Active</div></div>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]"><div className="text-[10px] font-mono text-slate-400">COMPLETED</div><div className="text-xl font-bold text-sky-400 mt-1">{paidOrders.length}</div><div className="text-[11px] text-slate-500 mt-1">Delivered</div></div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'customer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 p-6 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <h2 className="text-xl font-bold text-white">Customer QR Ordering</h2>
                <p className="text-sm text-slate-400">Scan the QR code for {selectedTable} or place an order directly on the phone simulator.</p>
                <div className="p-4 rounded-xl bg-white inline-block">
                  <QRCodeSVG value={`${window.location.origin}/demo?type=${selectedPreset}&view=customer&table=${encodeURIComponent(selectedTable)}`} size={136} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {tables.map((t) => (
                    <button key={t} type="button" onClick={() => setSelectedTable(t)} className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${selectedTable === t ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold' : 'bg-white/5 text-slate-300 border-white/10'}`}>{t}</button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 flex justify-center">
                <div className="w-full max-w-[390px] rounded-[40px] p-2.5 bg-gradient-to-b from-slate-700 to-slate-900 border border-white/20 shadow-2xl">
                  <div className="rounded-[32px] bg-[#0B0E14] overflow-hidden border border-white/10 flex flex-col min-h-[640px]">
                    <div className="p-4 bg-gradient-to-b from-amber-500/15 to-transparent border-b border-white/10">
                      <div className="flex items-center justify-between text-xs font-mono text-slate-300 mb-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">● {selectedTable}</span>
                        <span className="text-slate-400">demo.dinely.food</span>
                      </div>
                      <div className="font-bold text-white text-base">{venueName}</div>
                      <div className="grid grid-cols-3 gap-2 mt-3">
                        <button type="button" onClick={() => fireServiceRequest('CALL_STAFF')} className="py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200 cursor-pointer">Call Staff</button>
                        <button type="button" onClick={() => fireServiceRequest('WATER')} className="py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200 cursor-pointer">Ask Water</button>
                        <button type="button" onClick={() => fireServiceRequest('BILL_REQUEST')} className="py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200 cursor-pointer">Request Bill</button>
                      </div>
                    </div>

                    <div className="px-4 pt-3 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/5 border border-white/10">
                        {(['FOOD', 'BAR', 'HOOKAH'] as StationType[]).map((st) => (
                          <button key={st} type="button" onClick={() => setStationFilter(st)} className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${stationFilter === st ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}>
                            {st === 'BAR' ? 'Bar 21+' : st === 'HOOKAH' ? 'Hookah' : 'Food'}
                          </button>
                        ))}
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                        <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search dishes..." className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white outline-none" />
                      </div>
                      <div className="flex gap-1.5">
                        {(['ALL', 'VEG', 'NON_VEG'] as const).map((d) => (
                          <button key={d} type="button" onClick={() => setDietFilter(d)} className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer border ${dietFilter === d ? 'bg-white/15 border-white/30 text-white' : 'border-white/10 text-slate-400'}`}>
                            {d === 'ALL' ? 'All' : d === 'VEG' ? 'Veg Only' : 'Non-Veg'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5 flex-1 overflow-y-auto max-h-[310px]">
                      {filteredMenu.map((item) => {
                        const qty = cart[item.id] || 0;
                        return (
                          <div key={item.id} className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex gap-3 items-center">
                            <img src={item.image} alt={item.name} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-semibold text-white truncate">{item.name}</div>
                              <div className="text-xs font-bold text-amber-400">₹{item.price}.00</div>
                            </div>
                            {qty === 0 ? (
                              <button type="button" onClick={() => updateCart(item.id, 1)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer">+ Add</button>
                            ) : (
                              <div className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 rounded-lg px-1.5 py-1">
                                <button type="button" onClick={() => updateCart(item.id, -1)} className="text-amber-300 cursor-pointer"><Minus className="w-3.5 h-3.5" /></button>
                                <span className="text-xs font-bold text-white w-4 text-center">{qty}</span>
                                <button type="button" onClick={() => updateCart(item.id, 1)} className="text-amber-300 cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-3 bg-[#111622] border-t border-white/10">
                      <button type="button" disabled={cartItems.length === 0} onClick={submitCustomerOrder} className="w-full py-2.5 rounded-xl bg-amber-500 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-bold text-sm cursor-pointer">
                        {cartItems.length === 0 ? 'Add items to place order' : `Place Demo Order • ₹${cartTotal}.00`}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'kitchen' || activeTab === 'bar' || activeTab === 'hookah' || activeTab === 'pos' || activeTab === 'delivery') && (
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-white">
                {activeTab === 'kitchen' && 'Kitchen Display System (KDS)'}
                {activeTab === 'bar' && 'Bar Terminal'}
                {activeTab === 'hookah' && 'Hookah Terminal'}
                {activeTab === 'pos' && 'All POS Orders'}
                {activeTab === 'delivery' && 'Delivery Terminal'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {orders.map((order) => (
                  <div key={order.id} className="p-5 rounded-2xl bg-[#10141F] border border-white/10 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="font-mono font-bold text-amber-400">{order.id}</span>
                        <span className="px-2 py-0.5 rounded bg-white/10 text-xs font-mono">{order.table}</span>
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mb-3"><Clock className="w-3.5 h-3.5" /> {order.createdAt} • <strong>{order.status}</strong></div>
                      <ul className="space-y-1.5 border-t border-white/10 pt-2">
                        {order.items.map((it, idx) => (
                          <li key={idx} className="flex justify-between text-sm"><span>{it.qty}× {it.name}</span><span className="text-[11px] font-mono text-slate-400">{it.station}</span></li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex gap-2">
                      {order.status === 'NEW' && <button type="button" onClick={() => advanceOrderStatus(order.id, 'PREPARING')} className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer">Start Preparing</button>}
                      {order.status === 'PREPARING' && <button type="button" onClick={() => advanceOrderStatus(order.id, 'READY')} className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer">Mark Ready</button>}
                      {order.status === 'READY' && <button type="button" onClick={() => advanceOrderStatus(order.id, 'SERVED')} className="flex-1 py-2 rounded-xl bg-sky-500 text-slate-950 font-semibold text-xs cursor-pointer">Serve to Table</button>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'waiter' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <h3 className="text-lg font-bold text-white">Kitchen Pass & Ready Orders</h3>
                {orders.filter((o) => o.status === 'READY' || o.status === 'SERVED').map((order) => (
                  <div key={order.id} className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">{order.table} • {order.id}</div>
                      <div className="text-xs text-slate-400">{order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</div>
                    </div>
                    {order.status === 'READY' ? (
                      <button type="button" onClick={() => advanceOrderStatus(order.id, 'SERVED')} className="px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer">Serve to Table</button>
                    ) : (
                      <button type="button" onClick={() => setActiveTab('billing')} className="px-3.5 py-2 rounded-lg bg-amber-500/20 text-amber-300 font-semibold text-xs cursor-pointer">Settle Bill →</button>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <h3 className="text-lg font-bold text-white">Customer Requests</h3>
                {requests.filter((r) => !r.resolved).map((req) => (
                  <div key={req.id} className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                    <div><div className="font-semibold text-white">{req.table} — {req.type.replace('_', ' ')}</div><div className="text-xs text-slate-400">{req.time}</div></div>
                    <button type="button" onClick={() => resolveRequest(req.id)} className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer">Mark Handled</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'floorplan' && (
            <div className="space-y-5">
              <form onSubmit={handleAddTable} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                <input value={newTableName} onChange={(e) => setNewTableName(e.target.value)} placeholder={`New table name (e.g. Table ${String(tables.length + 1).padStart(2, '0')} or VIP 01)`} className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">+ Create Table & QR</button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {tables.map((t) => {
                  const busy = activeOrders.some((o) => o.table === t);
                  const qrUrl = `${window.location.origin}/demo?type=${selectedPreset}&view=customer&table=${encodeURIComponent(t)}`;
                  return (
                    <div key={t} className={`p-5 rounded-2xl border flex items-center justify-between gap-4 ${busy ? 'bg-amber-500/10 border-amber-500/40' : 'bg-[#10141F] border-white/10'}`}>
                      <div className="space-y-2">
                        <div className="font-bold text-white text-base">{t}</div>
                        <div className={`text-xs font-mono ${busy ? 'text-amber-300' : 'text-emerald-400'}`}>{busy ? '● OCCUPIED' : '● AVAILABLE'}</div>
                        <div className="flex items-center gap-2 pt-1">
                          <a href={qrUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline">
                            Open QR <ExternalLink className="w-3 h-3" />
                          </a>
                          {tables.length > 1 && (
                            <button type="button" onClick={() => deleteTable(t)} aria-label={`Delete ${t}`} className="p-1 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                          )}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white shrink-0">
                        <QRCodeSVG value={qrUrl} size={76} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'menu' && (
            <div className="space-y-5">
              <form onSubmit={handleAddDemoDish} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                <input value={newDishName} onChange={(e) => setNewDishName(e.target.value)} placeholder="New dish name (e.g. Paneer Tikka)" className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <select value={newDishStation} onChange={(e) => setNewDishStation(e.target.value as StationType)} className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white outline-none">
                  <option value="FOOD">Food</option>
                  <option value="BAR">Bar 21+</option>
                  <option value="HOOKAH">Hookah</option>
                </select>
                <button type="button" onClick={() => setNewDishVeg(!newDishVeg)} className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-mono text-slate-200 cursor-pointer">{newDishVeg ? '● VEG' : '● NON-VEG'}</button>
                <input value={newDishPrice} onChange={(e) => setNewDishPrice(e.target.value)} placeholder="Price" className="w-24 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">+ Add Dish Live</button>
              </form>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {menu.map((m) => (
                  <div key={m.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between gap-3">
                    <div><div className="font-semibold text-white">{m.name}</div><div className="text-xs text-slate-400">{m.station} • ₹{m.price}.00 • {m.veg ? 'Veg' : 'Non-Veg'}</div></div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setMenu((p) => p.map((x) => (x.id === m.id ? { ...x, available: !x.available } : x)))} className={`px-3 py-1 rounded-full text-xs font-mono cursor-pointer ${m.available ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>{m.available ? 'AVAILABLE' : 'HIDDEN'}</button>
                      <button type="button" onClick={() => setMenu((p) => p.filter((x) => x.id !== m.id))} className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'staff' && (
            <div className="space-y-5">
              <form onSubmit={handleAddStaff} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                <input value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} placeholder="Staff member name" className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white outline-none">
                  <option value="WAITER">WAITER</option>
                  <option value="KITCHEN">KITCHEN</option>
                  <option value="BAR">BAR</option>
                  <option value="OWNER">OWNER</option>
                </select>
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">+ Add Staff</button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {staff.map((s) => (
                  <div key={s.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between">
                    <div><div className="font-semibold text-white">{s.name}</div><div className="text-xs text-slate-400">{s.terminal}</div></div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-emerald-500/15 text-emerald-300">{s.role}</span>
                      <button type="button" onClick={() => setStaff((p) => p.filter((x) => x.id !== s.id))} className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inventory.map((inv) => (
                <div key={inv.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between">
                  <div><div className="font-semibold text-white">{inv.name}</div><div className="text-xs text-slate-400">Min alert: {inv.min} {inv.unit}</div></div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setInventory((p) => p.map((x) => (x.id === inv.id ? { ...x, stock: Math.max(0, x.stock - 1) } : x)))} className="px-2.5 py-1 rounded bg-white/10 cursor-pointer">-</button>
                    <span className="font-mono text-sm font-bold text-amber-400 w-16 text-center">{inv.stock} {inv.unit}</span>
                    <button type="button" onClick={() => setInventory((p) => p.map((x) => (x.id === inv.id ? { ...x, stock: x.stock + 1 } : x)))} className="px-2.5 py-1 rounded bg-white/10 cursor-pointer">+</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div><div className="font-semibold text-white">{order.id} • {order.table}</div><div className="text-xs text-slate-400">Total: ₹{order.total}.00 • Status: {order.status}</div></div>
                  {order.status !== 'PAID' ? (
                    <button type="button" onClick={() => advanceOrderStatus(order.id, 'PAID')} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer">Settle & Mark Paid</button>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/20 text-emerald-300">✓ SETTLED</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'day' && (
            <div className="p-6 rounded-2xl bg-[#10141F] border border-white/10 max-w-xl space-y-4">
              <h2 className="text-xl font-bold text-white">Day Management</h2>
              <p className="text-sm text-slate-400">Business day status: <strong className="text-white">{dayOpen ? 'OPEN' : 'CLOSED'}</strong></p>
              <button type="button" onClick={() => setDayOpen(!dayOpen)} className={`px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${dayOpen ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-slate-950'}`}>
                {dayOpen ? 'Close Business Day' : 'Open Business Day'}
              </button>
            </div>
          )}

          {(activeTab === 'branding' || activeTab === 'setup') && (
            <div className="p-6 rounded-2xl bg-[#10141F] border border-white/10 max-w-xl space-y-4">
              <h2 className="text-xl font-bold text-white">Branding & Sandbox Settings</h2>
              <p className="text-xs text-slate-400">Session-only edits; auto-resets after 5 minutes of inactivity or on exit.</p>
              <input value={venueName} onChange={(e) => setVenueName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
              <button type="button" onClick={() => loadPreset(selectedPreset)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 text-sm font-semibold text-white cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Restore Original Demo
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
