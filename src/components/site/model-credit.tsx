const MODEL_URL = 'https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383'
const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/'

/**
 * Attribution required by the model's CC BY 4.0 licence: title, author, source,
 * licence and an indication of changes. Fixed in the bottom-left corner of every
 * route. The box ignores the pointer so it never blocks content under it; only
 * the links take clicks. It sits below the nav, menu overlay and route
 * transition. The crediting does not grant any right over the Red Bull marks,
 * hence the unofficial-site line.
 */
export function ModelCredit() {
  return (
    <aside
      aria-label="Credits"
      className="pointer-events-none fixed left-3 max-w-[min(30rem,calc(100vw-1.5rem))] rounded-sm border border-line-strong bg-bg px-2.5 py-1.5 font-mono text-[0.68rem] leading-snug text-muted bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:left-4"
      style={{ zIndex: 'calc(var(--z-nav) - 5)' }}
    >
      <p>
        3D model{' '}
        <a
          href={MODEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto text-accent underline underline-offset-2 hover:text-accent-hi"
        >
          2026 Redbull RB22
        </a>{' '}
        by Dave Love SketchFab,{' '}
        <a
          href={LICENSE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto text-accent underline underline-offset-2 hover:text-accent-hi"
        >
          CC BY 4.0
        </a>
        . Modified (optimised, wheels separated).
      </p>
      <p className="mt-0.5 text-silver">Unofficial fan site, not affiliated with Red Bull.</p>
    </aside>
  )
}
