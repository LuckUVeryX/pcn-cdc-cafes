import { describe, expect, it } from "bun:test"
import { formatBounds, formatMetres, parseBounds, sameBounds, SINGAPORE } from "./geo"

describe("bounds", () => {
  it("round trips through the URL form", () => {
    expect(parseBounds(formatBounds(SINGAPORE))).toEqual({
      ...SINGAPORE,
    })
  })

  it("rejects junk, a swapped pair, and anything off the island", () => {
    expect(parseBounds("")).toBeNull()
    expect(parseBounds("103.8,1.3")).toBeNull()
    expect(parseBounds("104.0,1.2,103.6,1.4")).toBeNull()
    expect(parseBounds("103.6,1.2,104.0,1.4,5")).toBeNull()
    expect(parseBounds("1.35,103.8,1.36,103.9")).toBeNull()
    expect(parseBounds("a,b,c,d")).toBeNull()
  })

  it("treats a sub-metre difference as the same box", () => {
    expect(sameBounds(SINGAPORE, { ...SINGAPORE, minLng: SINGAPORE.minLng + 0.000001 })).toBe(true)
    expect(sameBounds(SINGAPORE, { ...SINGAPORE, minLng: SINGAPORE.minLng + 0.001 })).toBe(false)
  })
})

describe("formatMetres", () => {
  it("rounds to ten metres and switches to kilometres past a kilometre", () => {
    expect(formatMetres(4)).toBe("10 m")
    expect(formatMetres(304)).toBe("300 m")
    expect(formatMetres(848)).toBe("850 m")
    expect(formatMetres(1234)).toBe("1.2 km")
  })
})
