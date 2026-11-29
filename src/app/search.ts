import { Schema } from "effect"
import type { PlaceKind } from "../contract"
import { formatBounds, parseBounds, SINGAPORE, type Bounds } from "./geo"
import { KINDS } from "./places"

export const Search = Schema.Struct({
  bbox: Schema.optionalKey(Schema.String),
  kinds: Schema.optionalKey(Schema.String),
})

export interface SearchParams extends Schema.Schema.Type<typeof Search> {}

const isKind = (token: string): token is PlaceKind => (KINDS as ReadonlyArray<string>).includes(token)

export const parseKinds = (text: string | undefined): ReadonlySet<PlaceKind> => {
  const found = new Set<PlaceKind>()
  for (const token of text?.split(",") ?? []) if (isKind(token)) found.add(token)
  return found.size === 0 ? new Set(KINDS) : found
}

export const canonicalKinds = (kinds: Iterable<PlaceKind>): string | undefined => {
  const selected = new Set(kinds)
  const kept = KINDS.filter((kind) => selected.has(kind))
  return kept.length === 0 || kept.length === KINDS.length ? undefined : kept.join(",")
}

export const parseSearch = (raw: Record<string, unknown>): SearchParams => {
  const bounds = typeof raw.bbox === "string" ? parseBounds(raw.bbox) : null
  const kinds = typeof raw.kinds === "string" ? canonicalKinds(parseKinds(raw.kinds)) : undefined
  return {
    ...(bounds ? { bbox: formatBounds(bounds) } : {}),
    ...(kinds ? { kinds } : {}),
  }
}

export interface View {
  readonly bounds: Bounds
  readonly kinds: ReadonlySet<PlaceKind>
}

export const toView = (search: SearchParams): View => ({
  bounds: (search.bbox ? parseBounds(search.bbox) : null) ?? SINGAPORE,
  kinds: parseKinds(search.kinds),
})

/** Toggling the last active kind brings all of them back, so the map is never empty by accident. */
export const toggleKind = (active: ReadonlySet<PlaceKind>, kind: PlaceKind): string | undefined => {
  const next = new Set(active)
  if (!next.has(kind)) {
    next.add(kind)
    return canonicalKinds(next)
  }
  if (next.size === 1) return canonicalKinds(KINDS)
  next.delete(kind)
  return canonicalKinds(next)
}
