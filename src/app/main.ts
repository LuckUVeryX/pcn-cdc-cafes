import { Effect, Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { App } from "./App"
import { parseSearch } from "./search"
import "leaflet/dist/leaflet.css"
import "./styles.css"

if (location.pathname.endsWith("/index.html")) {
  history.replaceState(
    null,
    "",
    `${location.pathname.slice(0, -"index.html".length)}${location.search}${location.hash}`,
  )
}
const root = document.getElementById("root")
if (!root) throw new Error("index.html is missing #root")

BrowserHost.mount(
  App,
  {
    search: parseSearch(Object.fromEntries(new URLSearchParams(location.search))),
    collapsed: window.matchMedia("(max-width: 860px)").matches,
  },
  root,
).pipe(Layer.launch, Effect.runFork)
