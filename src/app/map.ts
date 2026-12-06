import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type L from "leaflet"
import { LngLat, LoopFeature, Place } from "../contract"
import { DENSE_ZOOM_STEP, tapAction } from "./dense"
import { sameBounds, type Bounds } from "./geo"
import { mapsUrl } from "./places"

export const BoundsSchema = Schema.Struct({
  minLng: Schema.Number,
  minLat: Schema.Number,
  maxLng: Schema.Number,
  maxLat: Schema.Number,
})

const args = {
  bounds: BoundsSchema,
  places: Schema.Array(Place),
  loops: Schema.Array(LoopFeature),
  me: Schema.NullOr(LngLat),
  hovered: Schema.NullOr(Schema.String),
}

// The tiles paint the sea at #cbcbcb, but a CSS fill of that value renders a shade
// darker against them. #d1d1d1 lands on the same grey, so the inset cover disappears.
const SEA = "#d1d1d1"

// OneMap draws its "INSET Not to Scale" Pedra Branca box into the sea tiles, but only at the
// two zoom levels the island view uses. This is its ground footprint, notched around the coast.
const INSET_COVER: Array<[number, number]> = [
  [1.3062, 103.9336],
  [1.3062, 104.0051],
  [1.233, 104.0051],
  [1.233, 103.9034],
  [1.2969, 103.9034],
  [1.2969, 103.9336],
]

const INSET_MAX_ZOOM = 12

// The sheet takes 180 ms to collapse; a bounds update that lands inside that window is stale.
const RESIZE_SETTLE_MS = 300

const readBounds = (map: L.Map): Bounds => {
  const b = map.getBounds()
  return { minLng: b.getWest(), minLat: b.getSouth(), maxLng: b.getEast(), maxLat: b.getNorth() }
}

export const AttachMap = Mount.makeStream("AttachMap", { args }, (node: HTMLElement, initial, changes) =>
  Stream.callback<{ kind: "move"; bounds: Bounds } | { kind: "hover"; id: string | null }>(
    Effect.fnUntraced(function* (queue) {
      const { default: L } = yield* Effect.promise(() => import("leaflet"))
      const { FAR_ZOOM, meIcon, pinIcon } = yield* Effect.promise(() => import("./pins"))
      const map = yield* Effect.acquireRelease(
        Effect.sync(() => {
          const map = L.map(node, { minZoom: 11, maxZoom: 19, zoomControl: false, attributionControl: false })
          map.fitBounds([
            [initial.bounds.minLat, initial.bounds.minLng],
            [initial.bounds.maxLat, initial.bounds.maxLng],
          ])
          L.tileLayer("https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png", {
            minZoom: 11,
            maxZoom: 19,
            detectRetina: true,
            attribution:
              '<a href="https://www.onemap.gov.sg/" target="_blank" rel="noreferrer">OneMap</a> © contributors | Singapore Land Authority',
          }).addTo(map)
          L.control.attribution({ position: "bottomleft", prefix: false }).addTo(map)
          L.control.zoom({ position: "bottomright" }).addTo(map)
          return map
        }),
        (map) => Effect.sync(() => map.remove()),
      )
      let current = initial
      let previousLoops = initial.loops
      let previousMe = initial.me
      let far = map.getZoom() < FAR_ZOOM
      const markers = new Map<string, L.Marker>()
      const loops = L.layerGroup().addTo(map)
      const cover = L.polygon(INSET_COVER, {
        interactive: false,
        stroke: false,
        fillColor: SEA,
        fillOpacity: 1,
      })
      let me: L.Marker | null = null
      const updateCover = () => {
        if (map.getZoom() <= INSET_MAX_ZOOM) cover.addTo(map)
        else cover.remove()
      }
      const updateLoops = () => {
        loops.clearLayers()
        for (const feature of current.loops) {
          for (const line of feature.geometry.coordinates) {
            const points: L.LatLngTuple[] = line.map(([lng, lat]) => [lat, lng])
            L.polyline(points, { interactive: false, color: "#fff", weight: 6, opacity: 0.85 }).addTo(loops)
            L.polyline(points, { interactive: false, color: "#2e9a5c", weight: 3, opacity: 0.95 }).addTo(
              loops,
            )
          }
        }
      }
      const updatePins = () => {
        const wanted = new Set(current.places.map((place) => place.id))
        for (const [id, marker] of markers) {
          if (!wanted.has(id)) {
            marker.remove()
            markers.delete(id)
          }
        }
        for (const place of current.places) {
          if (markers.has(place.id)) continue
          const marker = L.marker([place.point[1], place.point[0]], {
            icon: pinIcon(place.kind, place.budgetMeal, far),
            riseOnHover: true,
          }).addTo(map)
          marker.getElement()?.setAttribute("aria-label", place.name)
          if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
            const label = document.createElement("span")
            label.textContent = place.name
            marker.bindTooltip(label, {
              direction: "top",
              offset: [0, far ? -10 : -14],
              opacity: 1,
              className: "pin-tip",
            })
          }
          marker.on("mouseover", () => Queue.offerUnsafe(queue, { kind: "hover", id: place.id }))
          marker.on("mouseout", () => Queue.offerUnsafe(queue, { kind: "hover", id: null }))
          marker.on("click", () => {
            const zoom = map.getZoom()
            const at = map.project([place.point[1], place.point[0]], zoom)
            const others = current.places
              .filter((p) => p.id !== place.id)
              .map((p) => map.project([p.point[1], p.point[0]], zoom))
            if (tapAction(at, others, zoom, map.getMaxZoom()) === "zoom") {
              map.flyTo(
                [place.point[1], place.point[0]],
                Math.min(zoom + DENSE_ZOOM_STEP, map.getMaxZoom()),
                { duration: 0.35 },
              )
            } else window.open(mapsUrl(place), "_blank", "noopener,noreferrer")
          })
          markers.set(place.id, marker)
        }
        for (const [id, marker] of markers) {
          marker.setZIndexOffset(id === current.hovered ? 1000 : 0)
          marker.getElement()?.firstElementChild?.classList.toggle("is-hot", id === current.hovered)
        }
      }
      let anchor: { centre: L.LatLng; zoom: number } | null = null
      let resizedAt = 0
      let frame = 0
      let settle = 0
      const emit = () => {
        if (!anchor) {
          const bounds = readBounds(map)
          if (!sameBounds(bounds, current.bounds)) Queue.offerUnsafe(queue, { kind: "move", bounds })
        }
      }
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          anchor ??= { centre: map.getCenter(), zoom: map.getZoom() }
          resizedAt = Date.now()
          map.invalidateSize({ animate: false, pan: false })
          map.setView(anchor.centre, anchor.zoom, { animate: false })
        })
        clearTimeout(settle)
        settle = window.setTimeout(() => {
          anchor = null
          emit()
        }, 150)
      })
      observer.observe(node)
      map.on("moveend", emit)
      map.on("zoomend", () => {
        const nextFar = map.getZoom() < FAR_ZOOM
        updateCover()
        if (far !== nextFar) {
          far = nextFar
          for (const marker of markers.values()) marker.remove()
          markers.clear()
          updatePins()
        }
      })
      updateCover()
      updateLoops()
      updatePins()
      emit()
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer.disconnect()
          cancelAnimationFrame(frame)
          clearTimeout(settle)
        }),
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          const oldBounds = current.bounds
          current = next
          if (next.loops !== previousLoops) {
            previousLoops = next.loops
            updateLoops()
          }
          updatePins()
          if (next.me !== previousMe) {
            previousMe = next.me
            me?.remove()
            if (next.me) {
              me = L.marker([next.me[1], next.me[0]], { icon: meIcon, interactive: false }).addTo(map)
              map.flyTo([next.me[1], next.me[0]], Math.max(map.getZoom(), 15), { duration: 0.6 })
            }
          }
          if (
            !sameBounds(oldBounds, next.bounds) &&
            !sameBounds(readBounds(map), next.bounds) &&
            Date.now() - resizedAt >= RESIZE_SETTLE_MS
          ) {
            map.flyToBounds(
              [
                [next.bounds.minLat, next.bounds.minLng],
                [next.bounds.maxLat, next.bounds.maxLng],
              ],
              { duration: 0.45 },
            )
          }
        }),
      ).pipe(Effect.forkScoped)
    }),
  ),
)
