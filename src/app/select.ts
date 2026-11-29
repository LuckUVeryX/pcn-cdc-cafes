import type { Place, PlaceKind } from "../contract"
import { centreOf, contains, metresBetween, type Bounds } from "./geo"

export interface Row {
  readonly place: Place
  readonly distanceM: number
}

export interface Selection {
  /** Places inside the view that pass the kind filter, nearest first. */
  readonly rows: ReadonlyArray<Row>
  /** In-view counts per kind, so a chip says what is there before it is pressed. */
  readonly counts: Readonly<Record<PlaceKind, number>>
}

export const select = (
  places: ReadonlyArray<Place>,
  bounds: Bounds,
  kinds: ReadonlySet<PlaceKind>,
  origin: Place["point"] | null,
): Selection => {
  const counts: Record<PlaceKind, number> = { coffee: 0, bakes: 0, "ice-cream": 0 }
  const inView: Array<Place> = []
  for (const place of places) {
    if (!contains(bounds, place.point)) continue
    inView.push(place)
    counts[place.kind] += 1
  }

  const anchor = origin ?? centreOf(bounds)
  const rows = inView
    .filter((place) => kinds.has(place.kind))
    .map((place) => ({ place, distanceM: metresBetween(anchor, place.point) }))
    .sort((a, b) => a.distanceM - b.distanceM || a.place.name.localeCompare(b.place.name))

  return { rows, counts }
}
