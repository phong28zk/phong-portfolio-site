import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LAUNCH_AT, REV_AT, SWAP_AT, getPitStop, getPitStopSettings, setPitStopSettings } from './pit-stop-controller'
import type { PitStopSettings, PitStopStatus } from './pit-stop-controller'
import { INTRO_PLAYED_KEY } from './race-start-intro'
import { TYRE_COMPOUNDS, TYRE_COMPOUND_INFO } from './tyre-compound'
import { describeWeather, getWeatherReading, refreshWeather, trackState } from './tyre-weather'
import type { WeatherReading } from './tyre-weather'

/** Length of a whole run when none has been played yet (the real value comes from the timeline once it exists). */
const ESTIMATED_DURATION = LAUNCH_AT + 2.35
const SPEEDS = [0.1, 0.25, 0.5, 1]
/** Every place on the site that starts the pit-stop transition: they all navigate through the router. */
const TRIGGERS = [
  { to: '/', label: 'Home', where: 'logo ở thanh trên, menu toàn màn hình, footer, nút "Back home"' },
  { to: '/on-track', label: 'On Track', where: 'nút ở hero trang chủ, menu, footer' },
  { to: '/off-track', label: 'Off Track', where: 'menu, footer' },
  { to: '/garage', label: 'Garage', where: 'menu, footer' },
  { to: '/contact', label: 'Contact', where: 'menu, footer, nút cuối trang On Track / Off Track / Garage' },
] as const

const trackLabel = { dry: 'đường khô: slick S/M/H ngẫu nhiên', damp: 'đường ướt nhẹ: Inter', wet: 'mưa to: Wet' } as const

const button = 'clip-chamfer px-4 py-2.5 font-mono text-[0.7rem] uppercase tracking-[0.16em] transition-colors duration-200 disabled:opacity-40'
const idle = `${button} bg-surface text-ink hover:bg-line`
const active = `${button} bg-accent text-bg`

/**
 * Hidden preview of the pit-stop transition (`/pit-lab`, noindex, not linked from the site): replay it without navigating,
 * pause and scrub it, slow it down, choose the compound of the fresh tyres, and a list of every trigger that starts it.
 * The settings apply to real navigations too, so each trigger can be checked in slow motion.
 */
export function PitLabPage() {
  const [status, setStatus] = useState<PitStopStatus | null>(null)
  const [settings, setSettings] = useState<PitStopSettings>(() => getPitStopSettings())
  const [reducedMotion, setReducedMotion] = useState(false)
  /** undefined while loading, null when it could not be fetched. */
  const [weather, setWeather] = useState<WeatherReading | null | undefined>(undefined)

  useEffect(() => {
    // Shows the stored reading at once (if there is one), then the refreshed one; set after mount so it matches the server render.
    setWeather(getWeatherReading() ?? undefined)
    void refreshWeather().then(setWeather)
  }, [])

  useEffect(() => {
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const poll = () => setStatus(getPitStop()?.status() ?? null)
    poll()
    const id = window.setInterval(poll, 80)
    return () => window.clearInterval(id)
  }, [])

  const choose = (patch: Partial<PitStopSettings>) => {
    setPitStopSettings(patch)
    setSettings({ ...getPitStopSettings() })
  }
  const controls = getPitStop()
  const duration = status?.duration || ESTIMATED_DURATION
  const mark = (at: number) => `${Math.min(100, (at / duration) * 100)}%`

  return (
    <main className="relative min-h-screen bg-bg px-6 pb-48 pt-28 text-ink">
      <div className="mx-auto flex max-w-3xl flex-col gap-10">
        <header>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent">Pit Lab // chỉ để kiểm tra</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,6vw,3.5rem)] font-extrabold uppercase tracking-[-0.03em]">
            Pit-stop transition
          </h1>
          <p className="mt-4 max-w-xl text-balance text-muted">
            Chạy lại màn pit stop ngay trên trang này, tạm dừng và kéo từng khung để xem lốp S cũ được tháo ra và lốp mới lắp vào
            (loại lốp mới theo thời tiết nơi bạn đang ở).
            Màn pit stop phủ kín màn hình nên thanh điều khiển luôn nằm trên cùng, ở đáy.
          </p>
          {reducedMotion && (
            <p className="mt-4 border border-accent/60 p-3 font-mono text-xs text-accent">
              Máy đang bật "giảm chuyển động" nên màn pit stop bị tắt hoàn toàn trên toàn site; tắt tuỳ chọn đó để xem.
            </p>
          )}
          {!reducedMotion && status && !status.hasScene && (
            <p className="mt-4 border border-line p-3 font-mono text-xs text-silver">
              Xe 3D chưa tải xong (chờ vài giây, sau intro). Chưa có xe 3D thì chỉ chạy bản ảnh tĩnh, không có đổi lốp.
            </p>
          )}
        </header>

        <section aria-labelledby="lab-settings" className="flex flex-col gap-5">
          <h2 id="lab-settings" className="font-mono text-xs uppercase tracking-[0.24em] text-silver">Cài đặt (áp dụng cả khi bấm link thật)</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-silver">Lốp mới</span>
            <button type="button" className={settings.compound === 'auto' ? active : idle} onClick={() => choose({ compound: 'auto' })}>
              Theo thời tiết
            </button>
            {TYRE_COMPOUNDS.map((c) => (
              <button key={c} type="button" className={settings.compound === c ? active : idle} onClick={() => choose({ compound: c })}>
                <span style={{ color: settings.compound === c ? undefined : TYRE_COMPOUND_INFO[c].css }}>●</span> {TYRE_COMPOUND_INFO[c].label}
              </button>
            ))}
          </div>
          <p data-weather className="font-mono text-xs text-silver">
            {weather === undefined
              ? 'Thời tiết: đang lấy theo vị trí của bạn…'
              : weather === null
                ? 'Thời tiết: không lấy được (offline hoặc bị chặn), nên lốp mới là một loại slick ngẫu nhiên.'
                : `Thời tiết${weather.city ? ` ở ${weather.city}` : ''}: ${describeWeather(weather.code)}, ${weather.temperature.toFixed(0)}°C, mưa ${weather.precipitation} mm → ${trackLabel[trackState(weather)]}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-silver">Tốc độ</span>
            {SPEEDS.map((s) => (
              <button key={s} type="button" className={settings.timeScale === s ? active : idle} onClick={() => choose({ timeScale: s })}>
                {s}×
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="lab-triggers" className="flex flex-col gap-4">
          <h2 id="lab-triggers" className="font-mono text-xs uppercase tracking-[0.24em] text-silver">Mọi trigger thật</h2>
          <p className="text-sm text-muted">
            Mọi lần chuyển trang qua router đều chạy màn pit stop: các liên kết dưới đây, nút Back/Forward của trình duyệt, và cả khi
            bấm lại liên kết của đúng trang đang mở. Mở hoặc tải lại trang thì không chạy pit stop.
          </p>
          <ul className="flex flex-col gap-2">
            {TRIGGERS.map((t) => (
              <li key={t.to} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2">
                <Link to={t.to} data-cursor className="w-28 font-mono text-sm uppercase tracking-[0.14em] text-accent hover:underline">
                  {t.label} →
                </Link>
                <span className="text-sm text-muted">{t.where}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <button
              type="button"
              className={idle}
              onClick={() => {
                try {
                  sessionStorage.removeItem(INTRO_PLAYED_KEY)
                } catch {
                  /* storage blocked: the intro then replays on every full load anyway */
                }
                window.location.assign('/')
              }}
            >
              Xem lại intro khởi đầu
            </button>
            <span className="text-sm text-muted">Mở trang đầu lần đầu trong phiên chạy intro đèn xuất phát, không phải pit stop.</span>
          </div>
        </section>
      </div>

      {/* Above the transition layers (z 70) so it stays usable while the stop covers the page. */}
      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 px-6 pb-5 pt-4 backdrop-blur" style={{ zIndex: 80 }}>
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={active} disabled={!controls} onClick={() => controls?.replay()}>
              ▶ Chạy
            </button>
            <button type="button" className={idle} disabled={!status?.hasRun} onClick={() => controls?.setPaused(!status?.paused)}>
              {status?.paused ? 'Tiếp tục' : 'Tạm dừng'}
            </button>
            <button type="button" className={idle} disabled={!status?.hasRun} onClick={() => controls?.stop()}>
              ■ Dừng
            </button>
            <span className="ml-auto font-mono text-xs tabular-nums text-silver">
              {(status?.time ?? 0).toFixed(2)}s / {duration.toFixed(2)}s
              {status?.compound ? ` · S → ${TYRE_COMPOUND_INFO[status.compound].letter}` : ''}
            </span>
          </div>
          <div className="relative pb-5">
            <input
              type="range"
              min={0}
              max={duration}
              step={0.01}
              value={Math.min(status?.time ?? 0, duration)}
              disabled={!status?.hasRun}
              aria-label="Vị trí trên timeline pit stop"
              className="w-full accent-[var(--color-accent)]"
              onChange={(e) => {
                controls?.seek(Number(e.target.value))
                setStatus(controls?.status() ?? null)
              }}
            />
            {[
              { at: SWAP_AT, label: 'đổi lốp' },
              { at: REV_AT, label: 'rồ ga' },
              { at: LAUNCH_AT, label: 'xuất phát' },
            ].map((m) => (
              <span
                key={m.label}
                className="absolute bottom-0 -translate-x-1/2 font-mono text-[0.58rem] uppercase tracking-[0.12em] text-silver"
                style={{ left: mark(m.at) }}
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
