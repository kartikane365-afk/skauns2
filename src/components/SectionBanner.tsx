import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  splitBannerEditorialHeading,
  toEditorialTitle,
} from '../utils/bannerFormatHelper';

export interface SectionBannerProps {
  title: string;
  categoryName: string;
  gsm: string;
  coolLine: string;
  image: string;
  targetSectionId: string;
  itemCount: number;
  objectPosition?: string;
  formatIndex?: number;
  theme?: 'dark' | 'light';
  ctaLink?: string;
  featuredProductId?: string;
  featuredProductName?: string;
}

export const SectionBanner: React.FC<SectionBannerProps> = ({
  title,
  categoryName,
  gsm,
  coolLine,
  image,
  targetSectionId,
  itemCount,
  objectPosition = 'object-[center_32%]',
  formatIndex = 0,
  theme = 'light',
  ctaLink,
  featuredProductId,
  featuredProductName,
}) => {
  const navigate = useNavigate();
  const { lead, accent } = splitBannerEditorialHeading(title, categoryName);
  const editorialCategory = toEditorialTitle(categoryName);
  const chapterNum = String(formatIndex + 1).padStart(2, '0');
  const isDark = theme === 'dark';

  const handleBannerClick = () => {
    if (ctaLink) {
      navigate(ctaLink);
      return;
    }
    const el = document.getElementById(targetSectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      onClick={handleBannerClick}
      className={`relative w-full h-[320px] sm:h-[380px] md:h-[430px] overflow-hidden border-y select-none cursor-pointer group ${
        isDark ? 'border-white/10 bg-[#0a0a0a]' : 'border-black/[0.08] bg-[#e9eaec]'
      }`}
      aria-label={`SKAUNS ${lead} ${accent} Section Banner`}
    >
      {/* Full-bleed campaign photography */}
      <img
        src={image}
        alt={`SKAUNS ${lead} ${accent} Campaign`}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover ${objectPosition} transition-transform duration-700 ease-out group-hover:scale-[1.025]`}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
      />

      {/* Adaptive editorial scrim preserving subject and SK monogram visibility */}
      {isDark ? (
        <div className="absolute inset-0 bg-gradient-to-t from-black/86 via-black/38 to-black/15 sm:bg-gradient-to-r sm:from-black/84 sm:via-black/36 sm:to-transparent pointer-events-none" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-t from-[#eceee9]/95 via-[#eceee9]/40 to-transparent sm:bg-gradient-to-r sm:from-[#eceee9]/92 sm:via-[#eceee9]/35 sm:to-transparent pointer-events-none" />
      )}

      {/* Unified Format 01: Editorial Luxury Serif (IM Fell English + Manrope) */}
      <div className="absolute inset-0 z-10 max-w-[1400px] mx-auto px-5 sm:px-10 flex items-end sm:items-center justify-between pb-6 sm:pb-0">
        <div className="max-w-sm sm:max-w-md">
          <p
            className={`font-manrope font-normal text-[10px] uppercase tracking-[0.32em] mb-2 ${
              isDark ? 'text-white/65' : 'text-black/55'
            }`}
          >
            Chapter {chapterNum} · {gsm}
          </p>

          <h2
            className={`font-editorial font-normal text-4xl sm:text-5xl lg:text-[3.75rem] leading-[0.98] tracking-[-0.012em] !mb-0 ${
              isDark ? 'text-white' : 'text-[#0a0a0a]'
            }`}
          >
            <span>{lead}</span>{' '}
            <span className={`italic ${isDark ? 'text-white/85' : 'text-black/80'}`}>{accent}</span>
          </h2>

          <p
            className={`font-manrope font-light text-xs leading-relaxed mt-2.5 sm:mt-3 line-clamp-2 ${
              isDark ? 'text-white/75' : 'text-black/65'
            }`}
          >
            {coolLine}
          </p>

          <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-x-6 gap-y-2.5">
            {ctaLink ? (
              <Link
                to={ctaLink}
                onClick={(e) => e.stopPropagation()}
                className={`inline-flex items-center gap-2.5 pb-1 border-b font-manrope font-medium text-[11px] uppercase tracking-[0.22em] transition-colors duration-300 ${
                  isDark
                    ? 'border-white/50 hover:border-white text-white'
                    : 'border-black/45 hover:border-black text-[#0a0a0a]'
                }`}
              >
                <span>Explore {itemCount} Pieces</span>
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </Link>
            ) : (
              <div
                className={`inline-flex items-center gap-2.5 pb-1 border-b font-manrope font-medium text-[11px] uppercase tracking-[0.22em] transition-colors duration-300 ${
                  isDark
                    ? 'border-white/50 group-hover:border-white text-white'
                    : 'border-black/45 group-hover:border-black text-[#0a0a0a]'
                }`}
              >
                <span>Explore {itemCount} Pieces</span>
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </div>
            )}

            {featuredProductId && (
              <Link
                to={`/product/${featuredProductId}`}
                onClick={(e) => e.stopPropagation()}
                className={`inline-flex items-center gap-2 pb-1 border-b font-manrope font-light text-[10px] uppercase tracking-[0.22em] transition-colors duration-300 ${
                  isDark
                    ? 'border-white/30 hover:border-white text-white/80 hover:text-white'
                    : 'border-black/30 hover:border-black text-black/70 hover:text-black'
                }`}
              >
                <span>Shop {featuredProductName || 'Featured Piece'}</span>
                <span>↗</span>
              </Link>
            )}
          </div>
        </div>

        {/* Keep top-right clean when dark campaign image has baked-in SK logo at bottom-right */}
        <div className="hidden lg:block self-start pt-8 text-right font-manrope max-w-[210px]">
          <p
            className={`text-[10px] uppercase tracking-[0.3em] ${
              isDark ? 'text-white/65' : 'text-black/55'
            }`}
          >
            {editorialCategory}
          </p>
          <p
            className={`text-[11px] font-light mt-1 ${
              isDark ? 'text-white/45' : 'text-black/45'
            }`}
          >
            SKAUNS SS26 Archive
          </p>
        </div>
      </div>
    </section>
  );
};
