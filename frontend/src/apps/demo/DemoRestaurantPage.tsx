import React, { useState, useMemo } from 'react';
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
  QrCode,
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
} from 'lucide-react';
import { DinelyLogo } from '../../packages/ui';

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

const INITIAL_TABLES = ['Table 01', 'Table 02', 'Table 03', 'Table 04', 'Table 05', 'Table 06'];

const INITIAL_STAFF = [
  { id: 's1', name: 'Aarav Mehta', role: 'OWNER', terminal: 'Owner OS' },
  { id: 's2', name: 'Chef Kabir', role: 'KITCHEN', terminal: 'Kitchen KDS' },
  { id: 's3', name: 'Riya Sharma', role: 'WAITER', terminal: 'Waiter Terminal' },
  { id: 's4', name: 'Vikram Rao', role: 'BAR', terminal: 'Bar Terminal' },
];

const INITIAL_INVENTORY = [
  { id: 'inv1', name: 'Truffle Oil (500ml)', stock: 12, unit: 'bottles', min: 4 },
  { id: 'inv2', name: 'Arborio Rice', stock: 18, unit: 'kg', min: 5 },
  { id: 'inv3', name: 'Craft Pilsner Keg', stock: 4, unit: 'kegs', min: 2 },
  { id: 'inv4', name: 'Mint Shisha Blend', stock: 22, unit: 'packs', min: 6 },
];

const INITIAL_MENU: DemoMenuItem[] = [
  {
    id: 'm1',
    name: 'Crispy Truffle Fries',
    description: 'Hand-cut fries tossed in white truffle oil, aged parmesan & herbs.',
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
    description: 'Double seared patty, aged cheddar, caramelized onions & brioche.',
    price: 380,
    veg: false,
    station: 'FOOD',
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

interface DemoRestaurantPageProps {
  onBackHome: () => void;
  onStartTrial: () => void;
}

export const DemoRestaurantPage: React.FC<DemoRestaurantPageProps> = ({
  onBackHome,
  onStartTrial,
}) => {
  const [activeTab, setActiveTab] = useState<SidebarTab>('overview');
  const [venueName, setVenueName] = useState('Dinely Demo Bistro');
  const [dayOpen, setDayOpen] = useState(true);
  const [tables, setTables] = useState<string[]>(INITIAL_TABLES);
  const [staff, setStaff] = useState(INITIAL_STAFF);
  const [inventory, setInventory] = useState(INITIAL_INVENTORY);
  const [menu, setMenu] = useState<DemoMenuItem[]>(INITIAL_MENU);
  const [cart, setCart] = useState<Record<string, number>>({ m1: 1 });
  const [orders, setOrders] = useState<DemoOrder[]>(INITIAL_ORDERS);
  const [requests, setRequests] = useState<ServiceRequest[]>(INITIAL_REQUESTS);

  const [selectedTable, setSelectedTable] = useState('Table 01');
  const [stationFilter, setStationFilter] = useState<StationType>('FOOD');
  const [dietFilter, setDietFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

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
    setDayOpen(true);
    setTables(INITIAL_TABLES);
    setStaff(INITIAL_STAFF);
    setInventory(INITIAL_INVENTORY);
    setMenu(INITIAL_MENU);
    setCart({ m1: 1 });
    setOrders(INITIAL_ORDERS);
    setRequests(INITIAL_REQUESTS);
    setSelectedTable('Table 01');
    notify('Demo restored to original state.');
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
    setCart({});
    notify(`Order ${newOrder.id} sent to Kitchen KDS, Bar & Owner OS!`);
  };

  const fireServiceRequest = (type: ServiceRequest['type']) => {
    setRequests((prev) => [
      { id: `req-${Date.now()}`, table: selectedTable, type, time: 'Just now', resolved: false },
      ...prev,
    ]);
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
    setMenu((prev) => [item, ...prev]);
    setNewDishName('');
    notify(`Added "${item.name}" — live in Customer QR!`);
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
    notify(`Added ${newStaffName.trim()}.`);
  };

  const paidOrders = orders.filter((o) => o.status === 'PAID');
  const activeOrders = orders.filter((o) => o.status !== 'PAID');
  const grossSales = paidOrders.reduce((s, o) => s + o.total, 0);
  const netSales = Math.round(grossSales / 1.05);
  const occupiedTables = new Set(activeOrders.map((o) => o.table)).size;

  const barSales = useMemo(
    () =>
      paidOrders.reduce(
        (s, o) => s + o.items.filter((i) => i.station === 'BAR').reduce((a, b) => a + b.price * b.qty, 0),
        0
      ),
    [paidOrders]
  );
  const foodSales = grossSales - barSales;
  const barTickets = orders.filter((o) => o.items.some((i) => i.station === 'BAR')).length;
  const foodTickets = orders.filter((o) => o.items.some((i) => i.station === 'FOOD')).length;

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
      {/* Authentic DINELY OWNER OS Sidebar */}
      <aside className="w-64 shrink-0 bg-[#0A0D14] border-r border-white/[0.08] hidden lg:flex flex-col justify-between">
        <div className="p-4 space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <button type="button" onClick={onBackHome} className="bg-transparent border-none cursor-pointer">
              <DinelyLogo size="sm" />
            </button>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-white/10 text-slate-300">
              DEMO OS
            </span>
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
                <div className="px-2 text-[10px] font-mono tracking-wider text-slate-500">
                  {sec.group}
                </div>
                {sec.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/[0.10] text-white border border-white/10'
                          : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      {item.pill && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${item.pillColor}`}>
                          {item.pill}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Demo Session Banner */}
        <header className="sticky top-0 z-30 bg-[#0A0D14]/90 backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              LIVE DEMO RESTAURANT • Resets automatically on exit
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('customer')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-amber-300 cursor-pointer"
            >
              Customer QR Menu
            </button>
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
        </header>

        {/* Mobile Quick Nav */}
        <div className="lg:hidden flex gap-2 overflow-x-auto px-4 py-2.5 border-b border-white/10 bg-[#0B0E16]">
          {[
            { id: 'overview' as SidebarTab, label: 'Overview' },
            { id: 'customer' as SidebarTab, label: 'Customer QR' },
            { id: 'kitchen' as SidebarTab, label: 'Kitchen KDS' },
            { id: 'waiter' as SidebarTab, label: 'Waiter OS' },
            { id: 'menu' as SidebarTab, label: 'Menu' },
            { id: 'floorplan' as SidebarTab, label: 'Tables' },
            { id: 'billing' as SidebarTab, label: 'Billing' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveTab(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                activeTab === m.id ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-sm shadow-2xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full space-y-6">
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono text-emerald-400">DINELY / {venueName.toUpperCase()} / DASHBOARD</div>
                <h1 className="text-2xl font-bold text-white mt-1">Executive Overview</h1>
                <p className="text-sm text-slate-400">
                  Live performance metrics, revenue analytics, and station status across your demo restaurant.
                </p>
              </div>

              {/* Hero Venue Banner (Matching Real OWNER OS) */}
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#10141F]">
                <img
                  src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80"
                  alt="Restaurant Ambience"
                  className="w-full h-40 object-cover opacity-40"
                />
                <div className="p-5 flex flex-wrap items-center justify-between gap-4 -mt-12 relative z-10">
                  <div className="flex items-center gap-4">
                    <img
                      src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80"
                      alt={venueName}
                      className="w-16 h-16 rounded-2xl object-cover border border-white/20 shadow-xl"
                    />
                    <div>
                      <h2 className="text-xl font-bold text-white">{venueName}</h2>
                      <p className="text-xs text-slate-300">Main Branch • Interactive Demo Session</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('customer')}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      Launch Customer QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('waiter')}
                      className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold text-xs cursor-pointer"
                    >
                      Launch Waiter OS
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('kitchen')}
                      className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold text-xs cursor-pointer"
                    >
                      Kitchen KDS
                    </button>
                  </div>
                </div>
              </div>

              {/* 6 Live KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10">
                  <div className="text-[10px] font-mono text-emerald-400">TODAY'S GROSS SALES</div>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">₹{grossSales}.00</div>
                </div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10">
                  <div className="text-[10px] font-mono text-slate-400">NET SALES</div>
                  <div className="text-2xl font-bold text-white mt-1">₹{netSales}.00</div>
                </div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10">
                  <div className="text-[10px] font-mono text-sky-400">ACTIVE ORDERS</div>
                  <div className="text-2xl font-bold text-sky-400 mt-1">{activeOrders.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10">
                  <div className="text-[10px] font-mono text-amber-400">SETTLED RECEIPTS</div>
                  <div className="text-2xl font-bold text-amber-400 mt-1">{paidOrders.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10">
                  <div className="text-[10px] font-mono text-purple-400">FLOOR OCCUPANCY</div>
                  <div className="text-2xl font-bold text-purple-400 mt-1">{occupiedTables} / {tables.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-[#10141F] border border-white/10">
                  <div className="text-[10px] font-mono text-slate-400">FULFILLED TODAY</div>
                  <div className="text-2xl font-bold text-white mt-1">{paidOrders.length}</div>
                </div>
              </div>

              {/* Bar & Beverage Analytics Card (Matching THE START Overview) */}
              <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-purple-300">
                    <Wine className="w-4 h-4" />
                    <span>Bar & Beverage Analytics</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    BAR ACTIVE
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    <div className="text-[10px] font-mono text-slate-400">BAR SALES</div>
                    <div className="text-xl font-bold text-amber-400 mt-1">₹{barSales}.00</div>
                    <div className="text-[11px] text-slate-500 mt-1">{barTickets} drink tickets</div>
                  </div>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    <div className="text-[10px] font-mono text-slate-400">KITCHEN FOOD SALES</div>
                    <div className="text-xl font-bold text-white mt-1">₹{foodSales}.00</div>
                    <div className="text-[11px] text-slate-500 mt-1">{foodTickets} food tickets</div>
                  </div>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    <div className="text-[10px] font-mono text-slate-400">DAY STATUS</div>
                    <div className={`text-xl font-bold mt-1 ${dayOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {dayOpen ? 'OPEN' : 'CLOSED'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">Demo Shift Active</div>
                  </div>
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    <div className="text-[10px] font-mono text-slate-400">COMPLETED</div>
                    <div className="text-xl font-bold text-sky-400 mt-1">{paidOrders.length}</div>
                    <div className="text-[11px] text-slate-500 mt-1">Delivered</div>
                  </div>
                </div>
              </div>

              {/* Bottom 2-Column Row: Recent Customer Orders & Table Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">Recent Customer Orders</h3>
                    <button type="button" onClick={() => setActiveTab('pos')} className="text-xs text-amber-400 hover:underline cursor-pointer bg-transparent border-none">
                      View All Orders →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {orders.slice(0, 3).map((o) => (
                      <div key={o.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-white">{o.id}</span> • <span className="text-slate-400">{o.table}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-emerald-300">{o.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#10141F] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">Table Alerts</h3>
                    <button type="button" onClick={() => setActiveTab('waiter')} className="text-xs text-emerald-400 hover:underline cursor-pointer bg-transparent border-none">
                      Open Waiter OS →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {requests.filter((r) => !r.resolved).length === 0 ? (
                      <p className="text-xs text-slate-400">No active table alerts.</p>
                    ) : (
                      requests.filter((r) => !r.resolved).map((r) => (
                        <div key={r.id} className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between text-xs">
                          <span className="text-amber-200 font-medium">{r.table} — {r.type.replace('_', ' ')}</span>
                          <span className="text-slate-400">{r.time}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMER QR */}
          {activeTab === 'customer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 p-6 rounded-2xl bg-[#10141F] border border-white/10 space-y-4">
                <h2 className="text-xl font-bold text-white">Customer QR Ordering Simulator</h2>
                <p className="text-sm text-slate-400">
                  Select a table, add items, and place a demo order. It routes straight to Kitchen KDS, Bar, Waiter OS, and Owner Analytics.
                </p>
                <div className="flex flex-wrap gap-2">
                  {tables.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTable(t)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${
                        selectedTable === t ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold' : 'bg-white/5 text-slate-300 border-white/10'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 flex justify-center">
                <div className="w-full max-w-[390px] rounded-[40px] p-2.5 bg-gradient-to-b from-slate-700 to-slate-900 border border-white/20 shadow-2xl">
                  <div className="rounded-[32px] bg-[#0B0E14] overflow-hidden border border-white/10 flex flex-col min-h-[640px]">
                    <div className="p-4 bg-gradient-to-b from-amber-500/15 to-transparent border-b border-white/10">
                      <div className="flex items-center justify-between text-xs font-mono text-slate-300 mb-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          ● {selectedTable}
                        </span>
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
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStationFilter(st)}
                            className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${stationFilter === st ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
                          >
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

          {/* KITCHEN / BAR / HOOKAH / POS / DELIVERY */}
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
                      <div className="text-xs text-slate-400 flex items-center gap-1 mb-3">
                        <Clock className="w-3.5 h-3.5" /> {order.createdAt} • <strong>{order.status}</strong>
                      </div>
                      <ul className="space-y-1.5 border-t border-white/10 pt-2">
                        {order.items.map((it, idx) => (
                          <li key={idx} className="flex justify-between text-sm">
                            <span>{it.qty}× {it.name}</span>
                            <span className="text-[11px] font-mono text-slate-400">{it.station}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex gap-2">
                      {order.status === 'NEW' && (
                        <button type="button" onClick={() => advanceOrderStatus(order.id, 'PREPARING')} className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer">Start Preparing</button>
                      )}
                      {order.status === 'PREPARING' && (
                        <button type="button" onClick={() => advanceOrderStatus(order.id, 'READY')} className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer">Mark Ready</button>
                      )}
                      {order.status === 'READY' && (
                        <button type="button" onClick={() => advanceOrderStatus(order.id, 'SERVED')} className="flex-1 py-2 rounded-xl bg-sky-500 text-slate-950 font-semibold text-xs cursor-pointer">Serve to Table</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WAITER TERMINAL */}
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
                {requests.filter((r) => !r.resolved).length === 0 ? (
                  <p className="text-sm text-slate-400">All customer requests handled.</p>
                ) : (
                  requests.filter((r) => !r.resolved).map((req) => (
                    <div key={req.id} className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-white">{req.table} — {req.type.replace('_', ' ')}</div>
                        <div className="text-xs text-slate-400">{req.time}</div>
                      </div>
                      <button type="button" onClick={() => resolveRequest(req.id)} className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer">Mark Handled</button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* FLOORPLAN & QR */}
          {activeTab === 'floorplan' && (
            <div className="space-y-5">
              <form onSubmit={handleAddTable} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                <input value={newTableName} onChange={(e) => setNewTableName(e.target.value)} placeholder={`New table name (e.g. Table ${String(tables.length + 1).padStart(2, '0')} or VIP 01)`} className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">+ Create Table & QR</button>
              </form>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {tables.map((t) => {
                  const busy = activeOrders.some((o) => o.table === t);
                  return (
                    <div key={t} className={`p-5 rounded-2xl border flex flex-col justify-between gap-3 ${busy ? 'bg-amber-500/10 border-amber-500/40' : 'bg-[#10141F] border-white/10'}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{t}</span>
                        <QrCode className="w-4 h-4 text-slate-400" />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-mono ${busy ? 'text-amber-300' : 'text-emerald-400'}`}>{busy ? '● OCCUPIED' : '● AVAILABLE'}</span>
                        {tables.length > 1 && (
                          <button type="button" onClick={() => deleteTable(t)} aria-label={`Delete ${t}`} className="p-1 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MENU & PRICING */}
          {activeTab === 'menu' && (
            <div className="space-y-5">
              <form onSubmit={handleAddDemoDish} className="p-4 rounded-2xl bg-[#10141F] border border-white/10 flex flex-wrap gap-3 items-center">
                <input value={newDishName} onChange={(e) => setNewDishName(e.target.value)} placeholder="New dish name (e.g. Paneer Tikka)" className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <select value={newDishStation} onChange={(e) => setNewDishStation(e.target.value as StationType)} className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white outline-none">
                  <option value="FOOD">Food</option>
                  <option value="BAR">Bar 21+</option>
                  <option value="HOOKAH">Hookah</option>
                </select>
                <button type="button" onClick={() => setNewDishVeg(!newDishVeg)} className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-mono text-slate-200 cursor-pointer">
                  {newDishVeg ? '● VEG' : '● NON-VEG'}
                </button>
                <input value={newDishPrice} onChange={(e) => setNewDishPrice(e.target.value)} placeholder="Price" className="w-24 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer">+ Add Dish Live</button>
              </form>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {menu.map((m) => (
                  <div key={m.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-white">{m.name}</div>
                      <div className="text-xs text-slate-400">{m.station} • ₹{m.price}.00 • {m.veg ? 'Veg' : 'Non-Veg'}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setMenu((p) => p.map((x) => (x.id === m.id ? { ...x, available: !x.available } : x)))} className={`px-3 py-1 rounded-full text-xs font-mono cursor-pointer ${m.available ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                        {m.available ? 'AVAILABLE' : 'HIDDEN'}
                      </button>
                      <button type="button" onClick={() => setMenu((p) => p.filter((x) => x.id !== m.id))} className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STAFF & SHIFTS */}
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
                    <div>
                      <div className="font-semibold text-white">{s.name}</div>
                      <div className="text-xs text-slate-400">{s.terminal}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-emerald-500/15 text-emerald-300">{s.role}</span>
                      <button type="button" onClick={() => setStaff((p) => p.filter((x) => x.id !== s.id))} className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* INVENTORY */}
          {activeTab === 'inventory' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inventory.map((inv) => (
                <div key={inv.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-white">{inv.name}</div>
                    <div className="text-xs text-slate-400">Min alert: {inv.min} {inv.unit}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setInventory((p) => p.map((x) => (x.id === inv.id ? { ...x, stock: Math.max(0, x.stock - 1) } : x)))} className="px-2.5 py-1 rounded bg-white/10 cursor-pointer">-</button>
                    <span className="font-mono text-sm font-bold text-amber-400 w-16 text-center">{inv.stock} {inv.unit}</span>
                    <button type="button" onClick={() => setInventory((p) => p.map((x) => (x.id === inv.id ? { ...x, stock: x.stock + 1 } : x)))} className="px-2.5 py-1 rounded bg-white/10 cursor-pointer">+</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* BILLING */}
          {activeTab === 'billing' && (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.id} className="p-4 rounded-xl bg-[#10141F] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-white">{order.id} • {order.table}</div>
                    <div className="text-xs text-slate-400">Total: ₹{order.total}.00 • Status: {order.status}</div>
                  </div>
                  {order.status !== 'PAID' ? (
                    <button type="button" onClick={() => advanceOrderStatus(order.id, 'PAID')} className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer">Settle & Mark Paid</button>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/20 text-emerald-300">✓ SETTLED</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* DAY MANAGEMENT */}
          {activeTab === 'day' && (
            <div className="p-6 rounded-2xl bg-[#10141F] border border-white/10 max-w-xl space-y-4">
              <h2 className="text-xl font-bold text-white">Day Management</h2>
              <p className="text-sm text-slate-400">Current business day status: <strong className="text-white">{dayOpen ? 'OPEN' : 'CLOSED'}</strong></p>
              <button type="button" onClick={() => setDayOpen(!dayOpen)} className={`px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${dayOpen ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-slate-950'}`}>
                {dayOpen ? 'Close Business Day' : 'Open Business Day'}
              </button>
            </div>
          )}

          {/* BRANDING & SETUP */}
          {(activeTab === 'branding' || activeTab === 'setup') && (
            <div className="p-6 rounded-2xl bg-[#10141F] border border-white/10 max-w-xl space-y-4">
              <h2 className="text-xl font-bold text-white">Branding & Sandbox Settings</h2>
              <p className="text-xs text-slate-400">All edits are session-only and reset automatically when you exit, refresh, or click Reset Demo.</p>
              <input value={venueName} onChange={(e) => setVenueName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none" />
              <button type="button" onClick={resetDemo} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 text-sm font-semibold text-white cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Restore Original Demo
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
