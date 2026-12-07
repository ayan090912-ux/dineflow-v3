import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChefHat,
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
  resetDemoEnvironment,
  restoreDemoEnvironment,
  syncDemoStateFromStorage,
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
const CartCustomerApp = lazy(() =>
  import('../cart/CartCustomerApp').then((m) => ({ default: m.CartCustomerApp }))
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
      'Complete multi-station OS with 10 QR tables, Indian & bistro menu builder, Kitchen KDS, Waiter Terminal, Bar station, and billing.',
    badge: 'FULL-SERVICE DINING',
    accent: 'hover:border-amber-400/35',
    icon: <Store className="w-5 h-5 text-amber-300" />,
    highlights: [
      'Owner OS & Floorplan',
      '10 Live QR Tables',
      'Kitchen KDS',
      'Waiter OS',
    ],
  },
  {
    id: 'FOOD_CART',
    title: 'Food Cart OS',
    subtitle: 'Street Food, QSR & Token Counter',
    description:
      'High-speed counter OS with instant walk-up QR ordering, live token queue, quick POS billing, and one-tap menu stock sync.',
    badge: 'QSR & COUNTER',
    accent: 'hover:border-emerald-400/35',
    icon: <Truck className="w-5 h-5 text-emerald-300" />,
    highlights: [
      'Cart Terminal',
      'Counter QR Menu',
      'Live Token Queue',
      'Quick POS',
    ],
  },
];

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
      setSessionKey((k) => k + 1);
      setResetNotice(null);
    },
    [customerTable, syncDemoUrl]
  );

  const switchView = useCallback(
    (view: DemoView) => {
      if (selectedPreset) {
        syncDemoStateFromStorage(selectedPreset);
      }
      syncDemoUrl(selectedPreset, view, demoRestaurant?.id, customerTable);
      setActiveView(view);
    },
    [selectedPreset, demoRestaurant?.id, customerTable, syncDemoUrl]
  );

  const handleResetDemo = useCallback(
    (reason?: string) => {
      if (!selectedPreset) return;
      const seeded = resetDemoEnvironment(selectedPreset);
      setDemoRestaurant(seeded);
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

  // Keep demo state synced across browser tabs (e.g. scanning QR in a new tab)
  useEffect(() => {
    if (!selectedPreset) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === `dinely_demo_state_${selectedPreset}`) {
        syncDemoStateFromStorage(selectedPreset);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [selectedPreset]);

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
      <div className="min-h-screen bg-[#07080C] text-white flex flex-col relative overflow-hidden">
        {/* Subtle ambient depth for glassmorphism refraction */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-amber-500/[0.06] blur-[140px]" />
          <div className="absolute bottom-[-160px] right-[12%] w-[520px] h-[360px] rounded-full bg-emerald-500/[0.05] blur-[130px]" />
        </div>

        {/* Frosted glass top bar */}
        <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#090B10]/65 backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  restoreDemoEnvironment();
                  if (onBack) onBack();
                  else onNavigate?.('/');
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <div className="h-4 w-px bg-white/10" />
              <DinelyLogo size="sm" />
            </div>

            <button
              onClick={() => {
                if (onCreateRestaurant) onCreateRestaurant();
                else onNavigate?.('/signup');
              }}
              className="group inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.1] hover:bg-white/[0.16] backdrop-blur-xl border border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] text-white font-medium text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span>Create your restaurant</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </header>

        {/* Picker Hero & Bento Glass Cards */}
        <main className="relative z-10 flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full px-5 sm:px-8 py-14">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-amber-300/85 mb-3">
              Interactive Production Sandbox
            </p>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white mb-4 leading-[1.12]">
              Experience Dinely OS live
            </h1>
            <p className="text-[15px] sm:text-base text-white/60 leading-relaxed">
              Launch a full replica of our operating system. Edit menus, create QR tables, and
              place test orders straight to Kitchen &amp; Waiter terminals.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                className={`group cursor-pointer rounded-3xl border border-white/[0.11] ${option.accent} bg-white/[0.035] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.1)] p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40`}
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-11 h-11 rounded-2xl bg-white/[0.06] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-center">
                      {option.icon}
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-medium tracking-wider bg-white/[0.06] border border-white/[0.1] text-white/70">
                      {option.badge}
                    </span>
                  </div>

                  <h2 className="text-xl font-semibold tracking-tight text-white mb-1">
                    {option.title}
                  </h2>
                  <p className="text-xs font-medium text-white/50 mb-3.5">{option.subtitle}</p>
                  <p className="text-sm text-white/70 leading-relaxed mb-6">
                    {option.description}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-7">
                    {option.highlights.map((item) => (
                      <span
                        key={item}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.04] border border-white/[0.08] text-white/75"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-[13px] font-medium text-white/90 group-hover:text-white transition-colors">
                  <span>Launch {option.title}</span>
                  <span className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center group-hover:bg-white/[0.14] transition-colors">
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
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

          {activeView === 'customer' && selectedPreset === 'FOOD_CART' && (
            <div className="bg-[#090A0F] min-h-screen">
              <div className="max-w-md mx-auto py-4 px-3">
                <div className="mb-3 flex items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                  <button
                    onClick={() => switchView('owner')}
                    className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-white transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to OS</span>
                  </button>
                  <span className="text-xs font-medium text-emerald-300">Counter QR Menu</span>
                </div>
                <div className="rounded-3xl overflow-hidden border border-white/15 shadow-2xl">
                  <CartCustomerApp business={demoRestaurant} />
                </div>
              </div>
            </div>
          )}

          {activeView === 'customer' && selectedPreset !== 'FOOD_CART' && (
            <div className="bg-[#090A0F] min-h-[calc(100vh-52px)]">
              <div className="max-w-md mx-auto py-4 px-3">
                <div className="mb-3 flex items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                  <button
                    onClick={() => switchView('owner')}
                    className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-white transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to OS</span>
                  </button>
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
                  <CustomerApp key={customerTable} tableNumber={customerTable} restaurantId={demoRestaurant.id} restaurant={demoRestaurant} />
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

      {activeView === 'owner' && (
        <a
          href={`https://wa.me/917596961619?text=${encodeURIComponent('Hi, I am testing the Dinely Demo OS and would like more details or help.')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 backdrop-blur-2xl border border-emerald-400/35 shadow-[0_12px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.18)] text-emerald-100 text-xs font-semibold transition-all hover:scale-[1.02]"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Need Help? WhatsApp Us</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
};

export default DemoRestaurantPage;
