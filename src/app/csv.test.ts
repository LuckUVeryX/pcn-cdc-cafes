import { expect, test } from "bun:test"
import { parsePlaces } from "./csv"

const HEADER = "name,kind,address,lat,lon,budget_meal\n"

test("reads quoted addresses and the budget flag", () => {
  const places = parsePlaces(
    `${HEADER}Wonder Gelato,Ice cream,"Waterloo Street, #01-30",1.298788,103.851967,y\r\n`,
  )
  expect(places).toEqual([
    {
      id: "1.298788,103.851967,Wonder Gelato",
      name: "Wonder Gelato",
      kind: "ice-cream",
      point: [103.851967, 1.298788],
      address: "Waterloo Street, #01-30",
      budgetMeal: true,
    },
  ])
})

test("a bad row names its line", () => {
  expect(() => parsePlaces(`${HEADER}A,Coffee,x,1.3,103.8,\nB,Tea,x,1.3,103.8,\n`)).toThrow(
    /row 3: kind "Tea"/,
  )
  expect(() => parsePlaces(`${HEADER}A,Coffee,x,,103.8,\n`)).toThrow(/row 2: lat and lon/)
})

test("a missing column is reported", () => {
  expect(() => parsePlaces("name,kind\nA,Coffee\n")).toThrow(/address, lat, lon, budget_meal/)
})

test("a repeated place keeps its first row", () => {
  const places = parsePlaces(
    `${HEADER}A,Coffee,x,1.3,103.8,\nB,Bakes,x,1.4,103.9,\nA,Bakes,y,1.30,103.80,y\n`,
  )
  expect(places.map((place) => [place.name, place.kind])).toEqual([
    ["A", "coffee"],
    ["B", "bakes"],
  ])
})
