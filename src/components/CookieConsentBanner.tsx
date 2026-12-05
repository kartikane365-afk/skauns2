import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CONSENT_CHANGE_EVENT,
  OPEN_COOKIE_BANNER_EVENT,
  getCookieConsent,
  setCookieConsent,
} from '../services/visitorAnalytics';
import type { CookieConsentStatus } from '../utils/analyticsHelper';

/**
 * Minimal architectural SKAUNS cookie & analytics consent bar.
 * Stays unobtrusive at the bottom of the viewport without obscuring the hero showcase.
 */
export function CookieConsentBanner() {
  const { pathname } = useLocation();
  const [consent, setConsent] = useState<CookieConsentStatus>(() => getCookieConsent());
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    const handleConsentChange = () => {
      setConsent(getCookieConsent());
      setForceOpen(false);
    };
    const handleOpenRequest = () => {
      setForceOpen(true);
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
    window.addEventListener(OPEN_COOKIE_BANNER_EVENT, handleOpenRequest);
    return () => {
      window.removeEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
      window.removeEventListener(OPEN_COOKIE_BANNER_EVENT, handleOpenRequest);
    };
  }, []);

  // Keep Admin studio uncluttered unless explicitly opened via preferences
  if (!forceOpen && (consent !== 'unset' || pathname.startsWith('/admin'))) {
    return null;
  }

  const handleChoose = (choice: 'accepted' | 'essential') => {
    setCookieConsent(choice);
    setConsent(choice);
    setForceOpen(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie and analytics preferences"
      aria-live="polite"
      className="fixed bottom-3 left-3 right-3 sm:bottom-5 sm:right-6 sm:left-auto sm:max-w-md z-50 bg-[#0a0a0a]/95 text-white border border-white/20 shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-md p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <p className="font-manrope text-[10px] uppercase tracking-[0.28em] text-white/60">
          Cookies &amp; Privacy
        </p>
        {forceOpen && consent !== 'unset' && (
          <button
            type="button"
            onClick={() => setForceOpen(false)}
            aria-label="Close cookie preferences"
            className="text-white/55 hover:text-white font-mono text-xs leading-none px-1 cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      <p className="font-manrope font-light text-xs text-white/80 leading-relaxed">
        We use essential storage to keep your bag and login active, plus optional storefront analytics
        (pages viewed, checkout visits, approximate location &amp; IP) to improve drops.{' '}
        <Link
          to="/privacy"
          className="underline text-white hover:text-white/75 transition-colors"
        >
          Privacy Policy
        </Link>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleChoose('accepted')}
          className="flex-1 sm:flex-none bg-white text-black hover:bg-white/90 font-manrope font-medium text-[11px] uppercase tracking-[0.22em] px-4 py-2.5 min-h-[40px] transition-colors cursor-pointer"
        >
          Accept All
        </button>
        <button
          type="button"
          onClick={() => handleChoose('essential')}
          className="flex-1 sm:flex-none border border-white/30 text-white/85 hover:border-white hover:text-white font-manrope font-normal text-[11px] uppercase tracking-[0.2em] px-4 py-2.5 min-h-[40px] transition-colors cursor-pointer"
        >
          Essential Only
        </button>
      </div>
    </aside>
  );
}
