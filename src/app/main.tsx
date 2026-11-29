import { RegistryProvider } from "@effect/atom-react"
import { RouterProvider } from "@tanstack/react-router"
import { createRoot } from "react-dom/client"
import { router } from "./router"
import "leaflet/dist/leaflet.css"
import "./styles.css"

const container = document.getElementById("root")

if (!container) throw new Error("index.html is missing #root")

createRoot(container).render(
  <RegistryProvider>
    <RouterProvider router={router} />
  </RegistryProvider>,
)
