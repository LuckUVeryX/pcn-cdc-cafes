import { createRouter } from "@tanstack/react-router"
import { routeTree } from "./App"

if (location.pathname.endsWith("/index.html")) {
  history.replaceState(
    null,
    "",
    `${location.pathname.slice(0, -"index.html".length)}${location.search}${location.hash}`,
  )
}

const directory = new URL(".", document.baseURI).pathname.replace(/\/+$/, "")

export const router = createRouter({
  routeTree,
  basepath: directory === "" ? undefined : directory,
  defaultPreload: false,
})
