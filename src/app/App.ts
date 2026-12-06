import { Effect, Layer, Queue, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { LngLat, Loops, Place, PlaceKind } from "../contract"
import { parsePlaces } from "./csv"
import { formatBounds, formatMetres } from "./geo"
import { AttachMap, BoundsSchema } from "./map"
import { KIND_LABEL, KINDS, mapsUrl } from "./places"
import { parseSearch, toView, toggleKind } from "./search"
import { select } from "./select"

const Search = Schema.Struct({ bbox: Schema.optional(Schema.String), kinds: Schema.optional(Schema.String) })
export const Message = UiSchema.TaggedEnum({
  Moved: { bounds: BoundsSchema },
  Hovered: { id: Schema.NullOr(Schema.String) },
  Selected: { id: Schema.String },
  Dismissed: {},
  ToggledKind: { kind: PlaceKind },
  ToggledPanel: {},
  RequestedLocation: {},
  Located: { point: LngLat },
  LocationDenied: {},
  ResetLocation: {},
  Loaded: { places: Schema.Array(Place) },
  LoadedLoops: { loops: Loops.fields.features },
  Failed: {},
  Retried: {},
  Navigated: { search: Search },
})

export class Load extends Command.Service<Load>()("Load", { success: Message }) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.tryPromise(async () => {
        const response = await fetch(new URL("places.csv", document.baseURI))
        if (!response.ok) throw new Error(`places.csv: ${response.status}`)
        return Message.Loaded({ places: parsePlaces(await response.text()) })
      }).pipe(Effect.catch(() => Effect.succeed(Message.Failed()))),
    ),
  )
}

export class LoadLoops extends Command.Service<LoadLoops>()("LoadLoops", { success: Message }) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.tryPromise(async () => {
        const response = await fetch(new URL("loops.geojson", document.baseURI))
        if (!response.ok) throw new Error(`loops.geojson: ${response.status}`)
        return Message.LoadedLoops({ loops: Schema.decodeUnknownSync(Loops)(await response.json()).features })
      }).pipe(Effect.catch(() => Effect.succeed(Message.LoadedLoops({ loops: [] })))),
    ),
  )
}

export class SaveUrl extends Command.Service<SaveUrl>()("SaveUrl", { args: { search: Search } }) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ search }) =>
      Effect.sync(() => {
        const url = new URL(location.href)
        for (const key of ["bbox", "kinds"] as const) {
          const value = search[key]
          if (value) url.searchParams.set(key, value)
          else url.searchParams.delete(key)
        }
        history.replaceState(null, "", url)
      }),
    ),
  )
}

export class Locate extends Command.Service<Locate>()("Locate", { success: Message }) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.callback<typeof Message.Type>((resume) => {
        navigator.geolocation.getCurrentPosition(
          (p) => resume(Effect.succeed(Message.Located({ point: [p.coords.longitude, p.coords.latitude] }))),
          () => resume(Effect.succeed(Message.LocationDenied())),
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        )
      }),
    ),
  )
}

export class ResetGeo extends Command.Service<ResetGeo>()("ResetGeo", { success: Message }) {
  static readonly layer = this.toLayer(
    Effect.succeed(() => Effect.sleep("2400 millis").pipe(Effect.as(Message.ResetLocation()))),
  )
}

const WatchHistory = Mount.makeStream("WatchHistory", {}, (_node: HTMLElement) =>
  Stream.callback<typeof Message.Type>(
    Effect.fnUntraced(function* (queue) {
      const navigate = () => {
        const params = new URLSearchParams(location.search)
        Queue.offerUnsafe(queue, Message.Navigated({ search: parseSearch(Object.fromEntries(params)) }))
      }
      window.addEventListener("popstate", navigate)
      yield* Effect.addFinalizer(() => Effect.sync(() => window.removeEventListener("popstate", navigate)))
    }),
  ),
)

export const App = Html.component({
  name: "App",
  props: Schema.Struct({ search: Search, collapsed: Schema.Boolean }),
  model: Schema.Struct({
    search: Search,
    collapsed: Schema.Boolean,
    places: Schema.Array(Place),
    loops: Loops.fields.features,
    status: Schema.Literals(["loading", "success", "failure"]),
    me: Schema.NullOr(LngLat),
    hovered: Schema.NullOr(Schema.String),
    selected: Schema.NullOr(Schema.String),
    geo: Schema.Literals(["idle", "asking", "denied"]),
  }),
  message: Message,
})
  .make({
    init: ($) =>
      $.set({
        search: $.props.search,
        collapsed: $.props.collapsed,
        places: [],
        loops: [],
        status: "loading",
        me: null,
        hovered: null,
        selected: null,
        geo: "idle",
      })
        .run(Load.make())
        .run(LoadLoops.make()),
    update: {
      Moved: ($, { bounds }) => {
        const search = { ...$.model.search, bbox: formatBounds(bounds) }
        return $.evolve({ search, selected: visibleSelection($.model.selected, $.model.places, search) }).run(
          SaveUrl.make({ search }),
        )
      },
      Hovered: ($, { id }) => $.evolve({ hovered: id }),
      Selected: ($, { id }) => $.evolve({ selected: id }),
      Dismissed: ($) => $.evolve({ selected: null }),
      ToggledKind: ($, { kind }) => {
        const kinds = toggleKind(toView($.model.search).kinds, kind)
        const search = {
          ...($.model.search.bbox ? { bbox: $.model.search.bbox } : {}),
          ...(kinds ? { kinds } : {}),
        }
        return $.evolve({ search, selected: visibleSelection($.model.selected, $.model.places, search) }).run(
          SaveUrl.make({ search }),
        )
      },
      ToggledPanel: ($) => $.evolve({ collapsed: !$.model.collapsed }),
      RequestedLocation: ($) => $.evolve({ geo: "asking" }).run(Locate.make()),
      Located: ($, { point }) => $.evolve({ me: point, geo: "idle" }),
      LocationDenied: ($) => $.evolve({ geo: "denied" }).run(ResetGeo.make()),
      ResetLocation: ($) => $.evolve({ geo: "idle" }),
      Loaded: ($, { places }) =>
        $.evolve({
          places,
          status: "success",
          selected: visibleSelection($.model.selected, places, $.model.search),
        }),
      LoadedLoops: ($, { loops }) => $.evolve({ loops }),
      Failed: ($) => $.evolve({ status: "failure" }),
      Retried: ($) => $.evolve({ status: "loading" }).run(Load.make()).run(LoadLoops.make()),
      Navigated: ($, { search }) =>
        $.evolve({ search, selected: visibleSelection($.model.selected, $.model.places, search) }),
    },
    view: (h, model) => {
      const view = toView(model.search)
      const selection = select(model.places, view.bounds, view.kinds, model.me)
      const count = Object.values(selection.counts).reduce((a, b) => a + b, 0)
      const icon = (path: string, size = 18) =>
        h.svg
          .attrs({
            width: String(size),
            height: String(size),
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": String(48 / size),
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "aria-hidden": "true",
          })
          .children(h.path.attr("d", path))
      const kindIcon = (kind: typeof PlaceKind.Type, size = 17) =>
        icon(
          kind === "coffee"
            ? "M10 2v2M14 2v2M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8zm14 0h1a4 4 0 0 1 0 8h-1"
            : kind === "bakes"
              ? "M12 2a5 5 0 0 0 5 5 5 5 0 0 0 5 5A10 10 0 1 1 12 2zM8 12h.01M11 17h.01M16 14h.01"
              : "M5 10h14l-7 12L5 10zm0 0a7 7 0 1 1 14 0",
          size,
        )
      const body =
        model.status === "loading"
          ? h.div
              .class("list")
              .attr("aria-hidden", "true")
              .children(
                Array.from({ length: 8 }, (_, i) =>
                  h.div.key(String(i)).class("skeleton").children(h.i, h.b, h.em),
                ),
              )
          : model.status === "failure"
            ? h.button
                .class("retry")
                .attrs({ type: "button", "aria-label": "Reload places", title: "Reload places" })
                .on("click", Message.Retried())
                .children(icon("M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-3l2 1M4 17l2 1a8 8 0 0 0 13-3"))
            : selection.rows.length === 0
              ? h.div.class("void").children(kindIcon("coffee", 28))
              : h.div.class("list").children(
                  selection.rows.map(({ place, distanceM }, index) =>
                    h.a
                      .key(`${place.id}:${index}`)
                      .class("row")
                      .attrs({
                        "data-kind": place.kind,
                        ...(model.hovered === place.id ? { "data-hovered": "" } : {}),
                        href: mapsUrl(place),
                        target: "_blank",
                        rel: "noopener noreferrer",
                      })
                      .on("pointerenter", Message.Hovered({ id: place.id }))
                      .on("pointerleave", Message.Hovered({ id: null }))
                      .on("focus", Message.Hovered({ id: place.id }))
                      .on("blur", Message.Hovered({ id: null }))
                      .children(
                        h.span.class("badge").attr("aria-hidden", "true").children(kindIcon(place.kind, 16)),
                        h.span
                          .class("label")
                          .children(
                            h.span.class("name").children(place.name),
                            place.budgetMeal &&
                              h.i
                                .class("tag")
                                .attr("title", "Budget meal")
                                .children(icon("M2 10V6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z", 9)),
                          ),
                        h.span.class("dist").children(formatMetres(distanceM)),
                      ),
                  ),
                )
      return h.div
        .class("app")
        .onMount(WatchHistory())
        .children(
          h.div.class("map-pane").children(
            h.div.class("map-canvas").onMount(
              AttachMap({
                bounds: view.bounds,
                places: selection.rows.map((r) => r.place),
                loops: model.loops,
                me: model.me,
                hovered: model.hovered,
                selected: model.selected,
              }).pipe(
                Mount.map((event) =>
                  event.kind === "move"
                    ? Message.Moved({ bounds: event.bounds })
                    : event.kind === "hover"
                      ? Message.Hovered({ id: event.id })
                      : event.kind === "select"
                        ? Message.Selected({ id: event.id })
                        : Message.Dismissed(),
                ),
              ),
            ),
            h.div.class("tools").children(
              h.button
                .class(`tool${model.geo === "idle" ? "" : ` ${model.geo}`}`)
                .attrs({
                  type: "button",
                  "aria-pressed": model.me !== null ? "true" : "false",
                  "aria-label": "Near me",
                  title: "Near me",
                })
                .on("click", Message.RequestedLocation())
                .children(icon("M12 2v4M12 18v4M2 12h4M18 12h4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z")),
            ),
          ),
          h.aside
            .class(`panel${model.collapsed ? " collapsed" : ""}`)
            .attr("aria-label", "Cafés in view")
            .children(
              h.button
                .class("grab")
                .attrs({
                  type: "button",
                  "aria-label": model.collapsed ? "Expand list" : "Collapse list",
                  "aria-expanded": model.collapsed ? "false" : "true",
                })
                .on("click", Message.ToggledPanel())
                .children(h.span),
              h.div.class("panel-head").children(
                h.div
                  .class("panel-top")
                  .children(
                    h.h1.class("panel-title").children("Cafés on the PCN"),
                    h.span
                      .class("panel-count")
                      .children(model.status === "success" ? `${count} in view` : "…"),
                  ),
                h.div.class("chips").children(
                  KINDS.map((kind) =>
                    h.button
                      .key(kind)
                      .class("chip")
                      .attrs({
                        type: "button",
                        "data-kind": kind,
                        "aria-pressed": view.kinds.has(kind) ? "true" : "false",
                        "aria-label": `${KIND_LABEL[kind]}, ${selection.counts[kind]} in view`,
                        title: KIND_LABEL[kind],
                      })
                      .on("click", Message.ToggledKind({ kind }))
                      .children(
                        h.span.class("g").attr("aria-hidden", "true").children(kindIcon(kind)),
                        h.span.class("n").children(String(selection.counts[kind])),
                      ),
                  ),
                ),
              ),
              h.div.class("panel-body").children(body),
            ),
        )
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(Load.layer, LoadLoops.layer, SaveUrl.layer, Locate.layer, ResetGeo.layer),
    ),
  )

export const visibleSelection = (
  id: string | null,
  places: ReadonlyArray<typeof Place.Type>,
  search: typeof Search.Type,
) => {
  if (id === null) return null
  const view = toView(search)
  return select(places, view.bounds, view.kinds, null).rows.some(({ place }) => place.id === id) ? id : null
}
