import { Effect, Option, Schema } from "effect"
import { FetchHttpClient, HttpClient } from "effect/http"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import { Loops, type LngLat } from "../contract"
import { parsePlaces } from "./csv"

export class LoadFailed extends Schema.TaggedError<LoadFailed>()("App.LoadFailed", {
  file: Schema.String,
  cause: Schema.Defect(),
}) {}

const runtime = Atom.runtime(FetchHttpClient.layer)

const fetchText = (file: string) =>
  HttpClient.get(new URL(file, document.baseURI).href).pipe(Effect.flatMap((response) => response.text))

export const placesAtom = runtime.atom(
  fetchText("./places.csv").pipe(
    Effect.flatMap((text) => Effect.try(() => parsePlaces(text))),
    Effect.mapError((cause) => new LoadFailed({ file: "places.csv", cause })),
  ),
)

export const loopsAtom = runtime.atom(
  fetchText("./loops.geojson").pipe(
    Effect.flatMap((text) => Effect.try(() => JSON.parse(text) as unknown)),
    Effect.flatMap(Schema.decodeUnknownEffect(Loops)),
    Effect.mapError((cause) => new LoadFailed({ file: "loops.geojson", cause })),
  ),
)

export const loopFeaturesAtom = Atom.make((get) =>
  AsyncResult.map(get(loopsAtom), (loops) => loops.features),
)

/** The rider's position. Device state, never written to the URL. */
export const positionAtom = Atom.make(Option.none<LngLat>())

/** The row under the pointer, so its pin can rise. */
export const hoveredAtom = Atom.make(Option.none<string>())
