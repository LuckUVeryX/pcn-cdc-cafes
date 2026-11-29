import { Schema } from "effect"

export const PlaceKind = Schema.Literals(["coffee", "bakes", "ice-cream"])
export type PlaceKind = typeof PlaceKind.Type

/** [longitude, latitude], the GeoJSON order. */
export const LngLat = Schema.Tuple([Schema.Number, Schema.Number])
export type LngLat = typeof LngLat.Type

export const Place = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  kind: PlaceKind,
  point: LngLat,
  address: Schema.String,
  budgetMeal: Schema.Boolean,
})
export interface Place extends Schema.Schema.Type<typeof Place> {}

export const LoopFeature = Schema.Struct({
  type: Schema.Literal("Feature"),
  properties: Schema.Struct({ loop: Schema.String }),
  geometry: Schema.Struct({
    type: Schema.Literal("MultiLineString"),
    coordinates: Schema.Array(Schema.Array(LngLat)),
  }),
})

/** `data/loops.geojson`. One feature per PCN loop. */
export const Loops = Schema.Struct({
  type: Schema.Literal("FeatureCollection"),
  features: Schema.Array(LoopFeature),
})
export interface Loops extends Schema.Schema.Type<typeof Loops> {}
