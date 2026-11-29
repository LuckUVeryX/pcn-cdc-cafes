export interface Pixel {
  readonly x: number
  readonly y: number
}

/** Two pins closer than this on screen are one tap target, so a tap there zooms in. */
export const DENSE_TAP_PX = 12
export const DENSE_ZOOM_STEP = 2

export const neighboursWithin = (
  target: Pixel,
  others: ReadonlyArray<Pixel>,
  radius: number = DENSE_TAP_PX,
): number => {
  let count = 0
  for (const other of others) {
    if (Math.hypot(other.x - target.x, other.y - target.y) <= radius) count += 1
  }
  return count
}

/** Open Google Maps only for an unambiguous tap; a crowded spot zooms in instead. */
export const tapAction = (
  target: Pixel,
  others: ReadonlyArray<Pixel>,
  zoom: number,
  maxZoom: number,
): "zoom" | "open" => (zoom < maxZoom && neighboursWithin(target, others) > 0 ? "zoom" : "open")
