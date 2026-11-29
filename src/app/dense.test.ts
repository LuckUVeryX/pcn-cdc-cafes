import { describe, expect, it } from "bun:test"
import { DENSE_ZOOM_STEP, neighboursWithin, tapAction } from "./dense"

const target = { x: 100, y: 100 }

describe("neighboursWithin", () => {
  it("counts only pins inside the radius", () => {
    expect(neighboursWithin(target, [{ x: 100, y: 112 }])).toBe(1)
    expect(neighboursWithin(target, [{ x: 100, y: 113 }])).toBe(0)
  })

  it("is empty when the tapped pin is alone", () => {
    expect(neighboursWithin(target, [])).toBe(0)
  })

  it("counts every overlapping pin, not just the first", () => {
    expect(
      neighboursWithin(target, [
        { x: 100, y: 100 },
        { x: 104, y: 100 },
        { x: 300, y: 300 },
      ]),
    ).toBe(2)
  })
})

describe("tapAction", () => {
  it("opens a place when no other pin is within a tap's width", () => {
    expect(tapAction(target, [{ x: 100, y: 140 }], 15, 19)).toBe("open")
  })

  it("zooms in when another pin shares the tap target", () => {
    expect(tapAction(target, [{ x: 106, y: 107 }], 12, 19)).toBe("zoom")
  })

  it("zooms two levels, which the caller clamps to maxZoom", () => {
    expect(DENSE_ZOOM_STEP).toBe(2)
    expect(tapAction(target, [{ x: 100, y: 100 }], 16, 19)).toBe("zoom")
  })

  it("has nowhere left to zoom at maxZoom, so it opens", () => {
    expect(tapAction(target, [{ x: 100, y: 100 }], 19, 19)).toBe("open")
  })
})
