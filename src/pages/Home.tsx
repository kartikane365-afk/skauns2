import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { CategoryCarousel } from '../components/CategoryCarousel';
import { CategorySelector } from '../components/CategorySelector';
import { TrendingSection } from '../components/TrendingSection';
import FitAdvisor from '../components/FitAdvisor';
import { dispatchContactInquiryToAdmin } from '../services/adminDispatcher';
import { useStore } from '../context/StoreContext';
import { useNavTheme } from '../context/NavThemeContext';
import { HeroBannerSlide } from '../components/HeroBannerSlide';
import { cleanEditorialMeta } from '../utils/bannerFormatHelper';
import {
  PRIORITY_HERO_SLIDE_COUNT,
  getPriorityHeroPreloadUrls,
} from '../utils/imagePriorityHelper';

const codeOfConduct = [
  { num: '01', text: 'Wear it until it breaks.', sub: 'Built for longevity — not seasons.' },
  { num: '02', text: 'Do not iron. Let it wrinkle.', sub: 'Imperfection is the aesthetic.' },
  { num: '03', text: 'If they stare, let them.', sub: 'Visibility is power.' },
  { num: '04', text: 'Black is the only color.', sub: 'The absence of compromise.' },
];

export default function Home() {
  useScrollReveal();
  const { categories, sectionBanners, heroSlides, getSectionProducts } = useStore();
  const { setHeroTheme } = useNavTheme();

  const [commsSubmitted, setCommsSubmitted] = useState(false);
  const [commsForm, setCommsForm] = useState({ name: '', email: '', message: '' });
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterUnlocked, setNewsletterUnlocked] = useState(false);

  const handleHomeCommsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void dispatchContactInquiryToAdmin(commsForm);
    setCommsSubmitted(true);
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterUnlocked(true);
    setNewsletterEmail('');
  };

  const [cardsPerView, setCardsPerView] = useState(() => {
    if (typeof window === 'undefined') return 4;
    if (window.innerWidth < 640) return 1;
    if (window.innerWidth < 1024) return 2;
    return 4;
  });

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 640) setCardsPerView(1);
      else if (window.innerWidth < 1024) setCardsPerView(2);
      else setCardsPerView(4);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [currentHeroSlide, setCurrentHeroSlide] = useState(0);
  const [prevHeroIdx, setPrevHeroIdx] = useState<number | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [heroWarmupReady, setHeroWarmupReady] = useState(false);
  const loadedPrioritySlidesRef = useRef<Set<number>>(new Set());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [heroTouchStart, setHeroTouchStart] = useState<number | null>(null);

  const expectedPriorityCount = Math.min(PRIORITY_HERO_SLIDE_COUNT, heroSlides.length);

  const handlePrioritySlideLoad = useCallback(
    (slideIndex: number) => {
      if (heroWarmupReady) return;
      loadedPrioritySlidesRef.current.add(slideIndex);
      if (loadedPrioritySlidesRef.current.size >= expectedPriorityCount) {
        const trigger = () => setHeroWarmupReady(true);
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number })
            .requestIdleCallback(trigger, { timeout: 1500 });
        } else {
          setTimeout(trigger, 450);
        }
      }
    },
    [expectedPriorityCount, heroWarmupReady]
  );

  // Dynamically preload the first 3 hero slides if Admin reordered or replaced them
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const urls = getPriorityHeroPreloadUrls(heroSlides, PRIORITY_HERO_SLIDE_COUNT);
    const appended: HTMLLinkElement[] = [];

    for (const url of urls) {
      const existing = Array.from(document.head.querySelectorAll('link[rel="preload"][as="image"]'))
        .some((link) => link.getAttribute('href') === url);
      if (!existing) {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'image';
        link.href = url;
        link.setAttribute('fetchpriority', 'high');
        document.head.appendChild(link);
        appended.push(link);
      }
    }

    return () => {
      for (const link of appended) {
        link.remove();
      }
    };
  }, [heroSlides]);

  // Safety fallback: warm up remaining slides 4..11 quietly after initial critical load settles
  useEffect(() => {
    if (heroWarmupReady || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      setHeroWarmupReady(true);
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [heroWarmupReady]);

  // Clamp hero slide index if slides were deleted in Admin
  useEffect(() => {
    if (currentHeroSlide >= heroSlides.length) {
      setCurrentHeroSlide(0);
    }
  }, [heroSlides.length, currentHeroSlide]);

  // Synchronize active hero slide theme with floating transparent Navbar
  useEffect(() => {
    const activeSlide = heroSlides[currentHeroSlide];
    setHeroTheme(activeSlide?.theme === 'light' ? 'light' : 'dark');
  }, [currentHeroSlide, heroSlides, setHeroTheme]);

  const resetTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (heroSlides.length <= 1) return;
    timerRef.current = setInterval(() => {
      goToSlide((prev: number) => (prev + 1) % heroSlides.length);
    }, 7500);
  };

  const goToSlide = (getNext: (prev: number) => number) => {
    if (transitioning || heroSlides.length <= 1) return;
    setTransitioning(true);
    setPrevHeroIdx(currentHeroSlide);
    const next = getNext(currentHeroSlide);
    setCurrentHeroSlide(next);
    setTimeout(() => {
      setPrevHeroIdx(null);
      setTransitioning(false);
    }, 900);
  };

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    timerRef.current = setInterval(() => {
      goToSlide((prev: number) => (prev + 1) % heroSlides.length);
    }, 7500);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHeroSlide, heroSlides.length]);

  const nextHeroSlide = () => {
    resetTimer();
    goToSlide((prev: number) => (prev + 1) % heroSlides.length);
  };
  const prevHeroSlide = () => {
    resetTimer();
    goToSlide((prev: number) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    setHeroTouchStart(e.touches[0].clientX);
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (heroTouchStart === null) return;
    const deltaX = e.changedTouches[0].clientX - heroTouchStart;
    if (deltaX > 45) {
      prevHeroSlide();
    } else if (deltaX < -45) {
      nextHeroSlide();
    }
    setHeroTouchStart(null);
  };

  return (
    <div className="bg-white min-h-screen">

      {/* ═══════════════════════════════════════ */}
      {/* 1. HERO SECTION                         */}
      {/* ═══════════════════════════════════════ */}
      <section className="relative w-full overflow-hidden bg-black !mb-0 pt-0">
        <div
          onTouchStart={handleHeroTouchStart}
          onTouchEnd={handleHeroTouchEnd}
          className="relative w-full h-[84svh] min-h-[540px] max-h-[820px] sm:h-auto sm:aspect-[2432/1408] sm:min-h-[640px] md:min-h-[760px] bg-black overflow-hidden"
        >

          {/* Slides — Priority first 3 eager, slides 4..11 staged after critical load */}
          {heroSlides.map((slide, idx) => (
            <HeroBannerSlide
              key={slide.id}
              slide={slide}
              index={idx}
              totalSlides={heroSlides.length}
              activeIndex={currentHeroSlide}
              prevIndex={prevHeroIdx}
              backgroundWarmupReady={heroWarmupReady}
              onPriorityImageLoad={handlePrioritySlideLoad}
              isActive={currentHeroSlide === idx}
              isPrev={prevHeroIdx === idx}
            />
          ))}

          {/* Navigation Arrows (Subtle translucent luxury controls) */}
          <button
            type="button"
            onClick={prevHeroSlide}
            className="hidden sm:flex absolute left-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 items-center justify-center border border-white/25 bg-black/25 backdrop-blur-xs text-white/85 hover:bg-white hover:text-black hover:border-white transition-all duration-300 font-manrope text-sm cursor-pointer"
            aria-label="Previous Hero Slide"
          >
            ←
          </button>
          <button
            type="button"
            onClick={nextHeroSlide}
            className="hidden sm:flex absolute right-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 items-center justify-center border border-white/25 bg-black/25 backdrop-blur-xs text-white/85 hover:bg-white hover:text-black hover:border-white transition-all duration-300 font-manrope text-sm cursor-pointer"
            aria-label="Next Hero Slide"
          >
            →
          </button>

          {/* Minimal Editorial 11-Slide Switcher Rail — stays left of bottom-right SK monogram */}
          <div className="absolute bottom-3.5 sm:bottom-6 left-5 sm:left-12 lg:left-20 right-24 sm:right-36 flex items-center gap-2 sm:gap-2.5 z-30">
            <div className="flex sm:hidden items-center gap-1.5 mr-1 shrink-0">
              <button
                type="button"
                onClick={prevHeroSlide}
                className="w-8 h-8 flex items-center justify-center border border-white/25 bg-black/30 backdrop-blur-xs text-white/85 active:bg-white active:text-black transition-colors font-manrope text-xs cursor-pointer"
                aria-label="Previous Hero Slide"
              >
                ←
              </button>
              <button
                type="button"
                onClick={nextHeroSlide}
                className="w-8 h-8 flex items-center justify-center border border-white/25 bg-black/30 backdrop-blur-xs text-white/85 active:bg-white active:text-black transition-colors font-manrope text-xs cursor-pointer"
                aria-label="Next Hero Slide"
              >
                →
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-1 max-w-xl" role="tablist" aria-label="Campaign slides">
              {heroSlides.map((s, idx) => {
                const isActive = currentHeroSlide === idx;
                const cleanLabel = cleanEditorialMeta(s.label);
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={cleanLabel}
                    title={cleanLabel}
                    onClick={() => {
                      resetTimer();
                      setCurrentHeroSlide(idx);
                    }}
                    className={`relative py-3 min-h-[36px] flex items-center cursor-pointer transition-all duration-300 ${
                      isActive ? 'flex-[2.2] min-w-[24px]' : 'flex-1 min-w-[10px]'
                    }`}
                  >
                    <span className="relative block w-full h-[2px] bg-white/25 overflow-hidden">
                      {isActive && (
                        <span
                          key={`progress-${currentHeroSlide}`}
                          className="absolute inset-0 bg-white origin-left"
                          style={{ animation: 'lineGrow 7.5s linear forwards' }}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="hidden md:inline-block font-manrope font-light text-[10px] uppercase tracking-[0.26em] text-white/75 whitespace-nowrap shrink-0 pl-2">
              {cleanEditorialMeta(heroSlides[currentHeroSlide]?.label || '')}
            </span>
          </div>
        </div>

        {/* TICKER TAPE */}
        <div className="w-full bg-[#0a0a0a] py-3 sm:py-3.5 z-30 relative overflow-hidden -mt-[1px] border-t border-white/10">
          <div className="marquee-fast flex w-max whitespace-nowrap font-manrope font-light text-[11px] sm:text-xs text-white/80 uppercase tracking-[0.34em]">
            <span className="px-8">Destroy The Norm · Embrace The Chaos · SS26 Archive ·</span>
            <span className="px-8">Destroy The Norm · Embrace The Chaos · SS26 Archive ·</span>
            <span className="px-8">Destroy The Norm · Embrace The Chaos · SS26 Archive ·</span>
            <span className="px-8">Destroy The Norm · Embrace The Chaos · SS26 Archive ·</span>
            <span className="px-8">Destroy The Norm · Embrace The Chaos · SS26 Archive ·</span>
            <span className="px-8">Destroy The Norm · Embrace The Chaos · SS26 Archive ·</span>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════ */}
      {/* CATEGORY SELECTOR                       */}
      {/* ═══════════════════════════════════════ */}
      <CategorySelector />

      {/* ═══════════════════════════════════════ */}
      {/* 2. THE MANIFESTO (WE ARE A SYNDICATE)   */}
      {/* ═══════════════════════════════════════ */}
      <section id="manifesto" className="bg-[#0a0a0a] text-white relative z-20 overflow-hidden -mt-[1px]">
        <div className="max-w-[1400px] mx-auto px-6 sm:px-10 py-14 sm:py-20 relative z-10">
          <div className="reveal-on-scroll opacity-0 translate-y-2 transition-all duration-700 ease-out">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7">
                <p className="font-manrope font-light text-white/50 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase mb-3">
                  The Skauns Manifesto
                </p>
                <h2 className="font-editorial font-light text-4xl sm:text-5xl lg:text-[3.75rem] leading-[1.04] tracking-[-0.015em] text-white !mb-0">
                  <span className="text-white/55">We are not a brand.</span>
                  <br />
                  <span>We are a </span>
                  <span className="italic text-white">Syndicate.</span>
                </h2>
              </div>
              <div className="lg:col-span-5">
                <div className="border-t lg:border-t-0 lg:border-l border-white/15 pt-5 lg:pt-0 lg:pl-8">
                  <p className="font-manrope font-light text-xs sm:text-sm text-white/65 leading-[1.8] mb-5">
                    You don&apos;t wear our clothes to fit in. You wear them to declare war on the ordinary. Heavyweight fabrics, architectural cuts, zero apologies.
                  </p>
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-3 pb-1 border-b border-white/40 hover:border-white font-manrope text-[11px] uppercase tracking-[0.26em] text-white/85 hover:text-white transition-all duration-300 group"
                  >
                    <span>Read Full Manifesto</span>
                    <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═════════════════════════════════════════════════════ */}
      {/* 2B. TRENDING NOW (CURATED & SEQUENCED IN ADMIN)       */}
      {/* ═════════════════════════════════════════════════════ */}
      <TrendingSection />

      {/* ═════════════════════════════════════════════════════ */}
      {/* DYNAMIC CATEGORIES & CAMPAIGN BANNERS (LIVE CMS)      */}
      {/* ═════════════════════════════════════════════════════ */}
      {categories.map((cat, index) => {
        const catProducts = getSectionProducts(cat.id);
        const banner = sectionBanners.find((b) => b.categoryId === cat.id);
        return (
          <CategoryCarousel
            key={cat.id}
            index={index}
            category={cat}
            banner={banner}
            products={catProducts}
            cardsPerView={cardsPerView}
          />
        );
      })}

      {/* ═════════════════════════════════════════════════════ */}
      {/* INTERACTIVE FIT ADVISOR & SIZING MATRIX               */}
      {/* ═════════════════════════════════════════════════════ */}
      <FitAdvisor />

      {/* ═══════════════════════════════════════ */}
      {/* 5. CODE OF CONDUCT                      */}
      {/* ═══════════════════════════════════════ */}
      <section className="bg-[#f9f9f7] py-16 sm:py-28 px-5 sm:px-10 relative overflow-hidden">
        <div className="max-w-[1400px] mx-auto reveal-on-scroll opacity-0 translate-y-12 transition-all duration-1000 ease-out">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-20">
            <div className="lg:col-span-4">
              <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-dark/45 mb-3">
                Principles
              </p>
              <h2 className="font-editorial font-light text-4xl sm:text-6xl lg:text-[4.25rem] leading-[0.98] tracking-[-0.015em] text-black !mb-0">
                <span>The Code</span>
                <br />
                <span className="italic text-black/80">of Conduct</span>
              </h2>
            </div>
            <div className="lg:col-span-8 space-y-0 flex flex-col justify-center">
              {codeOfConduct.map((rule) => (
                <div
                  key={rule.num}
                  className="group flex gap-5 sm:gap-8 items-center py-6 sm:py-7 border-b border-black/[0.08] first:border-t hover:bg-white/70 transition-all duration-500 px-2 sm:px-4 sm:-mx-4"
                >
                  <span className="font-editorial font-light italic text-2xl sm:text-4xl text-black/25 min-w-[2.5rem] sm:min-w-[3rem] select-none group-hover:text-black/55 transition-colors duration-500 tabular-nums">
                    {rule.num}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-editorial font-light text-2xl sm:text-3xl tracking-[-0.01em] text-dark/90 group-hover:text-dark transition-colors duration-300">
                      {rule.text}
                    </p>
                    <p className="font-manrope font-light text-xs text-dark/50 mt-1 tracking-[0.04em]">
                      {rule.sub}
                    </p>
                  </div>
                  <span className="font-manrope text-xs text-black/25 group-hover:text-black/60 transition-colors duration-300 pr-1 sm:pr-2 select-none shrink-0">
                    →
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════ */}
      {/* 6. JOIN THE SYNDICATE                   */}
      {/* ═══════════════════════════════════════ */}
      <section className="bg-white py-16 sm:py-24 px-5 sm:px-10 relative z-20">
        <div className="max-w-3xl mx-auto text-center reveal-on-scroll opacity-0 translate-y-8 transition-all duration-700 ease-out">
          <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-dark/45 mb-2.5">
            Private Dispatch
          </p>
          <h2 className="font-editorial font-light text-4xl sm:text-5xl lg:text-[3.5rem] mb-3.5 leading-[1.02] text-dark tracking-[-0.015em]">
            Join the <span className="italic">Syndicate</span>
          </h2>
          <p className="font-manrope font-light text-dark/55 text-xs sm:text-sm mb-7 max-w-md mx-auto leading-relaxed">
            Early access to limited drops, vault openings, and seasonal release coordinates.
          </p>
          {newsletterUnlocked ? (
            <div className="max-w-md mx-auto border border-black/20 bg-[#fafafa] px-5 py-4 font-manrope text-xs space-y-1">
              <p className="font-medium uppercase tracking-[0.22em] text-black">Transmission Confirmed</p>
              <p className="text-dark/65">
                Privilege code unlocked for checkout: <strong className="text-black">VOID10</strong> (10% off)
              </p>
            </div>
          ) : (
            <form className="flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto" onSubmit={handleNewsletterSubmit}>
              <input
                type="email"
                required
                aria-label="Email address for newsletter"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="your@email.com"
                className="flex-1 bg-[#f9f9f7] border border-black/15 px-4 py-3 min-h-[44px] font-manrope font-light text-xs text-dark placeholder:text-dark/35 outline-none focus:border-black/50 transition-colors"
              />
              <button
                type="submit"
                className="bg-black text-white font-manrope font-medium text-[11px] uppercase tracking-[0.24em] px-6 py-3 min-h-[44px] hover:bg-black/80 transition-all duration-300 cursor-pointer"
              >
                Subscribe
              </button>
            </form>
          )}
          <p className="font-manrope font-light text-[10px] text-dark/40 tracking-[0.12em] mt-4">
            By subscribing you agree to our privacy policy.
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════ */}
      {/* 7. COMMS SECTION                        */}
      {/* ═══════════════════════════════════════ */}
      <section id="comms" className="bg-[#0a0a0a] text-white relative z-20 px-5 sm:px-10 py-16 sm:py-28">
        <div className="max-w-[1400px] mx-auto reveal-on-scroll opacity-0 translate-y-12 transition-all duration-1000 ease-out">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-16 lg:gap-20">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <p className="font-manrope font-light text-white/45 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase mb-3.5">
                Get In Touch
              </p>
              <h2 className="font-editorial font-light text-4xl sm:text-6xl tracking-[-0.015em] leading-[1] mb-5">
                Comms <span className="italic text-white/90">Direct</span>
              </h2>
              <p className="font-manrope font-light text-white/55 text-xs sm:text-sm leading-[1.8] mb-8 sm:mb-10">
                Inquiries regarding sizing, custom allocations, or collaborations. Response within 24 hours.
              </p>
              <div className="space-y-6 font-manrope text-sm">
                <div>
                  <p className="text-[10px] text-white/35 tracking-[0.28em] mb-1.5 uppercase">Email</p>
                  <a href="mailto:skauns.help@gmail.com" className="text-sm sm:text-base font-light text-white/85 hover:text-white transition-colors duration-300 link-underline break-all">skauns.help@gmail.com</a>
                </div>
                <div>
                  <p className="text-[10px] text-white/35 tracking-[0.28em] mb-1.5 uppercase">Helpline</p>
                  <a href="tel:+918595775883" className="text-sm sm:text-base font-light text-white/85 hover:text-white transition-colors duration-300 link-underline">+91 85957 75883</a>
                </div>
                <div>
                  <p className="uppercase tracking-[0.28em] text-white/35 text-[10px] mb-1.5">Social</p>
                  <div className="flex flex-wrap gap-4 sm:gap-6 text-white/55">
                    <a
                      href="https://www.instagram.com/skauns.25"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors duration-300 text-xs sm:text-sm link-underline text-white/85 font-normal"
                    >
                      Instagram (@skauns.25) ↗
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-[#111] border border-white/[0.08] p-6 sm:p-10 lg:p-12">
                {commsSubmitted ? (
                  <div className="flex flex-col items-center justify-center h-full min-h-[300px] sm:min-h-[350px] text-center font-manrope">
                    <div className="w-12 h-12 border border-white/20 flex items-center justify-center mb-6">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
                    </div>
                    <h3 className="text-2xl font-editorial font-light tracking-[-0.01em] mb-2">Transmission Received</h3>
                    <p className="text-white/50 font-light mb-8 text-[13px]">We&apos;ll get back to you within 24 hours.</p>
                    <button type="button" onClick={() => setCommsSubmitted(false)} className="text-white/70 text-[11px] hover:text-white transition-colors duration-300 font-manrope uppercase tracking-[0.24em] link-underline min-h-[44px] px-4 cursor-pointer">Send Another</button>
                  </div>
                ) : (
                  <form onSubmit={handleHomeCommsSubmit} className="space-y-6 sm:space-y-7">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7">
                      <div>
                        <label htmlFor="home-comms-name" className="block font-mono uppercase tracking-[0.2em] text-white/35 text-[10px] mb-2">Name</label>
                        <input
                          id="home-comms-name"
                          required
                          type="text"
                          value={commsForm.name}
                          onChange={(e) => setCommsForm({ ...commsForm, name: e.target.value })}
                          className="w-full bg-transparent border-b border-white/15 px-0 py-3 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-white/50 transition-colors font-mono"
                          placeholder="Your name"
                        />
                      </div>
                      <div>
                        <label htmlFor="home-comms-email" className="block font-mono uppercase tracking-[0.2em] text-white/35 text-[10px] mb-2">Email</label>
                        <input
                          id="home-comms-email"
                          required
                          type="email"
                          value={commsForm.email}
                          onChange={(e) => setCommsForm({ ...commsForm, email: e.target.value })}
                          className="w-full bg-transparent border-b border-white/15 px-0 py-3 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-white/50 transition-colors font-mono"
                          placeholder="your@email.com"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="home-comms-message" className="block font-mono uppercase tracking-[0.2em] text-white/35 text-[10px] mb-2">Message</label>
                      <textarea
                        id="home-comms-message"
                        required
                        rows={4}
                        value={commsForm.message}
                        onChange={(e) => setCommsForm({ ...commsForm, message: e.target.value })}
                        className="w-full bg-transparent border-b border-white/15 px-0 py-3 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-white/50 transition-colors resize-none font-mono"
                        placeholder="Your message..."
                      />
                    </div>
                    <button type="submit" className="w-full bg-white text-black py-4 min-h-[48px] font-mono text-xs uppercase tracking-[0.25em] font-bold hover:bg-white/90 transition-all duration-300 mt-2 cursor-pointer">
                      Send Message
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
