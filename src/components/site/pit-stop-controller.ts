import { TYRE_COMPOUNDS } from './tyre-compound'
import type { TyreCompound } from './tyre-compound'
import { compoundForWeather, getWeatherReading, refreshWeather } from './tyre-weather'

/** Seconds into the pit-stop timeline: the tyre change, the rear axle revving against the brakes, the launch. */
export const SWAP_AT = 0.85
export const SWAP_LEN = 0.6
export const REV_AT = SWAP_AT + SWAP_LEN + 0.1
export const LAUNCH_AT = REV_AT + 0.5

/**
 * What the next transitions will do. The preview page (`/pit-lab`) changes these; real navigations read them, so every
 * trigger on the site can be inspected in slow motion or with a chosen compound. `auto` = the normal behaviour: the worn
 * Softs are replaced by whatever suits the weather where the visitor is.
 */
export interface PitStopSettings {
  compound: TyreCompound | 'auto'
  timeScale: number
}
const settings: PitStopSettings = { compound: 'auto', timeScale: 1 }

export const getPitStopSettings = (): Readonly<PitStopSettings> => settings
export const setPitStopSettings = (patch: Partial<PitStopSettings>) => {
  Object.assign(settings, patch)
  controls?.applyTimeScale()
}

/** The compound a transition that starts now should fit. */
export const pickCompound = (): TyreCompound => {
  if (settings.compound !== 'auto') return settings.compound
  void refreshWeather() // keeps the reading from going stale; a no-op while it is fresh
  return compoundForWeather(getWeatherReading())
}

export const isTyreCompound = (value: string): value is TyreCompound => (TYRE_COMPOUNDS as readonly string[]).includes(value)

export interface PitStopStatus {
  /** The live 3D car is loaded (without it the transition falls back to the flat image and has no tyre change). */
  hasScene: boolean
  /** A timeline exists: one has been played since the page loaded. */
  hasRun: boolean
  paused: boolean
  /** The timeline is advancing right now. */
  playing: boolean
  time: number
  duration: number
  compound: TyreCompound | null
}

/** What the mounted `RouteTransition` offers the preview page. */
export interface PitStopControls {
  /** Plays the whole transition on the current page, exactly as a navigation would, without navigating. */
  replay(): void
  setPaused(paused: boolean): void
  /** Jumps to a time (seconds) and pauses there. */
  seek(time: number): void
  /** Ends the run at once and clears every layer. */
  stop(): void
  applyTimeScale(): void
  status(): PitStopStatus
}

let controls: PitStopControls | null = null

/** Called by `RouteTransition` while it is mounted (never under reduced motion, where there is no transition). */
export function registerPitStop(next: PitStopControls) {
  controls = next
  return () => {
    if (controls === next) controls = null
  }
}

export const getPitStop = () => controls
