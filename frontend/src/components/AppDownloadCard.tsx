import React, { useEffect, useMemo, useState } from 'react';
import { Download, Smartphone, Share, QrCode, CheckCircle2, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { QRCodeDisplay } from '../packages/ui';

interface AppDownloadCardProps {
  variant: 'owner' | 'staff';
}

type DeviceOS = 'android' | 'ios' | 'desktop';

function detectDeviceOS(): DeviceOS {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  return 'desktop';
}

export const AppDownloadCard: React.FC<AppDownloadCardProps> = ({ variant }) => {
  const [isStandalone, setIsStandalone] = useState(false);
  const [apkAvailable, setApkAvailable] = useState(false);
  const [appVersion, setAppVersion] = useState<string>('1.0.0');
  const [showInstructions, setShowInstructions] = useState(false);
  const [showDesktopQr, setShowDesktopQr] = useState(false);

  const os = useMemo(() => detectDeviceOS(), []);
  const isOwner = variant === 'owner';
  const appName = isOwner ? 'Dinely Owner' : 'Dinely Staff';
  const manifestHref = isOwner ? '/manifest-owner.webmanifest' : '/manifest-staff.webmanifest';
  const apkUrl = isOwner ? '/downloads/dinely-owner.apk' : '/downloads/dinely-staff.apk';
  const mobileInstallUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${isOwner ? '/owner/login' : '/staff/login'}`
      : `https://dinely.food${isOwner ? '/owner/login' : '/staff/login'}`;

  useEffect(() => {
    const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    const standalone =
      Boolean(cap?.isNativePlatform?.()) ||
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    if (manifestLink) manifestLink.href = manifestHref;

    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]') as HTMLMetaElement | null;
    if (appleTitle) appleTitle.content = appName;

    if (standalone) return;

    fetch(apkUrl, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html')) {
          setApkAvailable(true);
        }
      })
      .catch(() => {});

    fetch('/downloads/mobile-versions.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const ver = data?.[variant]?.version;
        if (typeof ver === 'string' && ver.trim()) setAppVersion(ver.trim());
      })
      .catch(() => {});
  }, [apkUrl, appName, manifestHref, variant]);

  if (isStandalone) return null;

  return (
    <div className="mt-4 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.1] p-3.5 text-left transition-all">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-white/95 truncate">
              {appName} Mobile App
            </p>
            <p className="text-[11px] text-white/50 truncate">
              {os === 'android'
                ? `Android APK · v${appVersion}`
                : os === 'ios'
                  ? 'iPhone Safari · Add to Home Screen'
                  : `Android APK v${appVersion} · iPhone PWA`}
            </p>
          </div>
        </div>

        {/* Desktop Compact Action Pills */}
        {os === 'desktop' && (
          <div className="flex items-center gap-1.5 shrink-0">
            {apkAvailable && (
              <a
                href={apkUrl}
                download={isOwner ? 'dinely-owner.apk' : 'dinely-staff.apk'}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] px-3 py-1.5 text-[11.5px] font-medium text-white transition-colors no-underline"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>APK</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowDesktopQr((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] px-2.5 py-1.5 text-[11.5px] font-medium text-white/85 transition-colors cursor-pointer"
              aria-expanded={showDesktopQr}
            >
              <QrCode className="w-3.5 h-3.5 text-white/75" />
              <span>QR</span>
              {showDesktopQr ? <ChevronUp className="w-3 h-3 opacity-60" /> : <ChevronDown className="w-3 h-3 opacity-60" />}
            </button>
          </div>
        )}
      </div>

      {/* Android Mobile View */}
      {os === 'android' && (
        <div className="mt-3 space-y-2">
          {apkAvailable ? (
            <a
              href={apkUrl}
              download={isOwner ? 'dinely-owner.apk' : 'dinely-staff.apk'}
              onClick={() => setShowInstructions(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white/[0.1] hover:bg-white/[0.16] border border-emerald-400/35 text-white px-4 py-2.5 text-[12.5px] font-medium transition-all no-underline shadow-sm"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Download {appName} APK</span>
            </a>
          ) : (
            <p className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>APK package unavailable.</span>
            </p>
          )}
          <p className="text-[11px] text-white/50 text-center leading-relaxed">
            {showInstructions
              ? 'Open the downloaded .apk file and allow Chrome to install if prompted.'
              : 'Tap Download, then open the .apk file to install.'}
          </p>
        </div>
      )}

      {/* iPhone Safari PWA View */}
      {os === 'ios' && (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-white px-4 py-2 text-[12.5px] font-medium transition-colors cursor-pointer"
          >
            <Share className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Install {appName} on iPhone</span>
          </button>
          <p className="text-[11px] text-white/60 text-center leading-relaxed">
            In <strong className="text-white/90">Safari</strong>, tap <strong className="text-white/90">Share (□↑)</strong> &rarr; <strong className="text-white/90">Add to Home Screen</strong>.
          </p>
          {showInstructions && (
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-300/90">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Opens full-screen from your Home Screen.</span>
            </p>
          )}
        </div>
      )}

      {/* Desktop Expandable QR Panel */}
      {os === 'desktop' && showDesktopQr && (
        <div className="mt-3 pt-3 border-t border-white/[0.08] flex flex-col items-center gap-2">
          <div className="p-2 rounded-xl bg-white shadow-lg">
            <QRCodeDisplay url={mobileInstallUrl} size={120} compact />
          </div>
          <p className="text-[11px] text-white/55 text-center">
            Scan on Android or iPhone to install {appName}
          </p>
        </div>
      )}
    </div>
  );
};
