import type { Place, PlaceKind } from "../contract"

const KIND: Record<string, PlaceKind> = {
  coffee: "coffee",
  bakes: "bakes",
  "ice cream": "ice-cream",
}

export const COLUMNS = ["name", "kind", "address", "lat", "lon", "budget_meal"] as const

/** Quoted fields, doubled quotes, CRLF or LF. */
export const parseCsv = (text: string): Array<Array<string>> => {
  const rows: Array<Array<string>> = []
  let row: Array<string> = []
  let field = ""
  let quoted = false
  const endRow = () => {
    row.push(field)
    if (row.length > 1 || row[0] !== "") rows.push(row)
    row = []
    field = ""
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') field += char
      else if (text[i + 1] === '"') {
        field += '"'
        i += 1
      } else quoted = false
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(field)
      field = ""
    } else if (char === "\n") endRow()
    else if (char !== "\r") field += char
  }
  if (field !== "" || row.length > 0) endRow()
  return rows
}

/** Reads data/places.csv. A bad row throws with its line number rather than dropping a place silently. */
export const parsePlaces = (text: string): Array<Place> => {
  const [header = [], ...rows] = parseCsv(text.replace(/^﻿/, ""))
  const at = Object.fromEntries(header.map((name, index) => [name.trim().toLowerCase(), index]))
  const missing = COLUMNS.filter((name) => at[name] === undefined)
  if (missing.length > 0) throw new Error(`places.csv has no ${missing.join(", ")} column`)
  const seen = new Map<string, number>()
  return rows.map((row, index) => {
    const cell = (name: (typeof COLUMNS)[number]) => (row[at[name]!] ?? "").trim()
    const fail = (detail: string) => new Error(`places.csv row ${index + 2}: ${detail}`)
    const name = cell("name")
    if (name === "") throw fail("no name")
    const kind = KIND[cell("kind").toLowerCase()]
    if (kind === undefined) throw fail(`kind "${cell("kind")}" is not Coffee, Bakes or Ice cream`)
    const lat = Number(cell("lat"))
    const lon = Number(cell("lon"))
    if (cell("lat") === "" || cell("lon") === "" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw fail("lat and lon must be numbers")
    }
    const id = `${lat},${lon},${name}`
    const firstRow = seen.get(id)
    if (firstRow !== undefined) throw fail(`duplicate place from row ${firstRow}`)
    seen.set(id, index + 2)
    return {
      id,
      name,
      kind,
      point: [lon, lat] as const,
      address: cell("address"),
      budgetMeal: cell("budget_meal").toLowerCase() === "y",
    }
  })
}
