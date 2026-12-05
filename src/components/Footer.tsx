import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { playTactileClick } from '../utils/audio';
import { requestOpenCookieBanner } from '../services/visitorAnalytics';

export default function Footer() {
  const { products, categories } = useStore();
  const handleAnchorClick = (path: string) => {
    playTactileClick();
    if (path.includes('#')) {
      const targetId = path.split('#')[1];
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const shopLinks = [
    { name: `Shop All (${products.length} Cuts)`, path: '/collection' },
    { name: 'Trending Now', path: '/trending' },
    ...categories.map((cat) => ({
      name: `${cat.name} (${products.filter((p) => p.category === cat.id).length})`,
      path: `/collection?category=${encodeURIComponent(cat.id)}`,
    })),
  ];

  const infoLinks = [
    { name: 'Fit Advisor (Size Guide)', path: '/#fit-advisor' },
    { name: 'The Manifesto', path: '/about' },
    { name: 'Direct Comms Desk', path: '/contact' },
    { name: 'Syndicate Bag', path: '/cart' },
  ];

  const legalLinks = [
    { name: 'Terms of Service', path: '/terms' },
    { name: 'Privacy Policy', path: '/privacy' },
    { name: 'Refund & Cancellation', path: '/refund-policy' },
    { name: 'Shipping & Delivery', path: '/shipping-policy' },
  ];
  return (
    <footer className="bg-white text-dark relative overflow-hidden">
      {/* Top border accent */}
      <div className="w-full h-[1px] bg-black/[0.07]" />

      <div className="max-w-[1400px] mx-auto px-5 sm:px-10 pt-14 sm:pt-24 pb-8 relative z-10">
        {/* Top section — Logo + tagline */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-10 sm:gap-12 mb-12 sm:mb-20">
          <div className="max-w-xs">
            <Link to="/" className="inline-block mb-4 group">
              <img
                src="/logo.png"
                alt="SKAUNS"
                loading="lazy"
                decoding="async"
                className="h-8 sm:h-9 w-auto object-contain invert group-hover:opacity-55 transition-opacity duration-400"
              />
            </Link>
            <p className="font-mono text-dark/45 text-xs leading-[1.8]">
              Modern silhouette. Brutalist individuality.<br />
              Engineered for those who reject the ordinary.
            </p>
            <p className="font-mono text-dark/55 text-[11px] mt-2.5">
              Help: <a href="mailto:skauns.help@gmail.com" className="underline hover:text-black font-bold">skauns.help@gmail.com</a>
            </p>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 sm:gap-12">
            <div>
              <h4 className="font-mono text-[9px] uppercase tracking-[0.35em] text-dark/35 mb-4">Shop</h4>
              <ul className="flex flex-col gap-2.5">
                {shopLinks.map((item) => (
                  <li key={item.name}>
                    <Link
                      to={item.path}
                      onClick={() => handleAnchorClick(item.path)}
                      className="font-mono text-xs text-dark/55 hover:text-dark transition-colors duration-300 link-underline inline-block py-0.5"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-mono text-[9px] uppercase tracking-[0.35em] text-dark/35 mb-4">Info</h4>
              <ul className="flex flex-col gap-2.5">
                {infoLinks.map((item) => (
                  <li key={item.name}>
                    <Link
                      to={item.path}
                      onClick={() => handleAnchorClick(item.path)}
                      className="font-mono text-xs text-dark/55 hover:text-dark transition-colors duration-300 link-underline inline-block py-0.5"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-mono text-[9px] uppercase tracking-[0.35em] text-dark/35 mb-4">Legal &amp; Policies</h4>
              <ul className="flex flex-col gap-2.5">
                {legalLinks.map((item) => (
                  <li key={item.name}>
                    <Link
                      to={item.path}
                      onClick={() => handleAnchorClick(item.path)}
                      className="font-mono text-xs text-dark/55 hover:text-dark transition-colors duration-300 link-underline inline-block py-0.5"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-mono text-[9px] uppercase tracking-[0.35em] text-dark/35 mb-4">Connect</h4>
              <ul className="flex flex-col gap-2.5">
                <li>
                  <a
                    href="https://www.instagram.com/skauns.25"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs text-dark hover:text-black transition-colors duration-300 link-underline font-bold inline-block py-0.5"
                  >
                    Instagram (@skauns.25) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="mailto:skauns.help@gmail.com"
                    className="font-mono text-xs text-dark/55 hover:text-dark transition-colors duration-300 link-underline inline-block py-0.5"
                  >
                    Direct Email Support
                  </a>
                </li>
                <li>
                  <Link
                    to="/contact"
                    className="font-mono text-xs text-dark/55 hover:text-dark transition-colors duration-300 link-underline inline-block py-0.5"
                  >
                    Comms Terminal
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Payment Gateways & Compliance Trust Bar */}
        <div className="py-5 sm:py-6 border-t border-black/[0.06] flex flex-col md:flex-row justify-between items-center gap-3.5 text-xs font-manrope text-center md:text-left">
          <div className="flex items-center justify-center gap-2 text-dark/55 text-[11px] font-light tracking-[0.14em]">
            <span>Encrypted 256-Bit SSL Checkout · PCI-DSS Level 1 Compliant</span>
          </div>
          <div className="flex flex-wrap justify-center items-center gap-3 text-[10px] font-manrope font-normal text-dark/55 uppercase tracking-[0.2em]">
            <span>UPI</span>
            <span aria-hidden="true">·</span>
            <span>RuPay</span>
            <span aria-hidden="true">·</span>
            <span>Visa</span>
            <span aria-hidden="true">·</span>
            <span>Mastercard</span>
            <span aria-hidden="true">·</span>
            <span>NetBanking</span>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-5 border-t border-black/[0.06] flex flex-col sm:flex-row justify-between items-center gap-3.5 text-center sm:text-left">
          <p className="font-manrope font-light text-dark/45 text-[10px] tracking-[0.16em]">
            © 2026 SKAUNS Apparel (Kartikane Parihar) · Faridabad, Haryana, India.
          </p>
          <div className="flex flex-wrap justify-center items-center gap-3 sm:gap-5 font-manrope text-[10px] text-dark/50 uppercase tracking-[0.2em]">
            <Link to="/privacy" className="hover:text-black transition-colors duration-300">Privacy</Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms" className="hover:text-black transition-colors duration-300">Terms</Link>
            <span aria-hidden="true">·</span>
            <Link to="/refund-policy" className="hover:text-black transition-colors duration-300">Refund Policy</Link>
            <span aria-hidden="true">·</span>
            <Link to="/shipping-policy" className="hover:text-black transition-colors duration-300">Shipping</Link>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                playTactileClick();
                requestOpenCookieBanner();
              }}
              className="hover:text-black transition-colors duration-300 uppercase tracking-[0.2em] cursor-pointer"
            >
              Cookies
            </button>
          </div>
        </div>
      </div>

      {/* Running marquee at very bottom */}
      <div className="w-full bg-[#0a0a0a] mt-8 py-3 overflow-hidden">
        <div className="marquee flex w-max whitespace-nowrap font-manrope font-light text-[10px] sm:text-[11px] text-white/45 uppercase tracking-[0.34em]">
          {Array(8).fill(null).map((_, i) => (
            <span key={i} className="px-8">SKAUNS 2026 · Destroy The Norm · SS26 Archive · Avant Streetwear ·</span>
          ))}
        </div>
      </div>
    </footer>
  );
}
