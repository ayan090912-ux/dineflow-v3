import React, { useState, useRef } from 'react';
import { QRCodeSVG, QRCodeCanvas } from 'qrcode.react';
import { api } from '../api/client';
import { getRestaurantCustomerUrl } from '../utils/tenantResolver';
import {
  Printer,
  Copy,
  Check,
  ExternalLink,
  Download,
  Store,
  Sparkles,
} from 'lucide-react';
import { Button } from './Button';

export interface QRCodeDisplayProps {
  url?: string;
  value?: string;
  tableId?: string;
  tableNumber?: string;
  restaurantName?: string;
  restaurantLogo?: string;
  restaurantId?: string;
  section?: string;
  capacity?: number;
  size?: number;
  isPickup?: boolean;
  compact?: boolean;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeImageUrl = (url?: string): string | null => {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^(https?:\/\/|\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(trimmed)) {
    return trimmed;
  }
  return null;
};

export const printQRCodeCard = (
  _printContainerHtml: string,
  restaurantName: string = 'Restaurant',
  tableNumber: string = 'Table',
  qrSvgMarkup: string = '',
  restaurantLogo?: string
) => {
  const printWin = window.open('', '_blank', 'width=820,height=1040');
  if (!printWin) {
    window.print();
    return;
  }

  const displayTable = /^table/i.test(tableNumber) || /pickup|counter/i.test(tableNumber)
    ? tableNumber
    : `TABLE ${tableNumber}`;

  const safeRestaurantName = escapeHtml(restaurantName || 'Restaurant');
  const safeDisplayTable = escapeHtml(displayTable);
  const safeLogoUrl = sanitizeImageUrl(restaurantLogo);
  const logoBlock = safeLogoUrl
    ? `<img src="${escapeHtml(safeLogoUrl)}" alt="${safeRestaurantName}" class="brand-logo-img" />`
    : `<div class="brand-logo-fallback">D</div>`;

  printWin.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Table Sticker - ${safeRestaurantName} (${safeDisplayTable})</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800;900&display=swap" rel="stylesheet">
        <style>
          @page { size: A4 portrait; margin: 0; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
            background: #f1f5f9;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 28px;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .sticker-card {
            width: 400px;
            padding: 36px 30px 28px;
            border-radius: 32px;
            text-align: center;
            background: linear-gradient(155deg, #0b0d14 0%, #141926 55%, #090b10 100%) !important;
            color: #ffffff !important;
            border: 2px solid rgba(245, 158, 11, 0.35) !important;
            box-shadow: 0 28px 60px -15px rgba(0, 0, 0, 0.45);
            position: relative;
            overflow: hidden;
          }
          .brand-logo-wrap {
            width: 64px;
            height: 64px;
            margin: 0 auto 14px;
            border-radius: 50%;
            padding: 3px;
            background: linear-gradient(135deg, #fbbf24, #f59e0b, #10b981);
            box-shadow: 0 8px 24px rgba(245, 158, 11, 0.25);
          }
          .brand-logo-img {
            width: 100%;
            height: 100%;
            border-radius: 50%;
            object-fit: cover;
            display: block;
            background: #0b0d14;
          }
          .brand-logo-fallback {
            width: 100%;
            height: 100%;
            border-radius: 50%;
            background: #0b0d14;
            color: #fbbf24;
            font-weight: 900;
            font-size: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .rest-name {
            font-size: 18px;
            font-weight: 800;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: #ffffff;
          }
          .rest-sub {
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.16em;
            text-transform: uppercase;
            color: #fcd34d;
            margin-top: 4px;
          }
          .qr-pedestal {
            width: 232px;
            height: 232px;
            margin: 22px auto 20px;
            background: #ffffff !important;
            padding: 14px;
            border-radius: 24px;
            box-shadow: 0 18px 40px rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .qr-pedestal svg {
            width: 100% !important;
            height: 100% !important;
            display: block;
          }
          .scan-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 7px 18px;
            border-radius: 999px;
            background: rgba(16, 185, 129, 0.14) !important;
            border: 1px solid rgba(52, 211, 153, 0.4) !important;
            color: #6ee7b7 !important;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 0.14em;
            text-transform: uppercase;
          }
          .scan-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #34d399;
          }
          .table-badge {
            margin-top: 12px;
            font-size: 28px;
            font-weight: 900;
            letter-spacing: 0.04em;
            color: #ffffff;
          }
          .helper-copy {
            margin-top: 6px;
            font-size: 11px;
            color: #94a3b8;
          }
          .footer-brand {
            margin-top: 18px;
            padding-top: 12px;
            border-top: 1px solid rgba(255, 255, 255, 0.08);
            font-size: 10px;
            letter-spacing: 0.14em;
            text-transform: uppercase;
            color: #64748b;
          }
          @media print {
            body { background: #ffffff !important; padding: 0 !important; }
            .sticker-card { box-shadow: none !important; margin: 36px auto !important; page-break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="sticker-card">
          <div class="brand-logo-wrap">${logoBlock}</div>
          <div class="rest-name">${safeRestaurantName}</div>
          <div class="rest-sub">Touchless Digital Menu</div>
          <div class="qr-pedestal">${qrSvgMarkup}</div>
          <div class="scan-pill"><span class="scan-dot"></span><span>SCAN TO ORDER</span></div>
          <div class="table-badge">${safeDisplayTable}</div>
          <div class="helper-copy">Point your phone camera · Order &amp; pay in seconds</div>
          <div class="footer-brand">Powered by Dinely</div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
              window.close();
            }, 400);
          };
        </script>
      </body>
    </html>
  `);
  printWin.document.close();
};

export const QRCodeDisplay: React.FC<QRCodeDisplayProps> = ({
  url,
  value,
  tableId,
  tableNumber,
  restaurantName,
  restaurantLogo,
  restaurantId,
  section,
  capacity,
  size = 200,
  isPickup = false,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  // Sanitize destination URL
  const sanitizeQrUrl = (inputUrl?: string): string => {
    if (!inputUrl) return '';
    try {
      if (inputUrl.includes('.dinely.app')) {
        const parsed = new URL(inputUrl);
        const sub = parsed.hostname.replace('.dinely.app', '').trim();
        if (sub && sub !== 'www' && sub !== 'app') {
          return `https://${sub}.dinely.food${parsed.pathname}${parsed.search}`;
        }
      }
      if (inputUrl.includes('dinely.food/customer?tenant=') || inputUrl.includes('dinely.food/customer?')) {
        const parsed = new URL(inputUrl);
        const tenant = parsed.searchParams.get('tenant') || parsed.searchParams.get('restaurant_slug');
        if (tenant) {
          parsed.searchParams.delete('tenant');
          parsed.searchParams.delete('restaurant_slug');
          const qs = parsed.searchParams.toString();
          return `https://${tenant}.dinely.food/customer${qs ? `?${qs}` : ''}`;
        }
      }
    } catch {
      // ignore
    }
    return inputUrl;
  };

  const currentRestId = restaurantId || api.getCurrentRestaurantId();
  const defaultUrl = getRestaurantCustomerUrl(currentRestId, tableNumber || 'Table 01', tableId);
  const rawUrl = sanitizeQrUrl(url || value);
  const qrUrl = rawUrl || defaultUrl;

  const safeRestName = restaurantName || 'Dinely Restaurant';
  const safeTableNum = tableNumber || (isPickup ? 'COUNTER PICKUP' : 'Table 01');

  // Compact fallback mode
  if (compact || (!tableNumber && !url && Boolean(value))) {
    return (
      <div className="flex flex-col items-center justify-center p-3 bg-white rounded-2xl shadow-md w-full h-full">
        <QRCodeSVG
          value={qrUrl}
          size={size || 144}
          level="M"
          className="w-auto h-auto max-w-full max-h-full object-contain"
        />
      </div>
    );
  }

  const qrBoxRef = useRef<HTMLDivElement>(null);

  const displayTableBadge = /^table/i.test(safeTableNum) || /pickup|counter/i.test(safeTableNum)
    ? safeTableNum
    : `TABLE ${safeTableNum}`;

  // Print Action (self-contained styled standee)
  const handlePrint = () => {
    const svgMarkup = qrBoxRef.current?.innerHTML || '';
    printQRCodeCard(cardRef.current?.innerHTML || '', safeRestName, safeTableNum, svgMarkup, restaurantLogo);
  };

  // Copy Link Action
  const handleCopyLink = () => {
    navigator.clipboard.writeText(qrUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Download Ready-to-Stick Table Sticker PNG (1050x1450)
  const handleDownloadStickerPNG = () => {
    const qrCanvas = qrCanvasRef.current;
    if (!qrCanvas) return;
    const W = 1050;
    const H = 1450;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    };

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#0b0d14');
    bgGrad.addColorStop(0.55, '#141926');
    bgGrad.addColorStop(1, '#090b10');
    roundRect(0, 0, W, H, 72);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Gold hairline border
    roundRect(14, 14, W - 28, H - 28, 60);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.38)';
    ctx.stroke();

    // Top emblem circle
    ctx.beginPath();
    ctx.arc(W / 2, 130, 58, 0, Math.PI * 2);
    ctx.fillStyle = '#181e2c';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(safeRestName.slice(0, 1).toUpperCase() || 'D', W / 2, 133);

    // Restaurant Name & Subtitle
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px sans-serif';
    ctx.fillText(safeRestName.toUpperCase().slice(0, 28), W / 2, 238);
    ctx.fillStyle = '#fcd34d';
    ctx.font = '600 24px sans-serif';
    ctx.fillText('TOUCHLESS DIGITAL MENU', W / 2, 290);

    // Crisp White QR Pedestal
    const qrBoxSize = 620;
    const qrX = (W - qrBoxSize) / 2;
    const qrY = 355;
    roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 52);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.drawImage(qrCanvas, qrX + 36, qrY + 36, qrBoxSize - 72, qrBoxSize - 72);

    // SCAN TO ORDER Pill
    const pillW = 390;
    const pillH = 64;
    roundRect((W - pillW) / 2, 1040, pillW, pillH, 32);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('●  SCAN TO ORDER', W / 2, 1074);

    // Table Badge
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 78px sans-serif';
    ctx.fillText(displayTableBadge, W / 2, 1185);

    // Helper & Footer
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 26px sans-serif';
    ctx.fillText('Point your phone camera · Order & pay in seconds', W / 2, 1265);

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 1330);
    ctx.lineTo(W - 140, 1330);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('POWERED BY DINELY', W / 2, 1380);

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `Dinely_${displayTableBadge.replace(/\s+/g, '_')}_Sticker.png`;
    a.click();
  };

  // Download Raw High-Res QR PNG
  const handleDownloadPNG = () => {
    if (!qrCanvasRef.current) return;
    const canvas = qrCanvasRef.current;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `QR_${safeTableNum.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  return (
    <div className="space-y-4 max-w-md mx-auto text-slate-100 font-sans">
      {/* Hidden Canvas for High-Resolution PNG & Sticker Download */}
      <div className="hidden">
        <QRCodeCanvas
          ref={qrCanvasRef}
          value={qrUrl}
          size={800}
          level="H"
          marginSize={2}
          bgColor="#ffffff"
          fgColor="#0f172a"
        />
      </div>

      {/* 1. Luxury Hospitality Printable Standee Card */}
      <div
        ref={cardRef}
        className="w-full rounded-[32px] bg-gradient-to-br from-[#0b0d14] via-[#141926] to-[#090b10] border border-amber-400/30 p-7 text-center space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.65)] relative overflow-hidden"
      >
        {/* Ambient Gold & Emerald Glows */}
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-amber-500/10 blur-[70px] pointer-events-none" />
        <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full bg-emerald-500/10 blur-[60px] pointer-events-none" />

        {/* Restaurant Emblem & Name */}
        <div className="space-y-2.5 relative z-10">
          <div className="w-16 h-16 mx-auto rounded-full p-[2.5px] bg-gradient-to-tr from-amber-400 via-amber-500 to-emerald-400 shadow-lg shadow-amber-500/20">
            <div className="w-full h-full rounded-full bg-[#0b0d14] flex items-center justify-center overflow-hidden">
              {restaurantLogo ? (
                <img src={restaurantLogo} alt={safeRestName} className="w-full h-full object-cover" />
              ) : (
                <Store className="w-6 h-6 text-amber-400" />
              )}
            </div>
          </div>

          <div>
            <h3 className="font-extrabold text-base tracking-wider uppercase text-white">
              {safeRestName}
            </h3>
            <p className="text-[10px] font-semibold text-amber-300/90 mt-1 tracking-[0.2em] uppercase">
              Touchless Digital Menu
            </p>
          </div>
        </div>

        {/* High-Contrast Crisp White QR Pedestal */}
        <div
          ref={qrBoxRef}
          className="w-56 h-56 bg-white p-3.5 rounded-3xl mx-auto shadow-[0_18px_40px_rgba(0,0,0,0.5)] flex items-center justify-center border border-white/30 relative z-10"
        >
          <QRCodeSVG
            value={qrUrl}
            size={196}
            level="H"
            marginSize={1}
            bgColor="#ffffff"
            fgColor="#0b0d14"
            className="w-full h-full object-contain"
          />
        </div>

        {/* Scan Pill */}
        <div className="relative z-10 pt-1">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-extrabold uppercase tracking-[0.16em]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>SCAN TO ORDER</span>
          </div>
        </div>

        {/* Table Badge & Footer */}
        <div className="relative z-10">
          <div className="text-3xl font-black text-white tracking-tight">
            {displayTableBadge}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Point your phone camera · Order &amp; pay in seconds
          </p>
          <div className="mt-4 pt-3 border-t border-white/[0.08] text-[10px] uppercase tracking-[0.2em] text-slate-500 font-semibold">
            Powered by Dinely
          </div>
        </div>
      </div>

      {/* 2. Primary Ready-to-Stick Download & Print Actions */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadStickerPNG}
            className="py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            <span>Download Sticker</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            <span>Print Standee</span>
          </button>
        </div>

        {/* Subtle Quick Link & Secondary Actions */}
        <div className="flex items-center justify-between gap-2 p-2 bg-white/[0.03] border border-white/[0.08] rounded-xl text-xs">
          <input
            type="text"
            readOnly
            value={qrUrl}
            className="flex-1 bg-transparent text-[11px] font-mono text-slate-400 truncate px-2 select-all focus:outline-none"
          />

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-xs font-medium flex items-center gap-1 transition-all"
              title="Copy customer ordering URL"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-bold">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-300" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPNG}
              className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 transition-all"
              title="Download high-resolution PNG"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <a
              href={qrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 transition-all"
              title="Open menu in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
