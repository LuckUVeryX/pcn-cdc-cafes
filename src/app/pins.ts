import L from "leaflet"
import type { PlaceKind } from "../contract"
import { budgetMark } from "./marks"

export const FAR_ZOOM = 14

const cache = new Map<string, L.DivIcon>()

export const pinIcon = (kind: PlaceKind, budgetMeal: boolean, far: boolean): L.DivIcon => {
  const key = `${kind}:${budgetMeal ? "budget" : "plain"}:${far ? "far" : "near"}`
  const cached = cache.get(key)
  if (cached) return cached
  const badge = budgetMeal
    ? `<i class="budget" aria-hidden="true">${budgetMark(7)}</i>`
    : ""
  // The hit box stays larger than the visible dot so close-zoom taps are easy.
  const box = far ? 22 : 32
  const icon = L.divIcon({
    className: "",
    iconSize: [box, box],
    iconAnchor: [box / 2, box / 2],
    html: `<div class="dot${far ? "" : " near"}" data-kind="${kind}">${badge}</div>`,
  })
  cache.set(key, icon)
  return icon
}

export const meIcon = L.divIcon({
  className: "",
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  html: '<div class="me"><span></span></div>',
})
