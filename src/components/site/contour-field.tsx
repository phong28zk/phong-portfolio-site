import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { useReducedMotion } from '../../lib/use-reduced-motion'
import { CONTOUR_FRAGMENT, CONTOUR_VERTEX } from './contour-field-shader'

// The shader is drawn at a fraction of the screen size and stretched by CSS: hairlines survive the softening, and the
// cost stays a few percent of a full-resolution pass.
const RENDER_SCALE = 0.5
const MAX_FPS = 30
const GOLD = [0.933, 0.702, 0] // --color-accent
const LINE_ALPHA = 0.085
const LINE_ALPHA_NEAR_POINTER = 0.1
/** Seconds of field time at which the still frame (reduced motion) is taken. */
const STILL_TIME = 40

/**
 * Fixed, full-viewport layer of slowly drifting topographic contour lines behind the page. Sits below normal content
 * (negative z-index, above the page colour), so pages let it show through by not painting their own background.
 * Paused while the tab is hidden or the race-start intro is covering the screen, a single frame under reduced motion,
 * an SVG drift when WebGL2 is unavailable.
 */
export function ContourField() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      premultipliedAlpha: true,
    })
    const program = gl ? buildProgram(gl) : null
    if (!gl || !program) {
      setFallback(true)
      return
    }

    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const u = {
      res: uniform('uRes'),
      time: uniform('uTime'),
      scroll: uniform('uScroll'),
      pointer: uniform('uPointer'),
      pointerAmount: uniform('uPointerAmount'),
      color: uniform('uColor'),
      base: uniform('uBase'),
      boost: uniform('uBoost'),
    }
    gl.useProgram(program)
    gl.uniform3f(u.color, GOLD[0], GOLD[1], GOLD[2])
    gl.uniform1f(u.base, LINE_ALPHA)
    gl.uniform1f(u.boost, LINE_ALPHA_NEAR_POINTER - LINE_ALPHA)
    gl.clearColor(0, 0, 0, 0)

    let time = reduced ? STILL_TIME : 0
    let pointerAmount = 0
    const pointer = { x: -9999, y: -9999, targetX: -9999, targetY: -9999, inside: false }

    const draw = () => {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(u.time, time)
      gl.uniform1f(u.scroll, window.scrollY / Math.max(window.innerHeight, 1))
      gl.uniform2f(u.pointer, pointer.x, pointer.y)
      gl.uniform1f(u.pointerAmount, pointerAmount)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const resize = () => {
      canvas.width = Math.max(2, Math.round(window.innerWidth * RENDER_SCALE))
      canvas.height = Math.max(2, Math.round(window.innerHeight * RENDER_SCALE))
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(u.res, canvas.width, canvas.height)
      draw()
    }
    resize()
    window.addEventListener('resize', resize)

    const onLost = (event: Event) => {
      event.preventDefault()
      setFallback(true)
    }
    canvas.addEventListener('webglcontextlost', onLost)

    let teardownMotion = () => {}
    if (!reduced) {
      const onMove = (event: PointerEvent) => {
        pointer.targetX = event.clientX * RENDER_SCALE
        pointer.targetY = (window.innerHeight - event.clientY) * RENDER_SCALE
        if (!pointer.inside) {
          pointer.x = pointer.targetX
          pointer.y = pointer.targetY
          pointer.inside = true
        }
      }
      const onLeave = () => {
        pointer.inside = false
      }
      window.addEventListener('pointermove', onMove, { passive: true })
      document.documentElement.addEventListener('pointerleave', onLeave)

      let last = 0
      const frame = 1 / MAX_FPS
      const tick = (now: number) => {
        const dt = now - last
        if (dt < frame) return
        last = now
        if (document.hidden || document.documentElement.dataset.intro === 'running') return
        time += Math.min(dt, 0.1)
        pointer.x += (pointer.targetX - pointer.x) * 0.12
        pointer.y += (pointer.targetY - pointer.y) * 0.12
        pointerAmount += ((pointer.inside ? 1 : 0) - pointerAmount) * 0.08
        draw()
      }
      gsap.ticker.add(tick)

      teardownMotion = () => {
        gsap.ticker.remove(tick)
        window.removeEventListener('pointermove', onMove)
        document.documentElement.removeEventListener('pointerleave', onLeave)
      }
    }

    return () => {
      teardownMotion()
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('webglcontextlost', onLost)
      // The context itself stays with the canvas (a re-run for reduced motion must be able to reuse it).
      gl.deleteProgram(program)
    }
  }, [reduced])

  if (fallback) return <ContourFallback animated={!reduced} />

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />
}

function buildProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null
  }
  const vertex = compile(gl.VERTEX_SHADER, CONTOUR_VERTEX)
  const fragment = compile(gl.FRAGMENT_SHADER, CONTOUR_FRAGMENT)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

// ---- fallback --------------------------------------------------------------------------------------------------

const FALLBACK_LOOPS = 11

/** Concentric wobbly loops around two centres, so the static picture still reads as a contour map. */
function contourPaths(): string[] {
  const centres = [
    { x: 1180, y: 330, r: 80, step: 58, phase: 0.6 },
    { x: 330, y: 700, r: 60, step: 44, phase: 2.1 },
  ]
  return centres.flatMap((c) =>
    Array.from({ length: FALLBACK_LOOPS }, (_, i) => {
      const radius = c.r + i * c.step
      const points = Array.from({ length: 96 }, (_, k) => {
        const angle = (k / 96) * Math.PI * 2
        const wobble = 1 + 0.16 * Math.sin(angle * 3 + c.phase + i * 0.35) + 0.07 * Math.sin(angle * 5 - c.phase * 2 + i * 0.2)
        return `${(c.x + Math.cos(angle) * radius * wobble * 1.25).toFixed(1)},${(c.y + Math.sin(angle) * radius * wobble).toFixed(1)}`
      })
      return `M${points.join('L')}Z`
    }),
  )
}

function ContourFallback({ animated }: { animated: boolean }) {
  const paths = useMemo(contourPaths, [])
  return (
    <svg
      aria-hidden
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none fixed inset-0 -z-10 h-full w-full ${animated ? 'contour-fallback-drift' : ''}`}
    >
      <g fill="none" stroke="var(--color-accent)" strokeOpacity={LINE_ALPHA} strokeWidth={1.2}>
        {paths.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  )
}
