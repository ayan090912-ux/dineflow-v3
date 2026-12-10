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
  LogOut,
  UserCheck,
} from 'lucide-react';
import { DinelyLogo } from '../../packages/ui';
import { api } from '../../packages/api/client';
import { getApiBaseUrl } from '../../packages/api/core/helpers';
import { realtimeBus } from '../../packages/api/realtime';
import { Restaurant } from '../../packages/types';
import { signInWithGoogle } from '../../packages/auth/firebase';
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

const DEMO_SESSION_STORAGE_KEY = 'dinely_demo_session_id';
const DEMO_GUEST_NAME_KEY = 'dinely_demo_guest_name';
const DEMO_VISITOR_STORAGE_KEY = 'dinely_demo_visitor';

interface DemoVisitorProfile {
  name: string;
  email?: string | null;
  phone?: string | null;
  restaurantName?: string | null;
  authProvider: string;
  loggedInAt: string;
}

function generateFreshDemoSessionId(): string {
  return (
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  ).toLowerCase();
}

function resolveDemoSessionId(urlSession?: string | null): string {
  const clean = (val?: string | null) => (val || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16);
  const fromUrl = clean(urlSession);
  if (fromUrl.length >= 4) {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, fromUrl);
      } catch {}
    }
    return fromUrl;
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = clean(sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY));
      if (stored.length >= 4) return stored;
    } catch {}
    const generated = generateFreshDemoSessionId();
    try {
      sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, generated);
    } catch {}
    return generated;
  }
  return '01';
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
    sessionId: string;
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
    const sessionId = resolveDemoSessionId(sp.get('session'));
    initialParams.current = {
      preset: validPreset,
      view: validView,
      table: rawTable,
      sessionId,
    };
  }

  const [demoSessionId, setDemoSessionId] = useState<string>(initialParams.current.sessionId);
  const [demoGuestName, setDemoGuestName] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return sessionStorage.getItem(DEMO_GUEST_NAME_KEY) || '';
    } catch {
      return '';
    }
  });

  const [selectedPreset, setSelectedPreset] = useState<DemoPresetType | null>(
    initialParams.current.preset
  );
  const [demoRestaurant, setDemoRestaurant] = useState<Restaurant | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(Boolean(initialParams.current.preset));
  const [demoNextResetAt, setDemoNextResetAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(600);
  const [activeView, setActiveView] = useState<DemoView>(
    initialParams.current.view
  );
  const [customerTable, setCustomerTable] = useState<string>(
    initialParams.current.table
  );
  const [sessionKey, setSessionKey] = useState<number>(1);
  const [demoVisitor, setDemoVisitor] = useState<DemoVisitorProfile | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem(DEMO_VISITOR_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loginName, setLoginName] = useState<string>(() => demoGuestName || '');
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPhone, setLoginPhone] = useState<string>('');
  const [loginRestaurantName, setLoginRestaurantName] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  const bootstrapBackendDemo = useCallback(async (preset: DemoPresetType, forceReset = false): Promise<Restaurant> => {
    try {
      const apiBase = getApiBaseUrl();
      const guestQs = demoGuestName.trim() ? `&guest_name=${encodeURIComponent(demoGuestName.trim())}` : '';
      const qs = `preset=${encodeURIComponent(preset)}&session=${encodeURIComponent(demoSessionId)}${guestQs}`;
      const endpoint = forceReset
        ? `${apiBase}/demo/reset?${qs}`
        : `${apiBase}/demo/bootstrap?${qs}`;
      const res = await fetch(endpoint, { method: forceReset ? 'POST' : 'GET' });
      if (res.ok) {
        const data = await res.json();
        restoreDemoEnvironment();
        if (typeof window !== 'undefined') {
          (window as any).__DINELY_DEMO_MOCK__ = false;
          if (data.demoToken) {
            sessionStorage.setItem('dinely_demo_token', data.demoToken);
          }
        }
        const rest: Restaurant = data.restaurant;
        api.restaurants = [rest];
        if (data.demoOwnerUser) {
          api.currentUsersByScope.OWNER = data.demoOwnerUser;
          api.currentUsersByScope.STAFF = data.demoOwnerUser;
        }
        api.invalidateQueryCache();
        if (data.demoNextResetAt) {
          const nextMs = new Date(data.demoNextResetAt).getTime();
          setDemoNextResetAt(nextMs);
          setRemainingSeconds(Math.max(0, Math.floor((nextMs - Date.now()) / 1000)));
        }
        realtimeBus.connect(rest.id, 'OWNER', undefined, data.demoToken);
        return rest;
      }
    } catch (err) {
      console.warn('[Demo] Backend bootstrap unavailable, using local fallback:', err);
    }
    if (typeof window !== 'undefined') {
      (window as any).__DINELY_DEMO_MOCK__ = true;
    }
    const localRest = forceReset ? resetDemoEnvironment(preset) : installDemoEnvironment(preset);
    setDemoNextResetAt(Date.now() + 600 * 1000);
    setRemainingSeconds(600);
    return localRest;
  }, [demoSessionId, demoGuestName]);

  const [resetNotice, setResetNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!initialParams.current.preset) return;
    if (!demoVisitor && initialParams.current.view !== 'customer') {
      setIsBootstrapping(false);
      return;
    }
    let cancelled = false;
    setIsBootstrapping(true);
    bootstrapBackendDemo(initialParams.current.preset).then((rest) => {
      if (cancelled) return;
      setDemoRestaurant(rest);
      setIsBootstrapping(false);
    });
    return () => {
      cancelled = true;
    };
  }, [bootstrapBackendDemo, demoVisitor]);

  useEffect(() => {
    if (!selectedPreset || !demoNextResetAt) return;
    const interval = setInterval(() => {
      const secs = Math.max(0, Math.floor((demoNextResetAt - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0) {
        bootstrapBackendDemo(selectedPreset, false).then((rest) => {
          setDemoRestaurant(rest);
          setSessionKey((k) => k + 1);
          setResetNotice('10-minute demo session reset back to clean state.');
          setTimeout(() => setResetNotice(null), 4000);
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [selectedPreset, demoNextResetAt, bootstrapBackendDemo]);

  useEffect(() => {
    if (!selectedPreset) return;
    const unsub = realtimeBus.subscribe((event: any) => {
      if (event.type === 'DemoReset') {
        bootstrapBackendDemo(selectedPreset, false).then((rest) => {
          setDemoRestaurant(rest);
          setSessionKey((k) => k + 1);
          setResetNotice('Demo restaurant reset back to clean state.');
          setTimeout(() => setResetNotice(null), 4000);
        });
      }
    });
    return () => unsub();
  }, [selectedPreset, bootstrapBackendDemo]);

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
      sp.set('session', demoSessionId);
      if (restId) sp.set('restaurant', restId);
      if (view === 'customer' && table) sp.set('table', table);
      window.history.replaceState(null, '', `/demo?${sp.toString()}`);
    },
    [demoSessionId]
  );

  // Restore original fetch & API state when leaving /demo
  useEffect(() => {
    return () => {
      restoreDemoEnvironment();
    };
  }, []);

  const launchPreset = useCallback(
    async (preset: DemoPresetType, view: DemoView = 'owner') => {
      setIsBootstrapping(true);
      setSelectedPreset(preset);
      setActiveView(view);
      const seeded = await bootstrapBackendDemo(preset, false);
      syncDemoUrl(preset, view, seeded.id, customerTable);
      setDemoRestaurant(seeded);
      setIsBootstrapping(false);
      setSessionKey((k) => k + 1);
      setResetNotice(null);
    },
    [customerTable, syncDemoUrl, bootstrapBackendDemo]
  );

  const switchView = useCallback(
    (view: DemoView) => {
      if (selectedPreset && (window as any).__DINELY_DEMO_MOCK__) {
        syncDemoStateFromStorage(selectedPreset);
      }
      syncDemoUrl(selectedPreset, view, demoRestaurant?.id, customerTable);
      setActiveView(view);
    },
    [selectedPreset, demoRestaurant?.id, customerTable, syncDemoUrl]
  );

  const handleResetDemo = useCallback(
    async (reason?: string) => {
      if (!selectedPreset) return;
      const seeded = await bootstrapBackendDemo(selectedPreset, true);
      setDemoRestaurant(seeded);
      setSessionKey((k) => k + 1);
      if (reason) {
        setResetNotice(reason);
        setTimeout(() => setResetNotice(null), 4000);
      }
    },
    [selectedPreset, bootstrapBackendDemo]
  );

  const handleSwitchVenue = useCallback(() => {
    restoreDemoEnvironment();
    syncDemoUrl(null, 'owner');
    setSelectedPreset(null);
    setDemoRestaurant(null);
    setActiveView('owner');
  }, [syncDemoUrl]);

  const handleDemoLogout = useCallback(() => {
    restoreDemoEnvironment();
    const freshId = generateFreshDemoSessionId();
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('dinely_demo_token');
        sessionStorage.removeItem(DEMO_VISITOR_STORAGE_KEY);
        sessionStorage.removeItem(DEMO_GUEST_NAME_KEY);
        sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, freshId);
      } catch {}
    }
    setDemoVisitor(null);
    setDemoGuestName('');
    setLoginName('');
    setLoginEmail('');
    setLoginPhone('');
    setLoginRestaurantName('');
    setDemoSessionId(freshId);
    syncDemoUrl(null, 'owner');
    setSelectedPreset(null);
    setDemoRestaurant(null);
    setActiveView('owner');
    setResetNotice('Logged out of demo session. Sign in to start a fresh sandbox.');
    setTimeout(() => setResetNotice(null), 4000);
  }, [syncDemoUrl]);

  const submitDemoLogin = useCallback(
    async (payload: {
      name?: string;
      email?: string;
      phone?: string;
      restaurant_name?: string;
      firebase_id_token?: string;
    }) => {
      setLoginError(null);
      setIsLoggingIn(true);
      try {
        const apiBase = getApiBaseUrl();
        const res = await fetch(`${apiBase}/demo/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_id: demoSessionId,
            ...payload,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.detail || 'Could not sign in to Demo.');
        }
        const resolvedSid = data.sessionId || demoSessionId;
        const visitor: DemoVisitorProfile = data.visitor;
        if (typeof window !== 'undefined') {
          try {
            sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, resolvedSid);
            sessionStorage.setItem(DEMO_VISITOR_STORAGE_KEY, JSON.stringify(visitor));
            if (visitor?.name) {
              sessionStorage.setItem(DEMO_GUEST_NAME_KEY, visitor.name);
            }
          } catch {}
        }
        setDemoSessionId(resolvedSid);
        if (visitor?.name) setDemoGuestName(visitor.name);
        setDemoVisitor(visitor);
      } catch (err: any) {
        setLoginError(err?.message || 'Demo login failed. Please try again.');
      } finally {
        setIsLoggingIn(false);
      }
    },
    [demoSessionId]
  );

  const handleDemoFormLogin = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (loginName.trim().length < 2) {
        setLoginError('Please enter your full name.');
        return;
      }
      if (!loginEmail.trim() && !loginPhone.trim()) {
        setLoginError('Please enter your email address or phone number.');
        return;
      }
      await submitDemoLogin({
        name: loginName.trim(),
        email: loginEmail.trim() || undefined,
        phone: loginPhone.trim() || undefined,
        restaurant_name: loginRestaurantName.trim() || undefined,
      });
    },
    [loginName, loginEmail, loginPhone, loginRestaurantName, submitDemoLogin]
  );

  const handleDemoGoogleLogin = useCallback(async () => {
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const fb = await signInWithGoogle();
      await submitDemoLogin({
        firebase_id_token: fb.idToken,
        name: fb.displayName || undefined,
        email: fb.email || undefined,
        restaurant_name: loginRestaurantName.trim() || undefined,
      });
    } catch (err: any) {
      setLoginError(err?.message || 'Google sign-in was cancelled or failed.');
      setIsLoggingIn(false);
    }
  }, [loginRestaurantName, submitDemoLogin]);

  // Keep demo state synced across browser tabs (e.g. scanning QR in a new tab)
  useEffect(() => {
    if (!selectedPreset) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === `dinely_demo_state_v4_${selectedPreset}`) {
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

  if (isBootstrapping) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#090A0F] text-white/75 gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
        <span className="text-sm font-medium">Preparing Live Demo Restaurant...</span>
      </div>
    );
  }

  // ── 1. Demo Access Login Gate (Required before entering sandbox, except direct QR customer view) ──
  if (!demoVisitor && activeView !== 'customer') {
    return (
      <div className="min-h-screen bg-[#07080C] text-white flex flex-col relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            background:
              'radial-gradient(60% 45% at 50% 0%, rgba(245, 158, 11, 0.08) 0%, transparent 70%), radial-gradient(45% 40% at 85% 95%, rgba(16, 185, 129, 0.07) 0%, transparent 70%)',
          }}
        />
        <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#090B10]/65 backdrop-blur-2xl">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  restoreDemoEnvironment();
                  if (onBack) onBack();
                  else onNavigate?.('/');
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <div className="h-4 w-px bg-white/10" />
              <DinelyLogo size="sm" />
            </div>
            <span className="text-[11px] font-mono text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full">
              Private Sandbox #{demoSessionId}
            </span>
          </div>
        </header>

        <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-3xl border border-white/[0.11] bg-white/[0.04] backdrop-blur-2xl shadow-[0_24px_60px_-15px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.1)] p-7 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto">
                <UserCheck className="w-5 h-5 text-amber-300" />
              </div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300/85">
                Interactive Demo Access
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-white">
                Sign in to launch your demo
              </h1>
              <p className="text-xs text-white/60 leading-relaxed">
                Get your own isolated Restaurant &amp; Food Cart OS sandbox. Your changes stay completely private.
              </p>
            </div>

            {resetNotice && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 text-center">
                {resetNotice}
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 text-center">
                {loginError}
              </div>
            )}

            <button
              type="button"
              disabled={isLoggingIn}
              onClick={handleDemoGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-slate-950 hover:bg-slate-100 font-semibold text-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.5 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.15 7.21 24 12 24Z" />
                <path fill="#FBBC05" d="M5.03 14.03c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.17H1.02A11.98 11.98 0 0 0 0 11.67c0 1.94.46 3.77 1.02 5.5l4.01-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.85 1.02 7.17l4.01 3.14c.98-2.95 3.73-5.56 6.97-5.56Z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] text-white/35">
              <div className="h-px flex-1 bg-white/10" />
              <span>or enter details</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleDemoFormLogin} className="space-y-3 text-xs">
              <div>
                <label className="block text-white/70 font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white placeholder:text-white/35 focus:outline-none focus:border-amber-400/60"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-white/70 font-medium mb-1">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white placeholder:text-white/35 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div>
                  <label className="block text-white/70 font-medium mb-1">Email Address</label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@restaurant.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white placeholder:text-white/35 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
              </div>
              <div>
                <label className="block text-white/70 font-medium mb-1">Restaurant / Brand Name (Optional)</label>
                <input
                  type="text"
                  value={loginRestaurantName}
                  onChange={(e) => setLoginRestaurantName(e.target.value)}
                  placeholder="e.g. Spice Route Bistro"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white placeholder:text-white/35 focus:outline-none focus:border-amber-400/60"
                />
              </div>
              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 mt-1"
              >
                <span>{isLoggingIn ? 'Starting Sandbox...' : 'Unlock Live Demo'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // ── 2. Venue Type Picker Screen ─────────────────────────────────────────────
  if (!selectedPreset || !demoRestaurant) {
    return (
      <div className="min-h-screen bg-[#07080C] text-white flex flex-col relative overflow-hidden">
        {/* Subtle ambient depth using zero-cost radial gradients */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            background:
              'radial-gradient(60% 45% at 50% 0%, rgba(245, 158, 11, 0.08) 0%, transparent 70%), radial-gradient(45% 40% at 85% 95%, rgba(16, 185, 129, 0.07) 0%, transparent 70%)',
          }}
        />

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
              Launch your own private replica of our operating system. Edit menus, create QR tables, and
              place test orders straight to Kitchen &amp; Waiter terminals without affecting anyone else.
            </p>

            {/* Demo Sandbox Session Bar */}
            <div className="mt-7 max-w-lg mx-auto rounded-2xl border border-white/[0.1] bg-white/[0.03] backdrop-blur-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-white/80">
                <UserCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-medium truncate max-w-[180px]">{demoVisitor?.name || demoGuestName || 'Guest'}</span>
                {demoVisitor?.email && <span className="text-white/45 hidden sm:inline">({demoVisitor.email})</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-full whitespace-nowrap">
                  Sandbox #{demoSessionId}
                </span>
                <button
                  type="button"
                  onClick={handleDemoLogout}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300 hover:text-rose-200 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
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
                className={`group cursor-pointer rounded-3xl border border-white/[0.11] ${option.accent} bg-white/[0.035] backdrop-blur-xl shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.1)] p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40`}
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
              onLogout={handleDemoLogout}
              onNavigate={handleInternalNavigate}
            />
          )}

          {activeView === 'owner' && selectedPreset === 'FOOD_CART' && (
            <CartApp
              business={demoRestaurant}
              onLogout={handleDemoLogout}
              onNavigate={handleInternalNavigate}
            />
          )}

          {activeView === 'owner' && selectedPreset === 'BAR' && (
            <BarApp
              business={demoRestaurant}
              onLogout={handleDemoLogout}
              onNavigate={handleInternalNavigate}
            />
          )}

          {activeView === 'customer' && selectedPreset === 'FOOD_CART' && (
            <CartCustomerApp business={demoRestaurant} />
          )}

          {activeView === 'customer' && selectedPreset !== 'FOOD_CART' && (
            <CustomerApp
              key={customerTable}
              tableNumber={customerTable}
              restaurantId={demoRestaurant.id}
              restaurant={demoRestaurant}
            />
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
        <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[60] flex items-center gap-2 max-w-[calc(100vw-2rem)]">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-full bg-slate-950/80 backdrop-blur-2xl border border-white/15 shadow-lg text-[11px] sm:text-xs text-slate-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="hidden sm:inline">Demo resets in </span>
            <span className="font-mono tabular-nums">{String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:{String(remainingSeconds % 60).padStart(2, '0')}</span>
            <button
              type="button"
              onClick={() => handleResetDemo('Demo reset to clean state.')}
              className="ml-0.5 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleDemoLogout}
              title="Log out of this demo sandbox and start fresh"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 text-rose-200 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>
          <a
            href={`https://wa.me/917596961619?text=${encodeURIComponent('Hi, I am testing the Dinely Demo OS and would like more details or help.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 backdrop-blur-2xl border border-emerald-400/40 shadow-[0_12px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.18)] text-emerald-50 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all hover:scale-[1.02]"
          >
            <svg
              viewBox="0 0 32 32"
              className="w-4 h-4 sm:w-5 sm:h-5 fill-[#25D366] shrink-0"
              aria-hidden="true"
            >
              <path d="M16.01 3.2c-7.06 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.72a12.76 12.76 0 0 0 6.33 1.68h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.63-3.75-9.05A12.71 12.71 0 0 0 16.01 3.2zm7.46 18.21c-.31.88-1.82 1.68-2.54 1.78-.65.1-1.47.14-2.37-.15-.55-.18-1.25-.41-2.15-.8-3.79-1.64-6.26-5.45-6.45-5.71-.19-.25-1.54-2.05-1.54-3.91 0-1.86.97-2.77 1.32-3.15.34-.38.75-.48 1-.48h.72c.23 0 .54-.09.85.65.31.75 1.07 2.61 1.16 2.8.1.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.38.4-.16.78.22.38.97 1.6 2.08 2.59 1.43 1.28 2.64 1.68 3.02 1.87.38.19.6.16.82-.1.22-.25.94-1.1 1.19-1.48.25-.38.5-.31.85-.19.34.13 2.2 1.04 2.58 1.23.38.19.63.28.72.44.09.16.09.91-.22 1.79z" />
            </svg>
            <span className="sm:hidden">Go Live · WhatsApp</span>
            <span className="hidden sm:inline">Connect us on WhatsApp to make your restaurant live with us</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      )}
    </div>
  );
};

export default DemoRestaurantPage;
