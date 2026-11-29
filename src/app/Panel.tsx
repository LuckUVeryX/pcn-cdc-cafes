import { useState, type ReactElement } from "react"
import type { AsyncResult } from "effect/reactivity/AsyncResult"
import type { PlaceKind } from "../contract"
import { formatMetres } from "./geo"
import { BudgetIcon, KindIcon, RefreshCw } from "./icons"
import { KindChips } from "./KindChips"
import { mapsUrl } from "./places"
import type { Row, Selection } from "./select"
import { Coffee } from "lucide-react"

type LoadStatus = AsyncResult<unknown, unknown>["_tag"]

function PlaceRow({
  row,
  hovered,
  onHover,
}: {
  row: Row
  hovered: boolean
  onHover: (id: string | null) => void
}) {
  const { place, distanceM } = row
  return (
    <a
      className="row"
      data-kind={place.kind}
      data-hovered={hovered || undefined}
      href={mapsUrl(place)}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(place.id)}
      onBlur={() => onHover(null)}
    >
      <span className="badge" aria-hidden="true">
        <KindIcon kind={place.kind} size={16} />
      </span>
      <span className="label">
        <span className="name">{place.name}</span>
        {place.budgetMeal ? (
          <i className="tag" title="Budget meal">
            <BudgetIcon size={9} />
          </i>
        ) : null}
      </span>
      <span className="dist">{formatMetres(distanceM)}</span>
    </a>
  )
}

function Skeleton() {
  return (
    <div className="list" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <div className="skeleton" key={index}>
          <i />
          <b />
          <em />
        </div>
      ))}
    </div>
  )
}

function Body({
  loadStatus,
  rows,
  hovered,
  onHover,
  onRetry,
}: {
  loadStatus: LoadStatus
  rows: ReadonlyArray<Row>
  hovered: string | null
  onHover: (id: string | null) => void
  onRetry: () => void
}): ReactElement {
  switch (loadStatus) {
    case "Initial":
      return <Skeleton />
    case "Failure":
      return (
        <button
          type="button"
          className="retry"
          onClick={onRetry}
          aria-label="Reload places"
          title="Reload places"
        >
          <RefreshCw size={18} strokeWidth={1.9} absoluteStrokeWidth />
        </button>
      )
    case "Success":
      if (rows.length === 0) {
        return (
          <div className="void">
            <Coffee size={28} strokeWidth={1.9} absoluteStrokeWidth />
          </div>
        )
      }
      return (
        <div className="list">
          {rows.map((row) => (
            <PlaceRow key={row.place.id} row={row} hovered={hovered === row.place.id} onHover={onHover} />
          ))}
        </div>
      )
  }
}

export function Panel({
  loadStatus,
  selection,
  kinds,
  hovered,
  onToggle,
  onHover,
  onRetry,
}: {
  loadStatus: LoadStatus
  selection: Selection
  kinds: ReadonlySet<PlaceKind>
  hovered: string | null
  onToggle: (kind: PlaceKind) => void
  onHover: (id: string | null) => void
  onRetry: () => void
}) {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia("(max-width: 860px)").matches)
  const inView = Object.values(selection.counts).reduce((total, count) => total + count, 0)

  return (
    <aside className={`panel${collapsed ? " collapsed" : ""}`} aria-label="Cafés in view">
      <button
        type="button"
        className="grab"
        aria-label={collapsed ? "Expand list" : "Collapse list"}
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((value) => !value)}
      >
        <span />
      </button>
      <div className="panel-head">
        <div className="panel-top">
          <h1 className="panel-title">Cafés on the PCN</h1>
          <span className="panel-count">{loadStatus === "Success" ? `${inView} in view` : "…"}</span>
        </div>
        <KindChips kinds={kinds} counts={selection.counts} onToggle={onToggle} />
      </div>
      <div className="panel-body">
        <Body
          loadStatus={loadStatus}
          rows={selection.rows}
          hovered={hovered}
          onHover={onHover}
          onRetry={onRetry}
        />
      </div>
    </aside>
  )
}
