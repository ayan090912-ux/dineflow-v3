// Native Capacitor Mobile Runtime for Dinely Owner & Dinely Staff
// Zero-dependency bridge using Capacitor's injected native plugin registry so web bundles stay lean.

type CapPlugin = Record<string, (...args: any[]) => Promise<any>>;

function getCap(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).Capacitor || null;
}

function getPlugin(name: string): CapPlugin | null {
  const cap = getCap();
  return cap?.Plugins?.[name] || null;
}

export function isNativeMobileApp(): boolean {
  const cap = getCap();
  return Boolean(cap?.isNativePlatform?.());
}

export async function openExternalBrowser(url: string): Promise<void> {
  const browser = getPlugin('Browser');
  if (browser?.open) {
    await browser.open({ url, presentationStyle: 'popover' });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

const ALLOWED_DEEP_LINK_HOSTS = new Set(['dinely.food', 'www.dinely.food']);

export function isTrustedDeepLink(rawUrl: string): { valid: boolean; path: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'dinely:') {
      const targetPath = `/${parsed.host}${parsed.pathname}${parsed.search}`.replace(/\/+/g, '/');
      return { valid: true, path: targetPath || '/' };
    }
    if (
      parsed.protocol === 'https:' &&
      (ALLOWED_DEEP_LINK_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith('.dinely.food'))
    ) {
      return { valid: true, path: `${parsed.pathname}${parsed.search}` || '/' };
    }
  } catch {
    // Reject malformed URLs
  }
  return { valid: false, path: '/' };
}

export async function purgeMobileSessionStorage(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('dinely_') || k.startsWith('firebase:'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();

    const prefs = getPlugin('Preferences');
    if (prefs?.clear) {
      await prefs.clear();
    }
  } catch {
    // Best-effort cleanup
  }
}

function showOfflineBanner(offline: boolean): void {
  if (typeof document === 'undefined') return;
  const id = 'dinely-mobile-offline-banner';
  let el = document.getElementById(id);
  if (!offline) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.setAttribute('role', 'status');
    el.style.cssText =
      'position:fixed;top:env(safe-area-inset-top,0px);left:12px;right:12px;z-index:99999;' +
      'padding:10px 14px;border-radius:12px;background:rgba(127,29,29,0.95);color:#fef2f2;' +
      'border:1px solid rgba(248,113,113,0.4);font-size:12px;font-weight:600;text-align:center;' +
      'backdrop-filter:blur(10px);box-shadow:0 10px 25px rgba(0,0,0,0.45);';
    el.textContent = 'Connection lost — waiting for network to reconnect…';
    document.body.appendChild(el);
  }
}

let initialized = false;

export function initMobileNativeRuntime(onNavigate: (path: string) => void): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Enforce initial target route when running as a dedicated bundled Owner or Staff app
  const targetApp = (import.meta.env?.VITE_MOBILE_APP_TARGET || '').trim().toLowerCase();
  if (targetApp === 'owner' && (window.location.pathname === '/' || window.location.pathname === '')) {
    onNavigate('/owner/login');
  } else if (targetApp === 'staff' && (window.location.pathname === '/' || window.location.pathname === '')) {
    onNavigate('/staff/login');
  }

  // Network listeners work in both native WebView and browser
  window.addEventListener('offline', () => showOfflineBanner(true));
  window.addEventListener('online', () => {
    showOfflineBanner(false);
    window.dispatchEvent(new CustomEvent('dinely:network-online'));
  });

  if (!isNativeMobileApp()) return;

  document.documentElement.classList.add('dinely-native-mobile');

  const statusBar = getPlugin('StatusBar');
  statusBar?.setStyle?.({ style: 'DARK' }).catch(() => {});
  statusBar?.setBackgroundColor?.({ color: '#0b0c10' }).catch(() => {});

  const splash = getPlugin('SplashScreen');
  splash?.hide?.().catch(() => {});

  const appPlugin = getPlugin('App');
  appPlugin?.addListener?.('backButton', ({ canGoBack }: { canGoBack: boolean }) => {
    const p = window.location.pathname;
    const isRoot = p === '/owner/login' || p === '/staff/login' || p === '/restaurant/dashboard' || p === '/';
    if (canGoBack && !isRoot) {
      window.history.back();
    } else if (appPlugin.minimizeApp) {
      appPlugin.minimizeApp().catch(() => {});
    }
  });

  appPlugin?.addListener?.('appStateChange', ({ isActive }: { isActive: boolean }) => {
    if (isActive) {
      window.dispatchEvent(new CustomEvent('dinely:app-foreground'));
    }
  });

  appPlugin?.addListener?.('appUrlOpen', ({ url }: { url: string }) => {
    const check = isTrustedDeepLink(url);
    if (check.valid) {
      getPlugin('Browser')?.close?.().catch(() => {});
      try {
        const parsed = new URL(url);
        const token = parsed.searchParams.get('auth_token');
        if (token) {
          localStorage.setItem('dinely_auth_token', token);
          sessionStorage.setItem('dinely_auth_token', token);
          window.location.replace(`/owner/login?auth_token=${encodeURIComponent(token)}`);
          return;
        }
      } catch {}
      onNavigate(check.path);
    }
  });

  const network = getPlugin('Network');
  network?.getStatus?.().then((status: { connected: boolean }) => {
    if (status && !status.connected) showOfflineBanner(true);
  }).catch(() => {});
  network?.addListener?.('networkStatusChange', (status: { connected: boolean }) => {
    showOfflineBanner(!status.connected);
    if (status.connected) {
      window.dispatchEvent(new CustomEvent('dinely:network-online'));
    }
  });

  // Request notification permission for Owner / Staff order alerts
  const localNotifs = getPlugin('LocalNotifications');
  localNotifs?.requestPermissions?.().catch(() => {});

  // Check for signed Android APK updates from official HTTPS manifest
  const currentCode = Number(import.meta.env?.VITE_MOBILE_APP_VERSION_CODE || '1');
  if (targetApp === 'owner' || targetApp === 'staff') {
    fetch('https://dinely.food/downloads/mobile-versions.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const remote = data?.[targetApp];
        if (
          remote &&
          typeof remote.versionCode === 'number' &&
          remote.versionCode > currentCode &&
          typeof remote.apkUrl === 'string' &&
          remote.apkUrl.startsWith('https://dinely.food/downloads/')
        ) {
          const id = 'dinely-mobile-update-banner';
          if (document.getElementById(id)) return;
          const banner = document.createElement('div');
          banner.id = id;
          banner.style.cssText =
            'position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);left:12px;right:12px;z-index:99998;' +
            'padding:12px 14px;border-radius:14px;background:rgba(6,78,59,0.96);color:#ecfdf5;' +
            'border:1px solid rgba(52,211,153,0.4);font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;' +
            'backdrop-filter:blur(10px);box-shadow:0 12px 30px rgba(0,0,0,0.5);';
          const text = document.createElement('span');
          text.textContent = `Update available (v${String(remote.version || 'latest')})`;
          const link = document.createElement('a');
          link.href = remote.apkUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = 'Download APK';
          link.style.cssText =
            'padding:6px 12px;border-radius:8px;background:#10b981;color:#052e16;font-weight:700;text-decoration:none;white-space:nowrap;';
          banner.appendChild(text);
          banner.appendChild(link);
          document.body.appendChild(banner);
        }
      })
      .catch(() => {});
  }
}
