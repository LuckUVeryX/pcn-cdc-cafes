// Serves dist/ the way a static host does. `bun ./index.html` cannot be used for dev:
// TanStack Router's development-only code crashes under Bun's HTML dev bundler, and that
// server answers every unknown path, including ./places.csv, with index.html.
// BASE_PATH (for example /pcn-cdc-cafes/) mimics a GitHub Pages project site.
import { join, normalize } from "node:path"

const root = join(import.meta.dir, "..", "dist")
const port = Number(process.env.PORT ?? 3000)
const base = `/${(process.env.BASE_PATH ?? "").replace(/^\/+|\/+$/g, "")}/`.replace("//", "/")

const server = Bun.serve({
  port,
  async fetch(req) {
    let pathname: string
    try {
      pathname = decodeURIComponent(new URL(req.url).pathname)
    } catch {
      return new Response("Bad request", { status: 400 })
    }
    if (pathname.includes("\0")) return new Response("Bad request", { status: 400 })
    if (pathname === base.slice(0, -1)) return Response.redirect(base, 301)
    if (!pathname.startsWith(base)) return new Response("Not found", { status: 404 })
    const path = normalize(`/${pathname.slice(base.length)}`)
    const file = Bun.file(join(root, path.endsWith("/") ? `${path}index.html` : path))
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 })
  },
})

console.log(`serving dist/ at ${new URL(base, server.url)}`)
