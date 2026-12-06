# PCN CDC cafes

A map of Singapore cafes that take CDC vouchers and are within 1 km of a Park Connector loop. It covers coffee, bakes and ice cream.

Live at <https://luckuveryx.github.io/pcn-cdc-cafes/>.

Pan the map to where you want to ride. The list shows the places in view, nearest first. Tap a row to open the place in Google Maps. On a phone, tap a dot to see the place, then tap its card to open it in Google Maps. On a computer, hover a dot to see its name and click it to open Google Maps.

## Data

`data/places.csv` holds every place on the map, one row each:

| Column        | Value                                                           |
| ------------- | --------------------------------------------------------------- |
| `name`        | Shown in the list                                               |
| `kind`        | `Coffee`, `Bakes` or `Ice cream`                                |
| `address`     | Used for the Google Maps search                                 |
| `lat`, `lon`  | Position                                                        |
| `budget_meal` | `y` if the CDC merchant list marks it as offering a budget meal |

To add or remove a place, edit the CSV and push. If a row is malformed, the map shows an error instead of dropping the place.

`data/loops.geojson` holds the Park Connector loops.

## Running it

```sh
bun install
bun run dev        # build and serve at http://localhost:3000
bun run check      # type check, lint, format check and tests
bun run format     # rewrite sources in place
```

Every push to `main` deploys to GitHub Pages.
