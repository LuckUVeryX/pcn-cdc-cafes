import { useState } from "react"
import type { PlaceKind } from "../contract"
import { formatMetres } from "./geo"
import { BudgetIcon, KindIcon, RefreshCw } from "./icons"
import { KindChips } from "./KindChips"
import { mapsUrl } from "./places"
import type { Row } from "./select"
import { Coffee } from "lucide-react"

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

export function Panel({
  rows,
  counts,
  kinds,
  failed,
  hovered,
  onToggle,
  onHover,
  onRetry,
}: {
  rows: ReadonlyArray<Row> | null
  counts: Record<PlaceKind, number>
  kinds: ReadonlySet<PlaceKind>
  failed: boolean
  hovered: string | null
  onToggle: (kind: PlaceKind) => void
  onHover: (id: string | null) => void
  onRetry: () => void
}) {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia("(max-width: 860px)").matches)
  const total = counts.coffee + counts.bakes + counts["ice-cream"]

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
          <span className="panel-count">{rows === null ? "…" : `${total} in view`}</span>
        </div>
        <KindChips kinds={kinds} counts={counts} onToggle={onToggle} />
      </div>
      <div className="panel-body">
        {failed ? (
          <button
            type="button"
            className="retry"
            onClick={onRetry}
            aria-label="Reload places"
            title="Reload places"
          >
            <RefreshCw size={18} strokeWidth={1.9} absoluteStrokeWidth />
          </button>
        ) : rows === null ? (
          <Skeleton />
        ) : rows.length === 0 ? (
          <div className="void">
            <Coffee size={28} strokeWidth={1.9} absoluteStrokeWidth />
          </div>
        ) : (
          <div className="list">
            {rows.map((row) => (
              <PlaceRow key={row.place.id} row={row} hovered={hovered === row.place.id} onHover={onHover} />
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
