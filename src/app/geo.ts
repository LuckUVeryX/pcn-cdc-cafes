import type { LngLat } from "../contract"

export interface Bounds {
  readonly minLng: number
  readonly minLat: number
  readonly maxLng: number
  readonly maxLat: number
}

/** The opened view: the loops and pins with a small margin, rather than the full territorial box. */
export const SINGAPORE: Bounds = { minLng: 103.68, minLat: 1.24, maxLng: 104.04, maxLat: 1.48 }

// Singapore spans about 0.3 degrees of latitude, so a flat projection stays within a metre here.
const M_PER_DEG_LAT = 110_574
const M_PER_DEG_LNG = 111_320 * Math.cos((1.35 * Math.PI) / 180)
export const metresBetween = (a: LngLat, b: LngLat): number =>
  Math.hypot((b[0] - a[0]) * M_PER_DEG_LNG, (b[1] - a[1]) * M_PER_DEG_LAT)

export const contains = (bounds: Bounds, [lng, lat]: LngLat): boolean =>
  lng >= bounds.minLng && lng <= bounds.maxLng && lat >= bounds.minLat && lat <= bounds.maxLat

export const centreOf = (bounds: Bounds): LngLat => [
  (bounds.minLng + bounds.maxLng) / 2,
  (bounds.minLat + bounds.maxLat) / 2,
]

export const formatBounds = (bounds: Bounds): string =>
  [bounds.minLng, bounds.minLat, bounds.maxLng, bounds.maxLat].map((n) => n.toFixed(5)).join(",")

export const parseBounds = (text: string): Bounds | null => {
  const parts = text.split(",")
  if (parts.length !== 4) return null
  const minLng = Number(parts[0])
  const minLat = Number(parts[1])
  const maxLng = Number(parts[2])
  const maxLat = Number(parts[3])
  if (![minLng, minLat, maxLng, maxLat].every(Number.isFinite)) return null
  if (minLng >= maxLng || minLat >= maxLat) return null
  if (minLng < 103.2 || maxLng > 104.5 || minLat < 0.9 || maxLat > 1.7) return null
  return { minLng, minLat, maxLng, maxLat }
}

// Two metres: fitBounds expands the box to the container, and that must not read as a move.
const BOUNDS_EPSILON = 2e-5

export const sameBounds = (a: Bounds, b: Bounds): boolean =>
  Math.abs(a.minLng - b.minLng) < BOUNDS_EPSILON &&
  Math.abs(a.minLat - b.minLat) < BOUNDS_EPSILON &&
  Math.abs(a.maxLng - b.maxLng) < BOUNDS_EPSILON &&
  Math.abs(a.maxLat - b.maxLat) < BOUNDS_EPSILON

export const formatMetres = (metres: number): string =>
  metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(metres / 10) * 10)} m`
