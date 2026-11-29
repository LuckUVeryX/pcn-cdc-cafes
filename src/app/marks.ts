// Path data copied from lucide-react's ticket icon node. Rendering it through react-dom/server
// pulled the whole server renderer into the bundle.
const BUDGET_PATHS: ReadonlyArray<string> = [
  "M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z",
  "M13 5v2",
  "M13 17v2",
  "M13 11v2",
]

const svgMark = (paths: ReadonlyArray<string>, size: number, strokeWidth: number): string => {
  const width = strokeWidth * (24 / size)
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths
    .map((d) => `<path d="${d}"/>`)
    .join("")}</svg>`
}

export const budgetMark = (size: number): string => svgMark(BUDGET_PATHS, size, 2.4)
