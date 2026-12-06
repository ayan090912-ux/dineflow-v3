import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChefHat,
  Clock,
  Layers,
  Monitor,
  QrCode,
  RotateCcw,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  Users,
  Wine,
} from 'lucide-react';
import { DinelyLogo } from '../../packages/ui';
import { api } from '../../packages/api/client';
import { Restaurant } from '../../packages/types';
import {
  DemoPresetType,
  installDemoEnvironment,
  restoreDemoEnvironment,
} from './demoApiMock';

const RestaurantApp = lazy(() =>
  import('../restaurant/RestaurantApp').then((m) => ({ default: m.RestaurantApp }))
);
const CartApp = lazy(() =>
  import('../cart/CartApp').then((m) => ({ default: m.CartApp }))
);
const BarApp = lazy(() =>
  import('../bar/BarApp').then((m) => ({ default: m.BarApp }))
);
const CustomerApp = lazy(() =>
  import('../customer/CustomerApp').then((m) => ({ default: m.CustomerApp }))
);
const KitchenETADashboard = lazy(() =>
  import('../restaurant/KitchenETADashboard').then((m) => ({
    default: m.KitchenETADashboard,
  }))
);
const WaiterTerminalOS = lazy(() =>
  import('../waiter/WaiterTerminalOS').then((m) => ({
    default: m.WaiterTerminalOS,
  }))
);

type DemoView = 'owner' | 'customer' | 'kitchen' | 'waiter';

const INACTIVITY_RESET_SECONDS = 300; // 5 minutes

interface DemoRestaurantPageProps {
  onBack?: () => void;
  onCreateRestaurant?: () => void;
  onNavigate?: (path: string) => void;
}

const VENUE_OPTIONS: Array<{
  id: DemoPresetType;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  accent: string;
  icon: React.ReactNode;
  highlights: string[];
}> = [
  {
    id: 'RESTAURANT',
    title: 'Restaurant OS',
    subtitle: 'Full-Service Dining, Kitchen & Floor',
    description:
      'Experience the complete multi-station Dinely Restaurant OS: live floorplan & QR tables, menu builder, Kitchen KDS, Waiter Terminal OS, Bar & Hookah stations, and billing.',
    badge: 'MOST POPULAR',
    accent: 'from-amber-500/20 to-orange-500/5 border-amber-500/30',
    icon: <Store className="w-6 h-6 text-amber-400" />,
    highlights: [
      'Owner OS + Floorplan & QR Tables',
      'Live Customer QR Menu Ordering',
      'Kitchen KDS & Waiter Terminal OS',
    ],
  },
  {
    id: 'FOOD_CART',
    title: 'Food Cart OS',
    subtitle: 'Street Food, QSR & Token Counter',
    description:
      'Built for fast-moving food carts and quick-service counters: instant QR walk-up menu, live token queue, quick POS billing, and one-tap menu availability toggles.',
    badge: 'FAST QSR',
    accent: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30',
    icon: <Truck className="w-6 h-6 text-emerald-400" />,
    highlights: [
      'Cart Terminal & Live Order Queue',
      'Instant Walk-up QR Ordering',
      'Menu, Pricing & Day Settlement',
    ],
  },
  {
    id: 'BAR',
    title: 'Bar & Lounge OS',
    subtitle: 'Craft Cocktails, Taps & Bottle Stock',
    description:
      'Tailored for bars, pubs, and lounges: dedicated Bar Terminal, drink & spirit catalog, bottle/keg inventory tracking, and age-verified QR table ordering.',
    badge: 'NIGHTLIFE',
    accent: 'from-purple-500/20 to-fuchsia-500/5 border-purple-500/30',
    icon: <Wine className="w-6 h-6 text-purple-400" />,
    highlights: [
      'Bar Terminal & Drink Ticket Queue',
      'Bottle & Draught Stock Control',
      '21+ Verified Customer QR Menu',
    ],
  },
];

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const DemoRestaurantPage: React.FC<DemoRestaurantPageProps> = ({
  onBack,
  onCreateRestaurant,
  onNavigate,
}) => {
  const initialParams = useRef<{
    preset: DemoPresetType | null;
    view: DemoView;
    table: string;
  } | null>(null);

  if (!initialParams.current) {
    const sp =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    const rawPreset = sp.get('preset')?.toUpperCase();
    const validPreset: DemoPresetType | null =
      rawPreset === 'RESTAURANT' || rawPreset === 'FOOD_CART' || rawPreset === 'BAR'
        ? rawPreset
        : null;
    const rawView = sp.get('view')?.toLowerCase();
    const validView: DemoView =
      rawView === 'customer' || rawView === 'kitchen' || rawView === 'waiter'
        ? rawView
        : 'owner';
    const rawTable = sp.get('table') || 'Table 01';
    initialParams.current = {
      preset: validPreset,
      view: validView,
      table: rawTable,
    };
  }

  const [selectedPreset, setSelectedPreset] = useState<DemoPresetType | null>(
    initialParams.current.preset
  );
  const [demoRestaurant, setDemoRestaurant] = useState<Restaurant | null>(() => {
    if (initialParams.current?.preset) {
      return installDemoEnvironment(initialParams.current.preset);
    }
    return null;
  });
  const [activeView, setActiveView] = useState<DemoView>(
    initialParams.current.view
  );
  const [customerTable, setCustomerTable] = useState<string>(
    initialParams.current.table
  );
  const [sessionKey, setSessionKey] = useState<number>(1);
  const [secondsLeft, setSecondsLeft] = useState<number>(
    INACTIVITY_RESET_SECONDS
  );
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const syncDemoUrl = useCallback(
    (preset: DemoPresetType | null, view: DemoView, restId?: string, table?: string) => {
      if (typeof window === 'undefined') return;
      if (!preset) {
        window.history.replaceState(null, '', '/demo');
        return;
      }
      const sp = new URLSearchParams();
      sp.set('preset', preset);
      sp.set('view', view);
      if (restId) sp.set('restaurant', restId);
      if (view === 'customer' && table) sp.set('table', table);
      window.history.replaceState(null, '', `/demo?${sp.toString()}`);
    },
    []
  );

  // Restore original fetch & API state when leaving /demo
  useEffect(() => {
    return () => {
      restoreDemoEnvironment();
    };
  }, []);

  const launchPreset = useCallback(
    (preset: DemoPresetType, view: DemoView = 'owner') => {
      const seeded = installDemoEnvironment(preset);
      syncDemoUrl(preset, view, seeded.id, customerTable);
      setSelectedPreset(preset);
      setDemoRestaurant(seeded);
      setActiveView(view);
      setSecondsLeft(INACTIVITY_RESET_SECONDS);
      setSessionKey((k) => k + 1);
      setResetNotice(null);
    },
    [customerTable, syncDemoUrl]
  );

  const switchView = useCallback(
    (view: DemoView) => {
      syncDemoUrl(selectedPreset, view, demoRestaurant?.id, customerTable);
      setActiveView(view);
    },
    [selectedPreset, demoRestaurant?.id, customerTable, syncDemoUrl]
  );

  const handleResetDemo = useCallback(
    (reason?: string) => {
      if (!selectedPreset) return;
      const seeded = installDemoEnvironment(selectedPreset);
      setDemoRestaurant(seeded);
      setSecondsLeft(INACTIVITY_RESET_SECONDS);
      setSessionKey((k) => k + 1);
      if (reason) {
        setResetNotice(reason);
        setTimeout(() => setResetNotice(null), 4000);
      }
    },
    [selectedPreset]
  );

  const handleSwitchVenue = useCallback(() => {
    restoreDemoEnvironment();
    syncDemoUrl(null, 'owner');
    setSelectedPreset(null);
    setDemoRestaurant(null);
    setActiveView('owner');
  }, [syncDemoUrl]);

  // 5-minute inactivity auto-reset timer
  useEffect(() => {
    if (!selectedPreset) return;

    let lastActivity = Date.now();
    const bumpActivity = () => {
      lastActivity = Date.now();
      setSecondsLeft(INACTIVITY_RESET_SECONDS);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivity) / 1000);
      const remaining = Math.max(0, INACTIVITY_RESET_SECONDS - elapsed);
      setSecondsLeft(remaining);
      if (remaining === 0) {
        lastActivity = Date.now();
        handleResetDemo('Demo automatically reset to default state after 5 minutes of inactivity.');
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      clearInterval(interval);
    };
  }, [selectedPreset, handleResetDemo]);

  const handleInternalNavigate = useCallback(
    (path: string) => {
      const p = path.toLowerCase();
      if (p.includes('customer') || p.includes('menu/')) {
        switchView('customer');
        return;
      }
      if (p.includes('kitchen')) {
        switchView('kitchen');
        return;
      }
      if (p.includes('waiter')) {
        switchView('waiter');
        return;
      }
      if (p.includes('signup') || p.includes('create')) {
        restoreDemoEnvironment();
        if (onCreateRestaurant) onCreateRestaurant();
        else onNavigate?.('/signup');
        return;
      }
      if (p === '/' || p === '/home') {
        restoreDemoEnvironment();
        if (onBack) onBack();
        else onNavigate?.('/');
      }
    },
    [onBack, onCreateRestaurant, onNavigate]
  );

  // ── 1. Venue Type Picker Screen ─────────────────────────────────────────────
  if (!selectedPreset || !demoRestaurant) {
    return (
      <div className="min-h-screen bg-[#090A0F] text-white flex flex-col">
        {/* Top bar */}
        <header className="border-b border-white/10 bg-[#0D0F17]/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  restoreDemoEnvironment();
                  if (onBack) onBack();
                  else onNavigate?.('/');
                }}
                className="inline-flex items-center gap-2 text-sm text-white/70 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <div className="h-5 w-px bg-white/10" />
              <DinelyLogo size="sm" />
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Sparkles className="w-3 h-3" />
                LIVE OS SANDBOX
              </span>
            </div>

            <button
              onClick={() => {
                if (onCreateRestaurant) onCreateRestaurant();
                else onNavigate?.('/signup');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm transition-colors"
            >
              Create Your Restaurant
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Picker Hero & Cards */}
        <main className="flex-1 flex flex-col justify-center max-w-6xl mx-auto w-full px-4 sm:px-6 py-12">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-amber-300 mb-4">
              <Monitor className="w-3.5 h-3.5" />
              Exact Production OS • No Sign-Up Required
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight mb-4">
              Choose the Dinely OS you want to test
            </h1>
            <p className="text-base sm:text-lg text-white/65">
              Launch a live, isolated replica of our actual platform. Add menu items, create or
              delete tables &amp; QR codes, scan to place real orders, and watch them hit Kitchen &amp;
              Waiter terminals. Everything resets automatically after 5 minutes of inactivity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {VENUE_OPTIONS.map((option) => (
              <div
                key={option.id}
                onClick={() => launchPreset(option.id, 'owner')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    launchPreset(option.id, 'owner');
                  }
                }}
                className={`group cursor-pointer rounded-2xl border bg-gradient-to-b ${option.accent} p-6 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-black/50`}
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                      {option.icon}
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider bg-white/10 text-white/90">
                      {option.badge}
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-white mb-1">{option.title}</h2>
                  <p className="text-xs font-medium text-white/60 mb-3">{option.subtitle}</p>
                  <p className="text-sm text-white/75 leading-relaxed mb-5">
                    {option.description}
                  </p>

                  <ul className="space-y-2 mb-6">
                    {option.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2 text-xs text-white/80"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between text-sm font-semibold text-white group-hover:text-amber-300 transition-colors">
                  <span>Launch {option.title}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // ── 2. Active Real OS / Terminal Sandbox ────────────────────────────────────
  const venueLabel =
    selectedPreset === 'FOOD_CART'
      ? 'Food Cart OS'
      : selectedPreset === 'BAR'
      ? 'Bar & Lounge OS'
      : 'Restaurant OS';

  return (
    <div className="min-h-screen flex flex-col bg-[#090A0F]">
      {/* Slim Demo Control Banner */}
      <div className="sticky top-0 z-[70] bg-[#0B0D14]/95 backdrop-blur-md border-b border-amber-500/25 px-3 sm:px-5 py-2">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Left: Sandbox status + countdown */}
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              {venueLabel}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white/5 text-white/75 border border-white/10">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Auto-reset in {formatCountdown(secondsLeft)}
            </span>
          </div>

          {/* Center: Switch between Owner OS, Customer QR, Kitchen KDS, Waiter OS */}
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10 overflow-x-auto">
            <button
              onClick={() => switchView('owner')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeView === 'owner'
                  ? 'bg-amber-500 text-black'
                  : 'text-white/75 hover:text-white hover:bg-white/5'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Owner OS
            </button>
            <button
              onClick={() => switchView('customer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeView === 'customer'
                  ? 'bg-amber-500 text-black'
                  : 'text-white/75 hover:text-white hover:bg-white/5'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Customer QR
            </button>
            {selectedPreset === 'RESTAURANT' && (
              <>
                <button
                  onClick={() => switchView('kitchen')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeView === 'kitchen'
                      ? 'bg-amber-500 text-black'
                      : 'text-white/75 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <ChefHat className="w-3.5 h-3.5" />
                  Kitchen KDS
                </button>
                <button
                  onClick={() => switchView('waiter')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeView === 'waiter'
                      ? 'bg-amber-500 text-black'
                      : 'text-white/75 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Waiter OS
                </button>
              </>
            )}
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleSwitchVenue}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 transition-colors"
            >
              Switch Venue
            </button>
            <button
              onClick={() => handleResetDemo('Demo restored to initial state.')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-white/85 border border-white/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
            <button
              onClick={() => {
                restoreDemoEnvironment();
                if (onCreateRestaurant) onCreateRestaurant();
                else onNavigate?.('/signup');
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-black transition-colors"
            >
              Create Restaurant
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {resetNotice && (
        <div className="bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-200 text-xs text-center py-1.5 px-4">
          {resetNotice}
        </div>
      )}

      {/* Real OS / Terminal Viewport */}
      <div className="flex-1 relative" key={`${selectedPreset}-${sessionKey}`}>
        <Suspense
          fallback={
            <div className="min-h-[80vh] flex flex-col items-center justify-center bg-[#090A0F] text-white/70 gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
              <span className="text-sm font-medium">Loading {venueLabel}...</span>
            </div>
          }
        >
          {activeView === 'owner' && selectedPreset === 'RESTAURANT' && (
            <RestaurantApp
              activeRestaurant={demoRestaurant}
              onLogout={handleSwitchVenue}
              onNavigate={handleInternalNavigate}
            />
          )}

          {activeView === 'owner' && selectedPreset === 'FOOD_CART' && (
            <CartApp
              business={demoRestaurant}
              onLogout={handleSwitchVenue}
              onNavigate={handleInternalNavigate}
            />
          )}

          {activeView === 'owner' && selectedPreset === 'BAR' && (
            <BarApp
              business={demoRestaurant}
              onLogout={handleSwitchVenue}
              onNavigate={handleInternalNavigate}
            />
          )}

          {activeView === 'customer' && (
            <div className="bg-[#090A0F] min-h-[calc(100vh-52px)]">
              <div className="max-w-md mx-auto py-4 px-3">
                <div className="mb-3 flex items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                  <div className="flex items-center gap-2 text-xs text-white/75">
                    <Smartphone className="w-4 h-4 text-amber-400" />
                    <span>Customer QR View</span>
                  </div>
                  <select
                    value={customerTable}
                    onChange={(e) => {
                      const nextTable = e.target.value;
                      syncDemoUrl(selectedPreset, 'customer', demoRestaurant?.id, nextTable);
                      setCustomerTable(nextTable);
                    }}
                    className="bg-[#121521] text-white text-xs rounded-lg px-2.5 py-1 border border-white/15 focus:outline-none"
                  >
                    {(api.tables && api.tables.length > 0
                      ? api.tables.map((t: any) => t.name || `Table ${t.tableNumber}`)
                      : ['Table 01', 'Table 02', 'Table 03', 'Table 04', 'Table 05', 'Table 06', 'Table 07', 'Table 08', 'Table 09', 'Table 10']
                    ).map((tblName: string) => (
                      <option key={tblName} value={tblName}>
                        {tblName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rounded-3xl overflow-hidden border border-white/15 shadow-2xl">
                  <CustomerApp key={customerTable} tableNumber={customerTable} />
                </div>
              </div>
            </div>
          )}

          {activeView === 'kitchen' && (
            <KitchenETADashboard
              restaurant={demoRestaurant}
              activeRole="KITCHEN"
              onLogout={() => setActiveView('owner')}
            />
          )}

          {activeView === 'waiter' && (
            <WaiterTerminalOS
              restaurant={demoRestaurant}
              onLogout={() => setActiveView('owner')}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
};

export default DemoRestaurantPage;
