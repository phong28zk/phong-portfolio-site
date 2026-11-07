import { DRY_COMPOUNDS } from './tyre-compound'
import type { TyreCompound } from './tyre-compound'

/**
 * The weather where the visitor is, used to choose the tyres the pit stop fits: slicks when it is dry, Intermediates in
 * drizzle and light rain, Wets in heavy rain. The place comes from the visitor's IP (city accuracy is plenty for weather,
 * and it needs no permission prompt), the conditions from Open-Meteo. Both are keyless, CORS-open services; nothing about
 * the visitor is stored except this reading, in localStorage, so a second page load does not ask again.
 */
export interface WeatherReading {
  city: string
  /** WMO weather code (https://open-meteo.com/en/docs#weather_variables). */
  code: number
  /** Precipitation in the current reading interval (15 minutes), in mm. */
  precipitation: number
  temperature: number
  /** Epoch ms of the fetch. */
  at: number
}

export type TrackState = 'dry' | 'damp' | 'wet'

const LOCATION_URL = 'https://get.geojs.io/v1/ip/geo.json'
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast'
const STORAGE_KEY = 'pit-weather-reading'
/** Conditions barely change within half an hour. */
const MAX_AGE_MS = 30 * 60 * 1000
const TIMEOUT_MS = 6000

/** Codes of heavy rain, rain showers that hammer down, thunderstorms and any snow: Wet tyres. */
const WET_CODES = new Set([65, 66, 67, 71, 73, 75, 77, 82, 85, 86, 95, 96, 99])
/** Drizzle, light and moderate rain, light showers: Intermediates. */
const DAMP_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 80, 81])
const HEAVY_RAIN_MM = 2.5
const ANY_RAIN_MM = 0.05

const readStored = (): WeatherReading | null => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<WeatherReading> | null
    if (!parsed || typeof parsed.code !== 'number' || typeof parsed.at !== 'number') return null
    return {
      city: String(parsed.city ?? ''),
      code: parsed.code,
      precipitation: Number(parsed.precipitation) || 0,
      temperature: Number(parsed.temperature) || 0,
      at: parsed.at,
    }
  } catch {
    return null
  }
}

let reading: WeatherReading | null = typeof window === 'undefined' ? null : readStored()
let inflight: Promise<WeatherReading | null> | null = null

/** The latest reading (possibly stale, possibly none yet). Synchronous, so a transition can use it the moment it starts. */
export const getWeatherReading = (): WeatherReading | null => reading

const isFresh = (r: WeatherReading | null): r is WeatherReading => r !== null && Date.now() - r.at < MAX_AGE_MS

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${response.status}`)
  return (await response.json()) as T
}

/**
 * Fetches the weather now unless a recent reading exists (or a fetch is already running). Never throws: if the visitor is
 * offline or a service is blocked, the last reading is kept (or none) and the tyres fall back to a dry compound.
 */
export function refreshWeather(): Promise<WeatherReading | null> {
  if (isFresh(reading)) return Promise.resolve(reading)
  if (inflight) return inflight
  inflight = (async () => {
    try {
      const place = await fetchJson<{ latitude: string; longitude: string; city?: string }>(LOCATION_URL)
      const latitude = Number(place.latitude)
      const longitude = Number(place.longitude)
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error('no location')
      const url = `${WEATHER_URL}?latitude=${latitude}&longitude=${longitude}&current=weather_code,precipitation,temperature_2m`
      const { current } = await fetchJson<{ current: { weather_code: number; precipitation: number; temperature_2m: number } }>(url)
      reading = {
        city: place.city ?? '',
        code: current.weather_code,
        precipitation: current.precipitation,
        temperature: current.temperature_2m,
        at: Date.now(),
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(reading))
      } catch {
        /* storage blocked: the reading just lives for this page load */
      }
    } catch {
      /* keep whatever reading there was */
    }
    inflight = null
    return reading
  })()
  return inflight
}

/** Dry, damp (drizzle, light rain) or wet (heavy rain, storm, snow) from a reading. */
export function trackState(r: WeatherReading): TrackState {
  if (WET_CODES.has(r.code) || r.precipitation >= HEAVY_RAIN_MM) return 'wet'
  if (DAMP_CODES.has(r.code) || r.precipitation >= ANY_RAIN_MM) return 'damp'
  return 'dry'
}

/** The compound that suits the conditions; on a dry track (or with no reading) a random slick. */
export function compoundForWeather(r: WeatherReading | null, random: () => number = Math.random): TyreCompound {
  const state = r ? trackState(r) : 'dry'
  if (state === 'wet') return 'wet'
  if (state === 'damp') return 'intermediate'
  return DRY_COMPOUNDS[Math.floor(random() * DRY_COMPOUNDS.length)]
}

/** The weather in a few Vietnamese words, for the preview page. */
export function describeWeather(code: number): string {
  if (code === 0) return 'trời quang'
  if (code <= 3) return 'có mây'
  if (code === 45 || code === 48) return 'sương mù'
  if (code >= 51 && code <= 57) return 'mưa phùn'
  if (code >= 61 && code <= 67) return 'mưa'
  if (code >= 71 && code <= 77) return 'tuyết'
  if (code >= 80 && code <= 82) return 'mưa rào'
  if (code === 85 || code === 86) return 'mưa tuyết'
  if (code >= 95) return 'dông'
  return 'không rõ'
}
