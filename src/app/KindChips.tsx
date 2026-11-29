import type { PlaceKind } from "../contract"
import { KindIcon } from "./icons"
import { KIND_LABEL, KINDS } from "./places"

export function KindChips({
  kinds,
  counts,
  onToggle,
}: {
  kinds: ReadonlySet<PlaceKind>
  counts: Readonly<Record<PlaceKind, number>>
  onToggle: (kind: PlaceKind) => void
}) {
  return (
    <div className="chips">
      {KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className="chip"
          data-kind={kind}
          aria-pressed={kinds.has(kind)}
          aria-label={`${KIND_LABEL[kind]}, ${counts[kind]} in view`}
          title={KIND_LABEL[kind]}
          onClick={() => onToggle(kind)}
        >
          <span className="g" aria-hidden="true">
            <KindIcon kind={kind} size={17} />
          </span>
          <span className="n">{counts[kind]}</span>
        </button>
      ))}
    </div>
  )
}
