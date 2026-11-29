import type { Place, PlaceKind } from "../contract"

export const KIND_STYLE: Record<PlaceKind, { readonly label: string }> = {
  coffee: { label: "Coffee" },
  bakes: { label: "Bakes" },
  "ice-cream": { label: "Ice cream & desserts" },
}

/** Display order for the chips and the canonical order in the URL. */
export const KINDS: ReadonlyArray<PlaceKind> = ["coffee", "bakes", "ice-cream"]

export const mapsUrl = (place: Place): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address}`)}`
