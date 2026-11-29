import type { Place, PlaceKind } from "../contract"

export const KIND_LABEL: Record<PlaceKind, string> = {
  coffee: "Coffee",
  bakes: "Bakes",
  "ice-cream": "Ice cream & desserts",
}

/** Display order for the chips and the canonical order in the URL. */
export const KINDS: ReadonlyArray<PlaceKind> = ["coffee", "bakes", "ice-cream"]

export const mapsUrl = (place: Place): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address}`)}`
