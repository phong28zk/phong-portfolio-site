/**
 * TNP28 brand wordmark — the angular accent logo (Tran Nam Phong, race No.28).
 * Raster mark with a transparent background so it sits on any surface; `className`
 * controls the size (use a height + `w-auto` to keep the wide aspect ratio).
 */
export function BrandLogo({ className }: { className?: string }) {
  return <img src="/media/tnp28-logo.png" alt="TNP28" className={className} draggable={false} />
}
