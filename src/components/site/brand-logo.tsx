/**
 * TNP28 brand wordmark: D-DIN "TNP" outlined to paths plus the No.28 plate (public/media/tnp28-logo.svg, built by
 * `npm run build:brand`). Transparent background so it sits on any surface; `className` controls the size
 * (use a height + `w-auto` to keep the wide aspect ratio).
 */
export function BrandLogo({ className }: { className?: string }) {
  return <img src="/media/tnp28-logo.svg" alt="TNP28" className={className} draggable={false} />
}
