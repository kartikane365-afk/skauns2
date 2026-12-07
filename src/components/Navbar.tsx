import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useNavTheme } from '../context/NavThemeContext';
import { playTactileClick } from '../utils/audio';
import {
  BLACK_SKAUNS_LOGO,
  WHITE_SKAUNS_LOGO,
  resolveNavbarVisualMode,
} from '../utils/bannerFormatHelper';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const { pathname, key, hash } = useLocation();
  const { totalItems, setIsOpen: setCartOpen } = useCart();
  const { products, categories } = useStore();
  const { user, isAdmin } = useAuth();
  const { heroTheme } = useNavTheme();

  const totalCount = products.length;

  // Close menu on route change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setIsOpen(false); }, [pathname, key]);

  // Handle smooth hash anchor navigation
  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      }
    }
  }, [pathname, hash]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
      const el = document.documentElement;
      const scrollable = el.scrollHeight - el.clientHeight;
      const progress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
      setScrollProgress(Math.min(100, Math.max(0, progress)));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen]);

  const navMode = resolveNavbarVisualMode({
    pathname,
    scrolled,
    menuOpen: isOpen,
    heroTheme,
  });

  const isLightText = navMode === 'transparent-light-text';
  const isTransparent = navMode !== 'solid-white';

  const handleLinkClick = (path: string) => {
    playTactileClick();
    setIsOpen(false);
    if (path.includes('#')) {
      const hashPart = path.split('#')[1];
      if (pathname === '/' || path.startsWith('/#')) {
        const el = document.getElementById(hashPart);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
  };

  const primaryMenuItems = [
    {
      name: 'Shop All',
      path: '/collection',
      subtitle: `All ${totalCount} Silhouettes Archived`,
      badge: `${totalCount} Pieces`,
      num: '01',
    },
    {
      name: 'Trending Now',
      path: '/trending',
      subtitle: 'Curated High-Demand Rotation',
      badge: 'Rotation',
      num: '02',
    },
    ...categories.map((cat, idx) => {
      const count = products.filter((p) => p.category === cat.id).length;
      return {
        name: cat.navLabel || `Shop ${cat.name}`,
        path: `/collection?category=${encodeURIComponent(cat.id)}`,
        subtitle: cat.subtitle,
        badge: `${String(count).padStart(2, '0')} Cuts`,
        num: String(idx + 3).padStart(2, '0'),
      };
    }),
    {
      name: 'Fit Advisor',
      path: '/#fit-advisor',
      subtitle: 'Interactive Sizing & Drape Matrix',
      badge: 'Size Guide',
      num: String(categories.length + 3).padStart(2, '0'),
    },
  ];

  const otherMenuItems = [
    ...(isAdmin
      ? [
          {
            name: 'Admin Control Studio',
            path: '/admin',
            subtitle: 'Manage Products, Categories, Banners & Hero Slides',
          },
        ]
      : []),
    ...(user
      ? [
          {
            name: `Account (${user.fullName.split(' ')[0]})`,
            path: '/account',
            subtitle: 'View Profile & Verified Order Codes',
          },
        ]
      : [
          {
            name: 'Login / Register',
            path: '/login',
            subtitle: 'Member Sign In & New Account Registration',
          },
        ]),
    {
      name: 'Manifesto & Origin',
      path: '/about',
      subtitle: 'Syndicate Doctrine & Principles',
    },
    {
      name: 'Comms Direct Desk',
      path: '/contact',
      subtitle: 'Helpline & Grievance Protocol',
    },
    {
      name: 'Legal & Policies',
      path: '/terms',
      subtitle: 'Terms, Privacy & Strict Refund Policy',
    },
    {
      name: 'Syndicate Bag',
      path: '/cart',
      subtitle: `${totalItems} Silhouettes Allocated`,
    },
  ];

  const navLinkClass = isLightText
    ? 'font-manrope font-normal text-[11px] uppercase tracking-[0.22em] text-white/85 hover:text-white transition-colors duration-300 link-underline whitespace-nowrap shrink-0'
    : 'font-manrope font-normal text-[11px] uppercase tracking-[0.22em] text-black/80 hover:text-black transition-colors duration-300 link-underline whitespace-nowrap shrink-0';

  return (
    <>
      <header
        data-nav-mode={navMode}
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${
          isTransparent
            ? 'bg-transparent border-b border-transparent'
            : 'bg-white/95 backdrop-blur-md border-b border-black/[0.08] shadow-[0_1px_24px_rgba(0,0,0,0.04)]'
        }`}
      >
        {/* Top Moving Announcement Banner — visible only on product view */}
        {pathname.startsWith('/product/') && (
          <div
            className="w-full bg-[#0a0a0a] text-white border-b border-white/10 h-7 sm:h-8 flex items-center overflow-hidden select-none"
            role="region"
            aria-label="Store announcement"
          >
            <div className="marquee flex w-max whitespace-nowrap font-manrope font-medium text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-white/95">
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} className="inline-flex items-center gap-6 px-6">
                  <span>FREE DELIVERY ON ANY ORDER</span>
                  <span aria-hidden="true" className="text-white/35">✦</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Scroll progress bar (visible only once scrolled onto white header) */}
        <div
          className={`absolute bottom-0 left-0 h-[1.5px] bg-black/60 transition-all duration-150 ease-linear ${
            scrolled ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ width: `${scrollProgress}%` }}
        />

        <div className="max-w-[1400px] mx-auto flex md:grid md:grid-cols-3 items-center justify-between gap-3 px-4 sm:px-8 md:px-10 h-16 md:h-[76px]">

          {/* Desktop Left Links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8" aria-label="Primary navigation">
            <Link
              to="/collection"
              onClick={() => playTactileClick()}
              className={`${navLinkClass} font-medium`}
            >
              Shop All
            </Link>
            <Link
              to="/trending"
              onClick={() => playTactileClick()}
              className={navLinkClass}
            >
              Trending
            </Link>
            <Link
              to="/#fit-advisor"
              onClick={() => handleLinkClick('/#fit-advisor')}
              className={navLinkClass}
            >
              Fit Advisor
            </Link>
          </nav>

          {/* Brand Logo — Left on mobile, Centered on desktop */}
          <div className="flex items-center md:justify-center shrink-0">
            <Link
              to="/"
              onClick={() => playTactileClick()}
              className="flex items-center justify-center group py-1 min-h-[44px]"
              aria-label="SKAUNS Home"
            >
              <img
                src={isLightText ? WHITE_SKAUNS_LOGO : BLACK_SKAUNS_LOGO}
                alt="SKAUNS"
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className={`h-7 sm:h-8 md:h-10 w-auto object-contain transition-all duration-300 ${
                  isLightText
                    ? 'group-hover:opacity-75 drop-shadow-[0_1px_12px_rgba(0,0,0,0.45)]'
                    : 'invert group-hover:opacity-65'
                }`}
              />
            </Link>
          </div>

          {/* Right — Quick Shop (mobile), Auth, Bag & Menu Trigger */}
          <div className="flex justify-end items-center gap-2 sm:gap-3.5 md:gap-6 shrink-0">
            <Link
              to="/collection"
              onClick={() => playTactileClick()}
              className={`md:hidden font-manrope font-medium text-[11px] uppercase tracking-[0.2em] px-2 min-h-[44px] flex items-center whitespace-nowrap shrink-0 transition-colors ${
                isLightText ? 'text-white/90 hover:text-white' : 'text-black/85 hover:text-black'
              }`}
            >
              Shop
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => playTactileClick()}
                className={`hidden sm:inline-flex items-center font-manrope text-[10px] uppercase tracking-[0.22em] px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isLightText
                    ? 'bg-white text-black hover:bg-white/85'
                    : 'bg-black text-white hover:bg-black/80'
                }`}
              >
                Admin
              </Link>
            )}

            {user ? (
              <Link
                to="/account"
                onClick={() => playTactileClick()}
                className={`hidden md:inline-block ${navLinkClass} font-medium`}
              >
                {user.fullName.split(' ')[0]}
              </Link>
            ) : (
              <Link
                to="/login"
                onClick={() => playTactileClick()}
                className={`hidden md:inline-block ${navLinkClass} font-medium`}
              >
                Login
              </Link>
            )}

            {/* Bag Trigger */}
            <button
              type="button"
              onClick={() => {
                playTactileClick();
                setCartOpen(true);
              }}
              className={`relative flex items-center gap-1.5 font-manrope text-[11px] uppercase tracking-[0.2em] transition-colors duration-300 cursor-pointer px-1.5 sm:px-2 min-h-[44px] whitespace-nowrap shrink-0 ${
                isLightText ? 'text-white/90 hover:text-white' : 'text-black/85 hover:text-black'
              }`}
              aria-label={`Open bag (${totalItems} items)`}
            >
              <ShoppingBag className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              <span className="hidden sm:inline font-medium">Bag</span>
              <span
                className={`inline-flex items-center justify-center text-[10px] font-manrope font-semibold px-1.5 py-0.5 min-w-[20px] tabular-nums leading-none transition-colors duration-300 ${
                  isLightText ? 'bg-white text-black' : 'bg-black text-white'
                }`}
              >
                {totalItems}
              </span>
            </button>

            {/* Menu Trigger Button */}
            <button
              type="button"
              onClick={() => {
                playTactileClick();
                setIsOpen(!isOpen);
              }}
              aria-expanded={isOpen}
              aria-controls="mobile-nav-drawer"
              className={`flex items-center gap-2.5 font-manrope text-[11px] uppercase tracking-[0.22em] transition-all duration-300 group min-h-[40px] px-3.5 border cursor-pointer whitespace-nowrap shrink-0 ${
                isLightText
                  ? 'text-white border-white/35 hover:border-white bg-black/20 backdrop-blur-xs'
                  : isTransparent
                    ? 'text-black border-black/25 hover:border-black bg-white/30 backdrop-blur-xs'
                    : 'text-black border-black/15 hover:border-black bg-white/85'
              }`}
              aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              <span className="font-medium">{isOpen ? 'Close' : 'Menu'}</span>
              <span className="flex flex-col gap-[4px] w-4" aria-hidden="true">
                <span
                  className={`block h-[1px] transition-all duration-300 ease-[cubic-bezier(0.77,0,0.175,1)] ${
                    isLightText ? 'bg-white' : 'bg-black'
                  } ${isOpen ? 'rotate-45 translate-y-[5px] w-full' : 'w-full'}`}
                />
                <span
                  className={`block h-[1px] transition-all duration-200 ${
                    isLightText ? 'bg-white' : 'bg-black'
                  } ${isOpen ? 'opacity-0 w-0' : 'w-3/4'}`}
                />
                <span
                  className={`block h-[1px] transition-all duration-300 ease-[cubic-bezier(0.77,0,0.175,1)] ${
                    isLightText ? 'bg-white' : 'bg-black'
                  } ${isOpen ? '-rotate-45 -translate-y-[5px] w-full' : 'w-1/2'}`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Backdrop Overlay */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsOpen(false)}
      />

      {/* Slide-out Menu Drawer */}
      <aside
        id="mobile-nav-drawer"
        aria-hidden={!isOpen}
        className={`fixed top-0 right-0 h-[100dvh] w-full sm:max-w-lg bg-white z-50 px-6 sm:px-10 py-6 sm:py-8 flex flex-col text-dark shadow-2xl transition-all duration-400 ease-[cubic-bezier(0.77,0,0.175,1)] overflow-y-auto ${
          isOpen ? 'translate-x-0 visible' : 'translate-x-full invisible pointer-events-none'
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between pb-4 border-b border-black/10 shrink-0">
          <Link to="/" onClick={() => setIsOpen(false)} className="flex items-center min-h-[44px]" aria-label="SKAUNS Home">
            <img
              src={BLACK_SKAUNS_LOGO}
              alt="SKAUNS"
              loading="lazy"
              decoding="async"
              className="h-7 w-auto object-contain invert"
            />
          </Link>
          <button
            type="button"
            onClick={() => {
              playTactileClick();
              setIsOpen(false);
            }}
            aria-label="Close navigation menu"
            className="font-manrope text-[11px] uppercase tracking-[0.24em] text-dark/70 hover:text-black transition-colors duration-200 cursor-pointer flex items-center gap-1.5 font-medium min-h-[44px] px-3 border border-black/15 hover:border-black"
          >
            <span>Close</span>
            <X className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Mobile Action Strip */}
        <div className="grid grid-cols-2 gap-2.5 mt-4 md:hidden">
          <Link
            to={user ? '/account' : '/login'}
            onClick={() => handleLinkClick(user ? '/account' : '/login')}
            className="min-h-[44px] flex items-center justify-center border border-black/15 bg-[#f7f7f5] font-manrope text-[11px] uppercase tracking-[0.18em] font-medium text-dark hover:bg-black hover:text-white transition-colors px-3"
          >
            {user ? `Account (${user.fullName.split(' ')[0]})` : 'Login / Register'}
          </Link>
          <button
            type="button"
            onClick={() => {
              playTactileClick();
              setIsOpen(false);
              setCartOpen(true);
            }}
            className="min-h-[44px] flex items-center justify-center gap-2 bg-black text-white font-manrope text-[11px] uppercase tracking-[0.18em] font-medium px-3 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Bag ({totalItems})</span>
          </button>
        </div>

        {/* Primary Navigation */}
        <div className="mt-6">
          <p className="font-manrope text-[10px] uppercase tracking-[0.32em] text-dark/45 mb-2.5">
            Catalog &amp; Silhouettes
          </p>

          <nav className="flex flex-col divide-y divide-black/[0.06]" aria-label="Catalog navigation">
            {primaryMenuItems.map((item, i) => (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => handleLinkClick(item.path)}
                className={`group flex items-center justify-between gap-3 py-3.5 min-h-[58px] transition-all duration-300 ${
                  isOpen ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
                }`}
                style={{ transitionDelay: `${isOpen ? 60 + i * 40 : 0}ms` }}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-3">
                    <span className="font-manrope text-[10px] tracking-[0.2em] text-dark/40 group-hover:text-black shrink-0 tabular-nums">
                      {item.num}
                    </span>
                    <span className="font-editorial font-light text-2xl sm:text-[1.95rem] leading-tight tracking-[-0.01em] text-dark group-hover:italic group-hover:translate-x-1 transition-all duration-300 block truncate">
                      {item.name}
                    </span>
                  </div>
                  <span className="font-manrope font-light text-[11px] tracking-[0.06em] text-dark/45 block mt-0.5 pl-7 truncate">
                    {item.subtitle}
                  </span>
                </div>

                <span className="font-manrope text-[10px] uppercase tracking-[0.2em] text-dark/55 group-hover:text-black transition-colors duration-300 whitespace-nowrap shrink-0">
                  {item.badge}
                </span>
              </Link>
            ))}
          </nav>
        </div>

        {/* Secondary Navigation */}
        <div className="mt-6 pt-5 border-t border-black/10">
          <p className="font-manrope text-[10px] uppercase tracking-[0.32em] text-dark/45 mb-2.5">
            Archive Directory
          </p>

          <div className="flex flex-col divide-y divide-black/[0.05]">
            {otherMenuItems.map((item, i) => (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => handleLinkClick(item.path)}
                className={`group flex items-center justify-between gap-3 py-2.5 min-h-[48px] transition-all duration-300 ${
                  isOpen ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
                }`}
                style={{ transitionDelay: `${isOpen ? 200 + i * 35 : 0}ms` }}
              >
                <div className="min-w-0">
                  <span className="font-editorial font-normal text-lg tracking-[-0.005em] text-dark/90 group-hover:text-black group-hover:translate-x-1 transition-all duration-300 block truncate">
                    {item.name}
                  </span>
                  <span className="font-manrope font-light text-[11px] text-dark/45 block truncate">
                    {item.subtitle}
                  </span>
                </div>
                <span className="font-manrope text-xs text-dark/35 group-hover:text-black transition-colors duration-300 shrink-0">
                  →
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="mt-auto pt-6 border-t border-black/10">
          <div className="flex flex-wrap gap-4 text-sm font-manrope text-dark/55 mb-2">
            <a
              href="https://www.instagram.com/skauns.25"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-black transition-colors duration-200 text-[11px] uppercase tracking-[0.22em] link-underline font-medium text-dark min-h-[36px] flex items-center"
            >
              Instagram (@skauns.25) ↗
            </a>
          </div>
          <p className="font-manrope text-[11px] text-dark/45 tracking-[0.14em]">
            skauns.help@gmail.com · +91 85957 75883 · NIT Faridabad, Haryana – 121001
          </p>
        </div>
      </aside>
    </>
  );
}
