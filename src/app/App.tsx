import { useAtom, useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import { createRootRoute, createRoute } from "@tanstack/react-router"
import { Option } from "effect"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useEffect, useMemo, useState } from "react"
import type { Loops, Place, PlaceKind } from "../contract"
import { hoveredAtom, loopFeaturesAtom, loopsAtom, placesAtom, positionAtom } from "./atoms"
import { formatBounds, type Bounds } from "./geo"
import { LocateFixed } from "./icons"
import { MapPane } from "./MapPane"
import { Panel } from "./Panel"
import { parseSearch, toView, toggleKind, type SearchParams } from "./search"
import { select } from "./select"

type GeoState = "idle" | "asking" | "denied"

const NO_PLACES: ReadonlyArray<Place> = []
const NO_LOOPS: Loops["features"] = []

export function App() {
  const search = indexRoute.useSearch()
  const navigate = indexRoute.useNavigate()
  const view = useMemo(() => toView(search), [search.bbox, search.kinds])

  const data = useAtomValue(placesAtom)
  const loopData = useAtomValue(loopFeaturesAtom)
  const me = useAtomValue(positionAtom)
  const [hovered, setHovered] = useAtom(hoveredAtom)
  const setMe = useAtomSet(positionAtom)
  const reload = useAtomRefresh(placesAtom)
  const reloadLoops = useAtomRefresh(loopsAtom)

  const [geo, setGeo] = useState<GeoState>("idle")

  const places = useMemo(() => AsyncResult.getOrElse(data, () => NO_PLACES), [data])
  const loops = useMemo(() => AsyncResult.getOrElse(loopData, () => NO_LOOPS), [loopData])
  const position = Option.getOrNull(me)
  const loading = AsyncResult.isInitial(data)
  const failed = AsyncResult.isFailure(data)

  const selection = useMemo(
    () => select(places, view.bounds, view.kinds, position),
    [places, view.bounds, view.kinds, position],
  )

  const hoveredId = Option.getOrNull(hovered)

  const move = useCallback(
    (bounds: Bounds) => {
      navigate({ search: (prev: SearchParams) => ({ ...prev, bbox: formatBounds(bounds) }), replace: true })
    },
    [navigate],
  )

  const hover = useCallback(
    (id: string | null) => {
      setHovered(id === null ? Option.none() : Option.some(id))
    },
    [setHovered],
  )

  const toggle = (kind: PlaceKind) => {
    navigate({
      search: (prev: SearchParams) => ({ ...prev, kinds: toggleKind(view.kinds, kind) }),
      replace: true,
    })
  }

  const locate = () => {
    setGeo("asking")
    navigator.geolocation.getCurrentPosition(
      (result) => {
        setMe(Option.some([result.coords.longitude, result.coords.latitude]))
        setGeo("idle")
      },
      () => setGeo("denied"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  useEffect(() => {
    if (geo !== "denied") return
    const timer = setTimeout(() => setGeo("idle"), 2400)
    return () => clearTimeout(timer)
  }, [geo])

  return (
    <div className="app">
      <MapPane
        bounds={view.bounds}
        rows={selection.rows}
        loops={loops}
        me={position}
        hovered={hoveredId}
        onMove={move}
        onHover={hover}
      >
        <div className="tools">
          <button
            type="button"
            className={`tool${geo === "asking" ? " asking" : ""}${geo === "denied" ? " denied" : ""}`}
            aria-pressed={Option.isSome(me)}
            aria-label="Near me"
            title="Near me"
            onClick={locate}
          >
            <LocateFixed size={18} strokeWidth={1.9} absoluteStrokeWidth />
          </button>
        </div>
      </MapPane>
      <Panel
        rows={loading || failed ? null : selection.rows}
        counts={selection.counts}
        kinds={view.kinds}
        failed={failed}
        hovered={hoveredId}
        onToggle={toggle}
        onHover={hover}
        onRetry={() => {
          reload()
          reloadLoops()
        }}
      />
    </div>
  )
}

const rootRoute = createRootRoute()

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  validateSearch: parseSearch,
  component: App,
})

export const routeTree = rootRoute.addChildren([indexRoute])
