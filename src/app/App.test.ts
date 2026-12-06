import { expect, test } from "bun:test"
import { Story } from "effect/ui/testing"
import { App, Load, LoadLoops, Locate, Message, SaveUrl } from "./App"

test("chip and panel updates keep unrelated state", () => {
  const story = Story.start(App, { search: {}, collapsed: true })
  story.resolve(Load, Message.Loaded({ places: [] })).resolve(LoadLoops, Message.LoadedLoops({ loops: [] }))
  story.send(Message.ToggledKind({ kind: "coffee" }))
  expect(story.model.search.kinds).toBe("bakes,ice-cream")
  story.keepPending(SaveUrl)
  story.send(Message.ToggledPanel())
  expect(story.model.collapsed).toBe(false)
  expect(story.model.search.kinds).toBe("bakes,ice-cream")
})

test("location and hover are independent", () => {
  const story = Story.start(App, { search: {}, collapsed: false })
  story.resolve(Load, Message.Loaded({ places: [] })).resolve(LoadLoops, Message.LoadedLoops({ loops: [] }))
  story.send(Message.RequestedLocation())
  expect(story.model.geo).toBe("asking")
  story.resolve(Locate, Message.Located({ point: [103.8, 1.3] }))
  story.send(Message.Hovered({ id: "place" }))
  expect(story.model.me).toEqual([103.8, 1.3])
  expect(story.model.hovered).toBe("place")
})

test("selection switches, dismisses, and clears when filtered or moved out", () => {
  const places = [
    {
      id: "one",
      name: "One",
      kind: "coffee" as const,
      point: [103.8, 1.3] as const,
      address: "",
      budgetMeal: true,
    },
    {
      id: "two",
      name: "Two",
      kind: "bakes" as const,
      point: [103.81, 1.3] as const,
      address: "",
      budgetMeal: false,
    },
  ]
  const story = Story.start(App, { search: {}, collapsed: false })
  story.resolve(Load, Message.Loaded({ places })).resolve(LoadLoops, Message.LoadedLoops({ loops: [] }))
  story.send(Message.Selected({ id: "one" }))
  expect(story.model.selected).toBe("one")
  story.send(Message.Selected({ id: "two" }))
  expect(story.model.selected).toBe("two")
  story.send(Message.Dismissed())
  expect(story.model.selected).toBeNull()
  story.send(Message.Selected({ id: "one" }))
  story.send(Message.ToggledKind({ kind: "coffee" }))
  expect(story.model.selected).toBeNull()
  story.keepPending(SaveUrl)
  story.send(Message.Selected({ id: "two" }))
  story.send(Message.Moved({ bounds: { minLng: 103.9, maxLng: 104, minLat: 1.2, maxLat: 1.4 } }))
  expect(story.model.selected).toBeNull()
})
