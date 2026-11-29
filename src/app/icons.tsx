import { Coffee, Cookie, IceCreamCone, LocateFixed, RefreshCw, Ticket } from "lucide-react"
import type { PlaceKind } from "../contract"

export const KIND_ICON = {
  coffee: Coffee,
  bakes: Cookie,
  "ice-cream": IceCreamCone,
} as const

export const BUDGET_ICON = Ticket
export const STROKE = 2

export function KindIcon({ kind, size = 18 }: { kind: PlaceKind; size?: number }) {
  const Icon = KIND_ICON[kind]
  return <Icon size={size} strokeWidth={STROKE} absoluteStrokeWidth aria-hidden="true" />
}

export function BudgetIcon({ size = 9 }: { size?: number }) {
  return <BUDGET_ICON size={size} strokeWidth={2.2} absoluteStrokeWidth aria-hidden="true" />
}

export { LocateFixed, RefreshCw }
