import React, { useState, useEffect } from 'react';
import { Menu, X, ArrowRight } from 'lucide-react';
import { DinelyLogo, ProductSwitcher } from '../../../packages/ui';

interface LandingNavbarProps {
  currentUser?: any;
  onStartTrial: () => void;
  onOpenDemo?: () => void;
  onLogin: () => void;
  onStaffLogin?: () => void;
  onOpenWorkspace: () => void;
  onNavigateSection: (sectionId: string) => void;
  onNavigateWeddings?: () => void;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  currentUser,
  onStartTrial,
  onOpenDemo,
  onLogin,
  onStaffLogin,
  onOpenWorkspace,
  onNavigateSection,
  onNavigateWeddings,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Monitor scroll for subtle background blur increase
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const navLinks = [
    { label: 'Product', id: 'product' },
    { label: 'Solutions', id: 'solutions' },
    { label: 'How it works', id: 'how-it-works' },
  ];

  const handleLinkClick = (e: React.MouseEvent, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigateSection(sectionId);
  };

  return (
    <>
      <header
        className={`fixed top-3 left-3 right-3 sm:left-6 sm:right-6 z-50 mx-auto max-w-7xl rounded-full transition-all duration-300 backdrop-blur-2xl backdrop-saturate-150 border ${
          isScrolled
            ? 'bg-[#090b10]/65 border-white/[0.18] shadow-[0_16px_48px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.22)] py-2.5'
            : 'bg-white/[0.06] border-white/[0.16] shadow-[0_12px_36px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.22)] py-3'
        }`}
      >
        <div className="px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-4 sm:gap-6">
            {/* Canonical Dinely Brand */}
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                if (window.location.hash) {
                  window.history.replaceState(null, '', window.location.pathname);
                }
              }}
              className="flex items-center cursor-pointer bg-transparent border-none text-white hover:opacity-95 transition-opacity"
              aria-label="Dinely Home"
            >
              <DinelyLogo size="md" />
            </button>

            {/* Product Selector */}
            <div className="hidden sm:flex items-center">
              <ProductSwitcher
                activeProduct="restaurants"
                theme="dark"
                hideWeddings
                onSwitch={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  if (window.location.hash) {
                    window.history.replaceState(null, '', window.location.pathname);
                  }
                }}
              />
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-2" aria-label="Main navigation">
            <div className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-1.5 backdrop-blur-2xl backdrop-saturate-150 border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_28px_rgba(0,0,0,0.35)]">
              {navLinks.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => handleLinkClick(e, link.id)}
                  className="rounded-full px-4 py-1.5 text-[13px] font-medium text-white/75 transition-all duration-150 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  {link.label}
                </a>
              ))}
              {onOpenDemo && (
                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="rounded-full px-4 py-1.5 text-[13px] font-semibold text-amber-200 bg-amber-400/[0.12] border border-amber-300/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] transition-all duration-150 hover:bg-amber-400/[0.22] hover:text-amber-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/50"
                >
                  See the Demo
                </button>
              )}
            </div>

            {/* Auth / Workspace CTAs */}
            <div className="flex items-center gap-2 ml-3">
              <button
                type="button"
                onClick={onLogin}
                id="nav-owner-login-btn"
                className="rounded-full px-3.5 py-2 text-[13px] font-medium text-white/80 transition-all hover:text-white bg-white/[0.04] hover:bg-white/[0.10] backdrop-blur-xl border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                Owner Login
              </button>
              <button
                type="button"
                onClick={onStaffLogin || (() => window.location.href = '/staff/login')}
                id="nav-staff-login-btn"
                className="rounded-full px-3.5 py-2 text-[13px] font-medium text-emerald-300 hover:text-emerald-200 transition-all bg-emerald-500/[0.08] hover:bg-emerald-500/[0.16] backdrop-blur-xl border border-emerald-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/40"
              >
                Staff Login
              </button>
              {currentUser ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  id="nav-my-workspace-btn"
                  className="rounded-full px-5 py-2 text-[13px] font-medium text-white transition-all duration-200 bg-white/[0.12] hover:bg-white/[0.18] backdrop-blur-2xl border border-white/[0.2] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_20px_rgba(0,0,0,0.4)] hover:scale-[1.01] active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                >
                  My Workspace
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartTrial}
                  id="nav-create-rest-btn"
                  className="group inline-flex items-center gap-2 rounded-full px-5 py-2 text-[13px] font-medium text-white transition-all duration-200 bg-white/[0.12] hover:bg-white/[0.18] backdrop-blur-2xl border border-white/[0.2] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_20px_rgba(0,0,0,0.4)] hover:scale-[1.01] active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                >
                  <span>Create your restaurant</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              )}
            </div>
          </nav>

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="relative z-50 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/[0.08] md:hidden cursor-pointer text-white"
            aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-md transition-opacity duration-300"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <aside
            className="fixed right-0 top-0 z-40 flex h-full w-72 flex-col bg-[#0b0d11]/95 backdrop-blur-2xl border-l border-white/[0.08] shadow-2xl transition-transform duration-300 ease-out"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1.5 px-6 pt-24">
              {/* Product Selector for Mobile */}
              <div className="mb-4 flex justify-center">
                <ProductSwitcher
                  activeProduct="restaurants"
                  theme="dark"
                  hideWeddings
                  onSwitch={() => {
                    setMobileMenuOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    if (window.location.hash) {
                      window.history.replaceState(null, '', window.location.pathname);
                    }
                  }}
                />
              </div>

              {navLinks.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => handleLinkClick(e, link.id)}
                  className="rounded-xl px-4 py-3 text-[15px] font-medium text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  {link.label}
                </a>
              ))}
            </div>

            {/* Mobile Drawer Bottom CTAs */}
            <div className="mt-auto px-6 pb-10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogin();
                }}
                className="w-full rounded-full py-2.5 text-center text-[14px] font-medium text-white/85 hover:text-white transition-colors bg-white/[0.05] border border-white/[0.08] cursor-pointer"
              >
                Owner Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onStaffLogin) onStaffLogin();
                  else window.location.href = '/staff/login';
                }}
                className="w-full rounded-full py-2.5 text-center text-[14px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors bg-emerald-500/[0.08] border border-emerald-500/25 cursor-pointer"
              >
                Staff Login
              </button>
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenWorkspace();
                  }}
                  className="w-full rounded-full py-2.5 text-center text-[14px] font-medium text-white transition-opacity hover:opacity-90 cursor-pointer border border-white/[0.14]"
                  style={{ background: 'linear-gradient(to bottom, #2B2B2B, #101010)' }}
                >
                  My Workspace
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onStartTrial();
                  }}
                  className="w-full rounded-full py-2.5 text-center text-[14px] font-medium text-white transition-opacity hover:opacity-90 cursor-pointer border border-white/[0.14]"
                  style={{ background: 'linear-gradient(to bottom, #2B2B2B, #101010)' }}
                >
                  Create your restaurant
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
