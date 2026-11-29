import { describe, expect, it } from "bun:test"
import type { PlaceKind } from "../contract"
import { formatBounds, SINGAPORE } from "./geo"
import { parseKinds, parseSearch, toggleKind, toView } from "./search"

const all = (): ReadonlySet<PlaceKind> => new Set<PlaceKind>(["coffee", "bakes", "ice-cream"])

describe("parseSearch", () => {
  it("returns no params for an empty URL, so defaults stay implicit", () => {
    expect(parseSearch({})).toEqual({})
  })

  it("drops a junk box and a junk kind list instead of throwing", () => {
    expect(parseSearch({ bbox: "nope", kinds: "burgers" })).toEqual({})
    expect(parseSearch({ bbox: 42, kinds: 42 })).toEqual({})
  })

  it("canonicalises the box and the chip order", () => {
    expect(parseSearch({ bbox: "103.6,1.2,104.0,1.4", kinds: "ice-cream,coffee" })).toEqual({
      bbox: "103.60000,1.20000,104.00000,1.40000",
      kinds: "coffee,ice-cream",
    })
  })

  it("drops kinds when every kind is selected", () => {
    expect(parseSearch({ kinds: "ice-cream,coffee,bakes" })).toEqual({})
  })
})

describe("toView", () => {
  it("falls back to the island and all kinds", () => {
    const view = toView(parseSearch({}))
    expect(view.bounds).toEqual(SINGAPORE)
    expect([...view.kinds].sort()).toEqual(["bakes", "coffee", "ice-cream"])
  })

  it("reads the canonical box back", () => {
    const view = toView(parseSearch({ bbox: formatBounds(SINGAPORE) }))
    expect(view.bounds).toEqual(SINGAPORE)
  })

  it("treats an empty kind list as every kind", () => {
    expect(parseKinds(",")).toEqual(all())
    expect(parseKinds("bakes")).toEqual(new Set<PlaceKind>(["bakes"]))
  })
})

describe("toggleKind", () => {
  it("removes only the chip that was pressed", () => {
    expect(toggleKind(all(), "bakes")).toBe("coffee,ice-cream")
  })

  it("brings every kind back when the last active chip is pressed", () => {
    expect(toggleKind(new Set<PlaceKind>(["coffee"]), "coffee")).toBeUndefined()
  })

  it("adds a kind without disturbing the canonical order", () => {
    expect(toggleKind(new Set<PlaceKind>(["ice-cream"]), "coffee")).toBe("coffee,ice-cream")
  })

  it("drops the parameter once all three are on", () => {
    expect(toggleKind(new Set<PlaceKind>(["coffee", "ice-cream"]), "bakes")).toBeUndefined()
  })
})
