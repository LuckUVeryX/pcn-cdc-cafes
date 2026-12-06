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
