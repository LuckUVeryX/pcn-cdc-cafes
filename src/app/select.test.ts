import { describe, expect, it } from "bun:test"
import type { PlaceKind, Place } from "../contract"
import type { Bounds } from "./geo"
import { select } from "./select"

const box: Bounds = { minLng: 103.6, minLat: 1.2, maxLng: 104.0, maxLat: 1.4 }
const all = new Set<PlaceKind>(["coffee", "bakes", "ice-cream"])

const place = (id: string, kind: PlaceKind, lng: number, lat: number): Place => ({
  id,
  name: id,
  kind,
  point: [lng, lat],
  address: "",
  budgetMeal: false,
})

const places: ReadonlyArray<Place> = [
  place("near", "coffee", 103.805, 1.3),
  place("mid", "bakes", 103.83, 1.3),
  place("far", "ice-cream", 103.79, 1.3),
  place("outside", "coffee", 104.2, 1.3),
]

describe("select", () => {
  it("keeps only places inside the view", () => {
    const { rows } = select(places, box, all, null)
    expect(rows.map((row) => row.place.id)).toEqual(["near", "far", "mid"])
  })

  it("orders from the map centre when there is no rider position", () => {
    const { rows } = select(places, box, all, null)
    expect(rows[0]?.place.id).toBe("near")
  })

  it("orders from the rider once a position exists", () => {
    const { rows } = select(places, box, all, [103.788, 1.3])
    expect(rows.map((row) => row.place.id)).toEqual(["far", "near", "mid"])
    expect(rows[0]?.distanceM).toBeLessThan(300)
  })

  it("counts every kind in view even when that chip is off", () => {
    const { counts, rows } = select(places, box, new Set<PlaceKind>(["coffee"]), null)
    expect(counts).toEqual({ coffee: 1, bakes: 1, "ice-cream": 1 })
    expect(rows.map((row) => row.place.kind)).toEqual(["coffee"])
  })

  it("includes a place exactly on the view edge", () => {
    const edge = [place("edge", "coffee", box.maxLng, box.maxLat)]
    expect(select(edge, box, all, null).rows).toHaveLength(1)
  })
})
