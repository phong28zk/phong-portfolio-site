/**
 * Brand mark — a forward-leaning double-chevron / aerofoil silhouette.
 * Reads as a "speed" glyph in McLaren spirit. Uses `currentColor` so the
 * parent's text color controls the fill; stays crisp from ~18px upward.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className={className}
    >
      {/* leading chevron */}
      <path d="M5 8 L15 16 L5 24 L10 24 L20 16 L10 8 Z" fill="currentColor" />
      {/* trailing chevron — offset to read as forward motion */}
      <path d="M14 8 L24 16 L14 24 L19 24 L29 16 L19 8 Z" fill="currentColor" />
    </svg>
  )
}
