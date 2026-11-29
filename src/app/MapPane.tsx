import L from "leaflet"
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  AttributionControl,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet"
import type { LngLat, Loops, Place } from "../contract"
import { DENSE_ZOOM_STEP, tapAction, type Pixel } from "./dense"
import { sameBounds, type Bounds } from "./geo"
import { mapsUrl } from "./places"
import { FAR_ZOOM, meIcon, pinIcon } from "./pins"
import type { Row } from "./select"

const TILES = "https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png"
const ATTRIBUTION =
  '<a href="https://www.onemap.gov.sg/" target="_blank" rel="noreferrer">OneMap</a> © contributors | Singapore Land Authority'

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

const useZoomBelow = (threshold: number): boolean => {
  const map = useMap()
  const [below, setBelow] = useState(() => map.getZoom() < threshold)

  useEffect(() => {
    const update = () => setBelow(map.getZoom() < threshold)
    update()
    map.on("zoomend", update)
    return () => {
      map.off("zoomend", update)
    }
  }, [map, threshold])

  return below
}

const readBounds = (map: L.Map): Bounds => {
  const box = map.getBounds()
  return { minLng: box.getWest(), minLat: box.getSouth(), maxLng: box.getEast(), maxLat: box.getNorth() }
}

// The sheet takes 180 ms to collapse; a bounds update that lands inside that window is stale.
const RESIZE_SETTLE_MS = 300

function ViewSync({ bounds, onMove }: { bounds: Bounds; onMove: (bounds: Bounds) => void }) {
  const map = useMap()
  const latest = useRef(onMove)
  latest.current = onMove
  const current = useRef(bounds)
  current.current = bounds
  const fixed = useRef(false)
  const resizedAt = useRef(0)

  useEffect(() => {
    const container = map.getContainer()
    let frame = 0
    let settle = 0
    let anchor: { centre: L.LatLng; zoom: number } | null = null
    const emit = () => {
      if (anchor) return
      const next = readBounds(map)
      if (!sameBounds(next, current.current)) latest.current(next)
    }
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        // Hold the centre from before the sheet started moving, across every transition frame,
        // and publish the new bounds once the resize has settled rather than on every frame.
        anchor ??= { centre: map.getCenter(), zoom: map.getZoom() }
        resizedAt.current = Date.now()
        map.invalidateSize({ animate: false, pan: false })
        map.setView(anchor.centre, anchor.zoom, { animate: false })
      })
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        anchor = null
        emit()
      }, 150)
    })

    observer.observe(container)
    map.on("moveend", emit)
    map.on("zoomend", emit)

    if (!fixed.current) {
      fixed.current = true
      emit()
    }

    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      observer.disconnect()
      map.off("moveend", emit)
      map.off("zoomend", emit)
    }
  }, [map])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (sameBounds(readBounds(map), bounds)) return
    if (Date.now() - resizedAt.current < RESIZE_SETTLE_MS) return
    map.flyToBounds(
      [
        [bounds.minLat, bounds.minLng],
        [bounds.maxLat, bounds.maxLng],
      ],
      { duration: 0.45 },
    )
  }, [map, bounds])

  return null
}

function Focus({ at }: { at: LngLat | null }) {
  const map = useMap()
  const seen = useRef<LngLat | null>(null)

  useEffect(() => {
    if (!at || seen.current === at) return
    seen.current = at
    map.flyTo([at[1], at[0]], Math.max(map.getZoom(), 15), { duration: 0.6 })
  }, [map, at])

  return null
}

// A white casing lifts the route off the pale tiles; the green is the one colour the pins don't use.
const LOOP_CASING: L.PathOptions = {
  color: "#ffffff",
  weight: 6,
  opacity: 0.85,
  lineCap: "round",
  lineJoin: "round",
}
const LOOP_LINE: L.PathOptions = {
  color: "#2e9a5c",
  weight: 3,
  opacity: 0.95,
  lineCap: "round",
  lineJoin: "round",
}

function LoopLines({ loops }: { loops: Loops["features"] }) {
  const lines = useMemo(
    () =>
      loops.flatMap((feature) =>
        feature.geometry.coordinates.map((line) => ({
          loop: feature.properties.loop,
          points: line.map(([lng, lat]) => [lat, lng] as [number, number]),
        })),
      ),
    [loops],
  )

  return (
    <>
      {lines.map((line, index) => (
        <Fragment key={`${line.loop}-${index}`}>
          <Polyline positions={line.points} interactive={false} pathOptions={LOOP_CASING} />
          <Polyline positions={line.points} interactive={false} pathOptions={LOOP_LINE} />
        </Fragment>
      ))}
    </>
  )
}

function InsetCover() {
  const covered = useZoomBelow(INSET_MAX_ZOOM + 1)
  if (!covered) return null
  return (
    <Polygon
      positions={INSET_COVER}
      interactive={false}
      pathOptions={{ stroke: false, fillColor: SEA, fillOpacity: 1 }}
    />
  )
}

function Pin({
  row,
  far,
  hoverable,
  onHover,
  onTap,
  register,
}: {
  row: Row
  far: boolean
  hoverable: boolean
  onHover: (id: string | null) => void
  onTap: (place: Place) => void
  register: (id: string, marker: L.Marker | null) => void
}) {
  const { place } = row
  const marker = useRef<L.Marker>(null)

  useEffect(() => {
    const instance = marker.current
    if (!instance) return
    instance.getElement()?.setAttribute("aria-label", place.name)
    register(place.id, instance)
    return () => register(place.id, null)
  }, [register, place.id, place.name, far])

  return (
    <Marker
      ref={marker}
      position={[place.point[1], place.point[0]]}
      icon={pinIcon(place.kind, place.budgetMeal, far)}
      riseOnHover
      eventHandlers={{
        click: () => onTap(place),
        mouseover: () => onHover(place.id),
        mouseout: () => onHover(null),
      }}
    >
      {hoverable ? (
        <Tooltip direction="top" offset={[0, far ? -10 : -14]} opacity={1} className="pin-tip">
          {place.name}
        </Tooltip>
      ) : null}
    </Marker>
  )
}

function Pins({
  rows,
  hovered,
  onHover,
}: {
  rows: ReadonlyArray<Row>
  hovered: string | null
  onHover: (id: string | null) => void
}) {
  const map = useMap()
  const markers = useRef(new Map<string, L.Marker>())
  const hoverable = useMemo(() => window.matchMedia("(hover: hover) and (pointer: fine)").matches, [])
  const far = useZoomBelow(FAR_ZOOM)

  const register = useCallback((id: string, marker: L.Marker | null) => {
    if (marker) markers.current.set(id, marker)
    else markers.current.delete(id)
  }, [])

  const tap = useCallback(
    (place: Place) => {
      const zoom = map.getZoom()
      const at = map.project([place.point[1], place.point[0]], zoom)
      const target: Pixel = { x: at.x, y: at.y }
      const others = rows
        .filter((row) => row.place.id !== place.id)
        .map((row) => {
          const point = map.project([row.place.point[1], row.place.point[0]], zoom)
          return { x: point.x, y: point.y }
        })
      if (tapAction(target, others, zoom, map.getMaxZoom()) === "zoom") {
        map.flyTo([place.point[1], place.point[0]], Math.min(zoom + DENSE_ZOOM_STEP, map.getMaxZoom()), {
          duration: 0.35,
        })
        return
      }
      window.open(mapsUrl(place), "_blank", "noopener,noreferrer")
    },
    [map, rows],
  )

  useEffect(() => {
    for (const [id, marker] of markers.current) {
      marker.setZIndexOffset(id === hovered ? 1000 : 0)
      marker.getElement()?.firstElementChild?.classList.toggle("is-hot", id === hovered)
    }
  }, [hovered])

  return (
    <>
      {rows.map((row) => (
        <Pin
          key={row.place.id}
          row={row}
          far={far}
          hoverable={hoverable}
          onHover={onHover}
          onTap={tap}
          register={register}
        />
      ))}
    </>
  )
}

export function MapPane({
  bounds,
  rows,
  loops,
  me,
  hovered,
  onMove,
  onHover,
  children,
}: {
  bounds: Bounds
  rows: ReadonlyArray<Row>
  loops: Loops["features"]
  me: LngLat | null
  hovered: string | null
  onMove: (bounds: Bounds) => void
  onHover: (id: string | null) => void
  children?: ReactNode
}) {
  const [initial] = useState(bounds)

  return (
    <div className="map-pane">
      <MapContainer
        bounds={[
          [initial.minLat, initial.minLng],
          [initial.maxLat, initial.maxLng],
        ]}
        minZoom={11}
        maxZoom={19}
        zoomControl={false}
        attributionControl={false}
        className="map-canvas"
      >
        <TileLayer url={TILES} attribution={ATTRIBUTION} minZoom={11} maxZoom={19} detectRetina />
        <InsetCover />
        <LoopLines loops={loops} />
        <Pins rows={rows} hovered={hovered} onHover={onHover} />
        {me ? <Marker position={[me[1], me[0]]} icon={meIcon} interactive={false} /> : null}
        <ViewSync bounds={bounds} onMove={onMove} />
        <Focus at={me} />
        <AttributionControl position="bottomleft" prefix={false} />
        <ZoomControl position="bottomright" />
      </MapContainer>
      {children}
    </div>
  )
}
