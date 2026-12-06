import React, { useState, useMemo } from 'react';
import {
  Smartphone,
  ChefHat,
  BellRing,
  LayoutDashboard,
  QrCode,
  Plus,
  Minus,
  CheckCircle2,
  Clock,
  Receipt,
  Users,
  UtensilsCrossed,
  Wine,
  Flame,
  RotateCcw,
  ArrowRight,
  Search,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
import { DinelyLogo } from '../../packages/ui';

type DemoRole = 'customer' | 'kitchen' | 'waiter' | 'owner';
type OwnerTab = 'overview' | 'menu' | 'tables' | 'staff' | 'billing' | 'branding';
type StationType = 'FOOD' | 'BAR' | 'HOOKAH';

interface DemoMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  veg: boolean;
  station: StationType;
  category: string;
  available: boolean;
  image: string;
}

interface DemoOrderItem {
  itemId: string;
  name: string;
  qty: number;
  price: number;
  station: StationType;
}

interface DemoOrder {
  id: string;
  table: string;
  items: DemoOrderItem[];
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

const INITIAL_MENU: DemoMenuItem[] = [
  {
    id: 'm1',
    name: 'Crispy Truffle Fries',
    description: 'Hand-cut fries tossed in white truffle oil, aged parmesan & herbs.',
    price: 280,
    veg: true,
    station: 'FOOD',
    category: 'Starters',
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
    category: 'Main Course',
    available: true,
    image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=300&auto=format&fit=crop&q=80',
  },
  {
    id: 'm3',
    name: 'Classic Smash Burger',
    description: 'Double seared patty, aged cheddar, caramelized onions & brioche.',
    price: 380,
    veg: false,
    station: 'FOOD',
    category: 'Main Course',
    available: true,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&auto=format&fit=crop&q=80',
  },
  {
    id: 'm4',
    name: 'Smoked Old Fashioned',
    description: 'Small-batch bourbon, demerara, aromatic bitters & charred orange.',
    price: 540,
    veg: true,
    station: 'BAR',
    category: 'Cocktails',
    available: true,
    image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&auto=format&fit=crop&q=80',
  },
  {
    id: 'm5',
    name: 'Craft Lager Pint',
    description: 'Crisp cold-filtered craft pilsner served at 2°C.',
    price: 340,
    veg: true,
    station: 'BAR',
    category: 'Beer',
    available: true,
    image: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=300&auto=format&fit=crop&q=80',
  },
  {
    id: 'm6',
    name: 'Watermelon Chill & Mint',
    description: 'Signature ice-chamber shisha blend with fresh mint finish.',
    price: 799,
    veg: true,
    station: 'HOOKAH',
    category: 'Exotic Blends',
    available: true,
    image: 'https://images.unsplash.com/photo-1527661591475-527312dd65f5?w=300&auto=format&fit=crop&q=80',
  },
];

const INITIAL_ORDERS: DemoOrder[] = [
  {
    id: 'ORD-1041',
    table: 'Table 03',
    items: [
      { itemId: 'm1', name: 'Crispy Truffle Fries', qty: 1, price: 280, station: 'FOOD' },
      { itemId: 'm4', name: 'Smoked Old Fashioned', qty: 2, price: 540, station: 'BAR' },
    ],
    status: 'PREPARING',
    createdAt: '2m ago',
    total: 1360,
  },
  {
    id: 'ORD-1040',
    table: 'Table 02',
    items: [{ itemId: 'm3', name: 'Classic Smash Burger', qty: 2, price: 380, station: 'FOOD' }],
    status: 'READY',
    createdAt: '5m ago',
    total: 760,
  },
  {
    id: 'ORD-1039',
    table: 'Table 05',
    items: [{ itemId: 'm2', name: 'Truffle Mushroom Risotto', qty: 2, price: 450, station: 'FOOD' }],
    status: 'PAID',
    createdAt: '18m ago',
    total: 900,
  },
];

const INITIAL_REQUESTS: ServiceRequest[] = [
  { id: 'req-1', table: 'Table 04', type: 'WATER', time: '1m ago', resolved: false },
];

const INITIAL_TABLES = ['Table 01', 'Table 02', 'Table 03', 'Table 04', 'Table 05', 'Table 06'];

const INITIAL_STAFF = [
  { id: 's1', name: 'Aarav Mehta', role: 'OWNER', terminal: 'Owner OS' },
  { id: 's2', name: 'Chef Kabir', role: 'KITCHEN', terminal: 'Kitchen KDS' },
  { id: 's3', name: 'Riya Sharma', role: 'WAITER', terminal: 'Waiter Terminal' },
  { id: 's4', name: 'Vikram Rao', role: 'BAR', terminal: 'Bar Terminal' },
];

interface DemoRestaurantPageProps {
  onBackHome: () => void;
  onStartTrial: () => void;
}

export const DemoRestaurantPage: React.FC<DemoRestaurantPageProps> = ({
  onBackHome,
  onStartTrial,
}) => {
  const [activeRole, setActiveRole] = useState<DemoRole>('customer');
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('overview');
  const [selectedTable, setSelectedTable] = useState('Table 01');
  const [stationFilter, setStationFilter] = useState<StationType>('FOOD');
  const [dietFilter, setDietFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [venueName, setVenueName] = useState('Dinely Demo Bistro');
  const [tables, setTables] = useState<string[]>(INITIAL_TABLES);
  const [staff, setStaff] = useState(INITIAL_STAFF);
  const [menu, setMenu] = useState<DemoMenuItem[]>(INITIAL_MENU);
  const [cart, setCart] = useState<Record<string, number>>({ m1: 1 });
  const [orders, setOrders] = useState<DemoOrder[]>(INITIAL_ORDERS);
  const [requests, setRequests] = useState<ServiceRequest[]>(INITIAL_REQUESTS);
  const [toast, setToast] = useState<string | null>(null);

  // Add item / table / staff forms in Owner OS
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

  const resetDemo = () => {
    setVenueName('Dinely Demo Bistro');
    setTables(INITIAL_TABLES);
    setStaff(INITIAL_STAFF);
    setMenu(INITIAL_MENU);
    setCart({ m1: 1 });
    setOrders(INITIAL_ORDERS);
    setRequests(INITIAL_REQUESTS);
    setSelectedTable('Table 01');
    notify('Demo reset to original state.');
  };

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

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const item = menu.find((m) => m.id === id);
        return item ? { ...item, qty } : null;
      })
      .filter(Boolean) as (DemoMenuItem & { qty: number })[];
  }, [cart, menu]);

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.price * i.qty, 0),
    [cartItems]
  );

  const updateCart = (id: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[id] || 0) + delta);
      const copy = { ...prev };
      if (nextQty === 0) delete copy[id];
      else copy[id] = nextQty;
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
    setCart({});
    notify(`Order ${newOrder.id} sent to Kitchen KDS & Owner OS!`);
  };

  const fireServiceRequest = (type: ServiceRequest['type']) => {
    const req: ServiceRequest = {
      id: `req-${Date.now()}`,
      table: selectedTable,
      type,
      time: 'Just now',
      resolved: false,
    };
    setRequests((prev) => [req, ...prev]);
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

  const toggleMenuAvailability = (id: string) => {
    setMenu((prev) => prev.map((m) => (m.id === id ? { ...m, available: !m.available } : m)));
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
      category: 'Chef Specials',
      available: true,
      image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&auto=format&fit=crop&q=80',
    };
    setMenu((prev) => [item, ...prev]);
    setNewDishName('');
    notify(`Added "${item.name}" — now live in Customer QR Menu!`);
  };

  const deleteDemoDish = (id: string) => {
    setMenu((prev) => prev.filter((m) => m.id !== id));
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    notify('Dish removed from demo menu.');
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newTableName.trim() || `Table ${String(tables.length + 1).padStart(2, '0')}`;
    if (tables.includes(label)) return;
    setTables((prev) => [...prev, label]);
    setNewTableName('');
    notify(`Created ${label} with auto-generated QR!`);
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
    notify(`Added staff member ${newStaffName.trim()}.`);
  };

  const deleteStaff = (id: string) => {
    setStaff((prev) => prev.filter((s) => s.id !== id));
    notify('Staff member removed.');
  };

  // Computed live KPIs for Owner OS
  const paidOrders = orders.filter((o) => o.status === 'PAID');
  const activeOrders = orders.filter((o) => o.status !== 'PAID');
  const grossSales = paidOrders.reduce((s, o) => s + o.total, 0);
  const occupiedTables = new Set(activeOrders.map((o) => o.table)).size;

  const roleTabs: { id: DemoRole; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'customer', label: 'Customer QR Menu', icon: <Smartphone className="w-4 h-4" /> },
    {
      id: 'kitchen',
      label: 'Kitchen KDS',
      icon: <ChefHat className="w-4 h-4" />,
      badge: orders.filter((o) => o.status === 'NEW' || o.status === 'PREPARING').length,
    },
    {
      id: 'waiter',
      label: 'Waiter Terminal OS',
      icon: <BellRing className="w-4 h-4" />,
      badge:
        orders.filter((o) => o.status === 'READY').length +
        requests.filter((r) => !r.resolved).length,
    },
    { id: 'owner', label: 'Owner OS Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col font-sans">
      {/* Top Interactive Sandbox Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0E16]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="flex items-center gap-2 cursor-pointer bg-transparent border-none text-white"
            >
              <DinelyLogo size="sm" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              INTERACTIVE SANDBOX • DEMO RESTAURANT
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={resetDemo}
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
        </div>

        {/* Role Switcher Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex flex-wrap items-center gap-2">
          {roleTabs.map((tab) => {
            const active = activeRole === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveRole(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer border ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                    : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                      active ? 'bg-slate-950 text-amber-400' : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Live Notification Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-emerald-500/95 text-slate-950 font-semibold text-sm shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Sandbox Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {/* 1. CUSTOMER QR VIEW */}
        {activeRole === 'customer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="p-6 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-mono">
                  <QrCode className="w-3.5 h-3.5" />
                  LIVE QR ORDERING SIMULATOR
                </div>
                <h1 className="text-2xl font-bold text-white">
                  Test the Guest QR Experience
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Place a demo order on the phone mockup. It instantly routes to the{' '}
                  <strong className="text-white">Kitchen KDS</strong>, notifies the{' '}
                  <strong className="text-white">Waiter Terminal</strong>, and updates{' '}
                  <strong className="text-white">Owner OS Analytics</strong>.
                </p>

                <div className="space-y-2">
                  <label className="text-xs font-mono text-slate-400 uppercase">Select Table</label>
                  <div className="flex flex-wrap gap-2">
                    {tables.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedTable(t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${
                          selectedTable === t
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-white/5 text-slate-300 border-white/10'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveRole('kitchen')}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    Jump to Kitchen KDS →
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRole('owner')}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    Jump to Owner OS →
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Phone Frame */}
            <div className="lg:col-span-7 flex justify-center">
              <div className="w-full max-w-[390px] rounded-[40px] p-2.5 bg-gradient-to-b from-slate-700 to-slate-900 border border-white/20 shadow-2xl">
                <div className="rounded-[32px] bg-[#0B0E14] overflow-hidden border border-white/10 flex flex-col min-h-[680px]">
                  {/* Venue Header */}
                  <div className="p-4 bg-gradient-to-b from-amber-500/15 to-transparent border-b border-white/10">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-300 mb-3">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        ● {selectedTable}
                      </span>
                      <span className="text-slate-400">demo.dinely.food</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                        <Store className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-bold text-white text-base">{venueName}</div>
                        <div className="text-xs text-slate-400">★ 4.9 • Multi-Cuisine & Lounge</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => fireServiceRequest('CALL_STAFF')}
                        className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        Call Staff
                      </button>
                      <button
                        type="button"
                        onClick={() => fireServiceRequest('WATER')}
                        className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        Ask Water
                      </button>
                      <button
                        type="button"
                        onClick={() => fireServiceRequest('BILL_REQUEST')}
                        className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        Request Bill
                      </button>
                    </div>
                  </div>

                  {/* Station Tabs */}
                  <div className="px-4 pt-3 space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/5 border border-white/10">
                      {[
                        { id: 'FOOD' as StationType, label: 'Food', icon: <UtensilsCrossed className="w-3.5 h-3.5" /> },
                        { id: 'BAR' as StationType, label: 'Bar 21+', icon: <Wine className="w-3.5 h-3.5" /> },
                        { id: 'HOOKAH' as StationType, label: 'Hookah', icon: <Flame className="w-3.5 h-3.5" /> },
                      ].map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setStationFilter(s.id)}
                          className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                            stationFilter === s.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                          }`}
                        >
                          {s.icon}
                          {s.label}
                        </button>
                      ))}
                    </div>

                    {/* Search & Veg Filter */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search dishes, drinks..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none"
                      />
                    </div>

                    <div className="flex gap-1.5">
                      {[
                        { id: 'ALL' as const, label: 'All Dishes' },
                        { id: 'VEG' as const, label: 'Veg Only' },
                        { id: 'NON_VEG' as const, label: 'Non-Veg' },
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setDietFilter(d.id)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer border ${
                            dietFilter === d.id
                              ? 'bg-white/15 border-white/30 text-white'
                              : 'bg-transparent border-white/10 text-slate-400'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Menu Items */}
                  <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[340px]">
                    {filteredMenu.map((item) => {
                      const qty = cart[item.id] || 0;
                      return (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex gap-3 items-center"
                        >
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-16 h-16 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-white truncate">{item.name}</div>
                            <div className="text-[11px] text-slate-400 line-clamp-1">{item.description}</div>
                            <div className="text-xs font-bold text-amber-400 mt-1">₹{item.price}.00</div>
                          </div>
                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => updateCart(item.id, 1)}
                              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                            >
                              + Add
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 rounded-lg px-1.5 py-1">
                              <button
                                type="button"
                                onClick={() => updateCart(item.id, -1)}
                                className="text-amber-300 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-bold text-white w-4 text-center">{qty}</span>
                              <button
                                type="button"
                                onClick={() => updateCart(item.id, 1)}
                                className="text-amber-300 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Sticky Cart Submit Bar */}
                  <div className="p-3 bg-[#111622] border-t border-white/10">
                    <button
                      type="button"
                      disabled={cartItems.length === 0}
                      onClick={submitCustomerOrder}
                      className="w-full py-2.5 rounded-xl bg-amber-500 disabled:bg-white/10 disabled:text-slate-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors"
                    >
                      {cartItems.length === 0
                        ? 'Add items to place demo order'
                        : `Place Demo Order • ₹${cartTotal}.00`}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. KITCHEN KDS VIEW */}
        {activeRole === 'kitchen' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white">Kitchen Display System (KDS)</h2>
                <p className="text-sm text-slate-400">
                  Live preparation queue. Advance tickets to see them route to Waiter Terminal OS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRole('customer')}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium cursor-pointer"
              >
                + Place Another QR Order
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {orders
                .filter((o) => o.status !== 'PAID' && o.status !== 'SERVED')
                .map((order) => (
                  <div
                    key={order.id}
                    className="p-5 rounded-2xl bg-[#10141F] border border-white/10 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-mono font-bold text-amber-400">{order.id}</span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-white/10 text-slate-200">
                          {order.table}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mb-3">
                        <Clock className="w-3.5 h-3.5" /> {order.createdAt} • Status:{' '}
                        <strong className="text-white">{order.status}</strong>
                      </div>
                      <ul className="space-y-2 border-t border-white/10 pt-3">
                        {order.items.map((it, idx) => (
                          <li key={idx} className="flex justify-between text-sm">
                            <span className="text-slate-200">
                              {it.qty}× {it.name}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">{it.station}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex gap-2">
                      {order.status === 'NEW' && (
                        <button
                          type="button"
                          onClick={() => advanceOrderStatus(order.id, 'PREPARING')}
                          className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                        >
                          Start Preparing
                        </button>
                      )}
                      {order.status === 'PREPARING' && (
                        <button
                          type="button"
                          onClick={() => advanceOrderStatus(order.id, 'READY')}
                          className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                        >
                          Mark Ready for Pass
                        </button>
                      )}
                      {order.status === 'READY' && (
                        <button
                          type="button"
                          onClick={() => setActiveRole('waiter')}
                          className="flex-1 py-2 rounded-xl bg-white/10 text-emerald-300 font-semibold text-xs cursor-pointer"
                        >
                          Ready! View in Waiter OS →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* 3. WAITER TERMINAL OS */}
        {activeRole === 'waiter' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
              <h3 className="text-lg font-bold text-white">Kitchen Pass & Ready Orders</h3>
              {orders.filter((o) => o.status === 'READY' || o.status === 'SERVED').length === 0 ? (
                <p className="text-sm text-slate-400">No ready orders yet. Mark an order Ready in Kitchen KDS.</p>
              ) : (
                orders
                  .filter((o) => o.status === 'READY' || o.status === 'SERVED')
                  .map((order) => (
                    <div key={order.id} className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-white">
                          {order.table} • {order.id}
                        </div>
                        <div className="text-xs text-slate-400">
                          {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                        </div>
                      </div>
                      {order.status === 'READY' ? (
                        <button
                          type="button"
                          onClick={() => advanceOrderStatus(order.id, 'SERVED')}
                          className="px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer"
                        >
                          Serve to Table
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRole('owner');
                            setOwnerTab('billing');
                          }}
                          className="px-3.5 py-2 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold text-xs cursor-pointer"
                        >
                          Settle in Billing →
                        </button>
                      )}
                    </div>
                  ))
              )}
            </div>

            <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
              <h3 className="text-lg font-bold text-white">Live Customer Requests</h3>
              {requests.filter((r) => !r.resolved).length === 0 ? (
                <p className="text-sm text-slate-400">All customer requests handled.</p>
              ) : (
                requests
                  .filter((r) => !r.resolved)
                  .map((req) => (
                    <div key={req.id} className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-white">
                          {req.table} — {req.type.replace('_', ' ')}
                        </div>
                        <div className="text-xs text-slate-400">{req.time}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => resolveRequest(req.id)}
                        className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        Mark Handled
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* 4. OWNER OS DASHBOARD */}
        {activeRole === 'owner' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
              {[
                { id: 'overview' as OwnerTab, label: 'Executive Overview' },
                { id: 'menu' as OwnerTab, label: 'Menu & Pricing' },
                { id: 'tables' as OwnerTab, label: 'Floorplan & QR' },
                { id: 'staff' as OwnerTab, label: 'Staff & Shifts' },
                { id: 'billing' as OwnerTab, label: 'Billing & Invoices' },
                { id: 'branding' as OwnerTab, label: 'Branding & Reset' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOwnerTab(t.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    ownerTab === t.id ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {ownerTab === 'overview' && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10">
                  <div className="text-xs font-mono text-slate-400">GROSS SALES (SETTLED)</div>
                  <div className="text-3xl font-bold text-emerald-400 mt-2">₹{grossSales}.00</div>
                </div>
                <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10">
                  <div className="text-xs font-mono text-slate-400">ACTIVE ORDERS</div>
                  <div className="text-3xl font-bold text-sky-400 mt-2">{activeOrders.length}</div>
                </div>
                <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10">
                  <div className="text-xs font-mono text-slate-400">SETTLED RECEIPTS</div>
                  <div className="text-3xl font-bold text-amber-400 mt-2">{paidOrders.length}</div>
                </div>
                <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10">
                  <div className="text-xs font-mono text-slate-400">FLOOR OCCUPANCY</div>
                  <div className="text-3xl font-bold text-purple-400 mt-2">{occupiedTables} / {tables.length}</div>
                </div>
              </div>
            )}

            {ownerTab === 'menu' && (
              <div className="space-y-5">
                <form onSubmit={handleAddDemoDish} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                  <input
                    value={newDishName}
                    onChange={(e) => setNewDishName(e.target.value)}
                    placeholder="New dish name (e.g. Paneer Tikka)"
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none"
                  />
                  <select
                    value={newDishStation}
                    onChange={(e) => setNewDishStation(e.target.value as StationType)}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white outline-none"
                  >
                    <option value="FOOD">Food</option>
                    <option value="BAR">Bar 21+</option>
                    <option value="HOOKAH">Hookah</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setNewDishVeg(!newDishVeg)}
                    className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-mono text-slate-200 cursor-pointer"
                  >
                    {newDishVeg ? '● VEG' : '● NON-VEG'}
                  </button>
                  <input
                    value={newDishPrice}
                    onChange={(e) => setNewDishPrice(e.target.value)}
                    placeholder="Price (₹)"
                    className="w-24 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none"
                  />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">
                    + Add Dish Live
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {menu.map((m) => (
                    <div key={m.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-white">{m.name}</div>
                        <div className="text-xs text-slate-400">
                          {m.station} • ₹{m.price}.00 • {m.veg ? 'Veg' : 'Non-Veg'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleMenuAvailability(m.id)}
                          className={`px-3 py-1 rounded-full text-xs font-mono cursor-pointer ${
                            m.available ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {m.available ? 'AVAILABLE' : 'HIDDEN'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDemoDish(m.id)}
                          aria-label={`Delete ${m.name}`}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {ownerTab === 'tables' && (
              <div className="space-y-5">
                <form onSubmit={handleAddTable} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                  <input
                    value={newTableName}
                    onChange={(e) => setNewTableName(e.target.value)}
                    placeholder={`New table name (e.g. Table ${String(tables.length + 1).padStart(2, '0')} or VIP 01)`}
                    className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none"
                  />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">
                    + Create Table & QR
                  </button>
                </form>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {tables.map((t) => {
                    const busy = activeOrders.some((o) => o.table === t);
                    return (
                      <div
                        key={t}
                        className={`p-5 rounded-2xl border flex flex-col justify-between gap-3 ${
                          busy ? 'bg-amber-500/10 border-amber-500/40' : 'bg-[#10141F] border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">{t}</span>
                          <QrCode className="w-4 h-4 text-slate-400" />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-mono ${busy ? 'text-amber-300' : 'text-emerald-400'}`}>
                            {busy ? '● OCCUPIED' : '● AVAILABLE'}
                          </span>
                          {tables.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteTable(t)}
                              aria-label={`Delete ${t}`}
                              className="p-1 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {ownerTab === 'staff' && (
              <div className="space-y-5">
                <form onSubmit={handleAddStaff} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                  <input
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    placeholder="Staff member name (e.g. Rohan)"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none"
                  />
                  <select
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white outline-none"
                  >
                    <option value="WAITER">WAITER</option>
                    <option value="KITCHEN">KITCHEN</option>
                    <option value="BAR">BAR</option>
                    <option value="OWNER">OWNER</option>
                  </select>
                  <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">
                    + Add Staff Account
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {staff.map((s) => (
                    <div key={s.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Users className="w-5 h-5 text-amber-400" />
                        <div>
                          <div className="font-semibold text-white">{s.name}</div>
                          <div className="text-xs text-slate-400">{s.terminal}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-emerald-500/15 text-emerald-300">
                          {s.role}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteStaff(s.id)}
                          aria-label={`Remove ${s.name}`}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {ownerTab === 'branding' && (
              <div className="p-6 rounded-2xl bg-[#10141F] border border-white/10 space-y-4 max-w-xl">
                <h3 className="text-lg font-bold text-white">Restaurant Name & Sandbox Reset</h3>
                <p className="text-xs text-slate-400">
                  Changes here only live in your current browser session. Refreshing, closing, or clicking Reset Demo restores the original demo automatically.
                </p>
                <div className="space-y-2">
                  <label className="text-xs font-mono text-slate-400">DEMO RESTAURANT NAME</label>
                  <input
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={resetDemo}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-semibold text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restore Original Demo State
                </button>
              </div>
            )}

            {ownerTab === 'billing' && (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div key={order.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-white flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-amber-400" />
                        {order.id} • {order.table}
                      </div>
                      <div className="text-xs text-slate-400">
                        Total: ₹{order.total}.00 • Status: {order.status}
                      </div>
                    </div>
                    {order.status !== 'PAID' ? (
                      <button
                        type="button"
                        onClick={() => advanceOrderStatus(order.id, 'PAID')}
                        className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Settle & Mark Paid
                      </button>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/20 text-emerald-300">
                        ✓ SETTLED
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
