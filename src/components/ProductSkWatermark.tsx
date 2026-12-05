export const SK_WATERMARK_SRC = '/assets/aistudio/Clean_white_SK_monogram_icon_cf65db34.png';

interface ProductSkWatermarkProps {
  className?: string;
}

/**
 * Renders the SK monogram watermark in the exact bottom-right region
 * matching the marked product-image placement (~13.7% width, right 6.15%, bottom 5.5%).
 */
export function ProductSkWatermark({ className = '' }: ProductSkWatermarkProps) {
  return (
    <img
      src={SK_WATERMARK_SRC}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="lazy"
      decoding="async"
      fetchPriority="low"
      className={`absolute right-[6.15%] bottom-[5.5%] w-[13.7%] aspect-square object-contain pointer-events-none select-none z-[12] drop-shadow-[0_1px_2px_rgba(0,0,0,0.14)] ${className}`}
    />
  );
}
