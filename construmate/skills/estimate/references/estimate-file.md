# The estimate file

One JSON object. The script refuses unknown fields and lists every problem at once.

## A complete example

```json
{
  "project": {
    "name": { "en": "Hall bathroom remodel", "es": "Remodelación del baño del pasillo" },
    "address": "88 Orchard St, Austin, TX 78704",
    "state": "TX",
    "zip": "78704"
  },
  "client": { "name": "Rosa Delgado", "phone": "(512) 555-0117", "email": "rosa@example.com" },
  "company": {
    "name": "Blue Heron Builders",
    "license": "TX 0000000",
    "address": "12 Mill Rd, Austin, TX 78702",
    "phone": "(512) 555-0162",
    "email": "office@blueheron.example",
    "website": "blueheron.example"
  },
  "pricing": { "markupPct": 30, "materials": "standard", "adjustPct": 5, "taxPct": 0 },
  "areas": [
    {
      "name": { "en": "Demolition", "es": "Demolición" },
      "items": [
        { "id": "tile.demoOldTileSqFt", "qty": "8 x 5", "unit": "sq ft", "basis": "whole floor" },
        { "id": "demolitionHaulAway.fixtureRemovalCount", "qty": 1, "unit": "each", "basis": "old toilet, second floor", "access": "difficult", "text": { "en": "Toilet removal", "es": "Desinstalación del inodoro" } },
        { "id": "demolitionHaulAway.fixtureRemovalCount", "qty": 1, "unit": "each", "basis": "old shower door, second floor", "access": "difficult", "text": { "en": "Shower door removal", "es": "Desinstalación de la puerta de la ducha" } },
        { "id": "deliveryLogistics.debrisHaulLoadsEach", "qty": 1, "unit": "load", "basis": "one small room", "assumed": true }
      ]
    },
    {
      "name": { "en": "Bathroom", "es": "Baño" },
      "items": [
        { "id": "tile.floorTileSqFt", "qty": "8 x 5", "unit": "sq ft", "basis": "whole floor", "wastePct": 10, "unitMaterial": 6, "text": { "en": "Porcelain floor tile, client's choice up to $6 per sq ft", "es": "Piso de porcelanato a elección del cliente, hasta $6 por pie cuadrado" } },
        { "text": { "en": "Thinset and grout for the floor", "es": "Mortero adhesivo y lechada para el piso" }, "qty": 1, "unit": "set", "unitCost": 45, "basis": "supplier quote; the $6 pays for the tile alone" },
        { "id": "plumbing.toilets", "qty": 1, "unit": "each", "basis": "supplier quote plus labor", "unitCost": 540 },
        { "text": { "en": "Frameless glass shower door", "es": "Puerta de ducha de vidrio sin marco" }, "qty": 1, "unit": "each", "unitCost": 1350, "basis": "glass shop quote" },
        { "text": { "en": "Service call", "es": "Visita de servicio" }, "qty": 1, "unit": "trip", "unitPrice": 175, "basis": "contractor's flat fee" }
      ]
    }
  ],
  "proposal": {
    "number": "2026-014",
    "date": "2026-03-09",
    "validDays": 30,
    "summary": { "en": "We will lay a new tiled floor and install a new toilet and a frameless glass shower door. The shower itself, the walls and the vanity stay as they are.", "es": "Colocaremos piso nuevo de porcelanato e instalaremos un inodoro nuevo y una puerta de ducha de vidrio sin marco. La ducha, las paredes y el tocador se quedan como están." },
    "detail": "area",
    "exclusions": [{ "en": "Shower pan and walls, faucets, vanity and paint", "es": "Plato y paredes de la ducha, grifería, tocador y pintura" }, { "en": "Moving plumbing or electrical lines", "es": "Mover líneas de plomería o electricidad" }],
    "assumptions": [{ "en": "The subfloor is sound", "es": "El subpiso está en buen estado" }],
    "payments": [
      { "text": { "en": "Deposit at signing", "es": "Anticipo al firmar" }, "pct": 10, "deposit": true },
      { "text": { "en": "Tile complete", "es": "Azulejo terminado" }, "pct": 30 },
      { "text": { "en": "Final walkthrough", "es": "Revisión final" }, "rest": true }
    ],
    "start": { "en": "Week of April 6", "es": "Semana del 6 de abril" },
    "duration": { "en": "About 1 week", "es": "Alrededor de una semana" }
  }
}
```

## Text the client reads

Any text the client reads is a string, taken as English, or `{"en": "...", "es": "..."}`. For a Spanish document every such text needs `es`. The script lists the ones that are missing. Catalog items already have both names.

## project, client, company

| Field | Meaning |
|---|---|
| `project.name` | Title of the document. |
| `project.address` | Where the work is. |
| `project.state` | Two-letter code. Without it prices are national averages. |
| `project.zip` | In quotes. The surest way to price the job in the right place: large metro areas have their own prices. |
| `project.city` | Give it with the state when you do not know the ZIP. It finds the metro area for its larger cities. It only sets the prices; the client reads `project.address`. |
| `client.name`, `address`, `phone`, `email` | A document needs the name. |
| `company.name`, `license`, `address`, `phone`, `email`, `website` | A document needs the name. |
| `company.logo` | Image path relative to the estimate file: PNG, JPEG, WebP or SVG, up to 1 MB. |
| `company.style` | `construction` (default): a colored letterhead and ruled headings. `simple`: plain, saves ink. |
| `company.color` | The company's brand color, such as `"#1e293b"`. Text on it stays readable whatever the color. |

## pricing

| Field | Meaning |
|---|---|
| `markupPct` | Percent added to cost. 25 turns a cost of 100 into a price of 125. Use this or `finalPrice`, not both. |
| `finalPrice` | The whole price before tax, in whole dollars, when the contractor already knows it. It is spread over the items in proportion to their cost; items with a `unitPrice` keep it. Not for change orders. |
| `materials` | `budget` (material prices 15% lower), `standard` (default) or `premium` (25% higher). |
| `adjustPct` | Moves every book cost up or down, for example `10` when the contractor's costs run 10% above the book. Does not touch their own numbers. |
| `taxPct` | Sales tax on the whole price. Only if the contractor charges it this way: many states tax construction differently. |

## areas

A room, a phase or a trade: whatever the client would recognize. Each has a `name` and `items`.

| Item field | Meaning |
|---|---|
| `id` | A catalog item. Leave it out for work the book does not have. |
| `text` | What the client reads. Required without an `id`; with one, it replaces the catalog name. |
| `qty`, `unit` | `qty` is a number, or a calculation in quotes with `+`, `-`, `x`, `/`, parentheses and `ceil( )`, which rounds up: `"2 x (8 + 5) x 8 - 21"`, `"ceil(100 / 8) + 1"`. Nothing else is rounded but money. Catalog items sold whole, such as each, window, step or trip, take whole numbers only; for part of one, use an item without an `id`. The unit must be the catalog's for that item. Own items can use: each, sq ft, lin ft, mile, cu yd, hour, day, week, month, equipment day, room, door, window, crack, step, set, piece, sheet, gallon, ton, load, trip, visit, drop, point, array. |
| `basis` | Where the quantity comes from. Never printed for the client. |
| `assumed` | `true` when the contractor has not confirmed the quantity. |
| `unitCost` | The contractor's cost per unit, material and labor together. Markup is added. Replaces the book cost. |
| `unitMaterial`, `unitLabor` | The contractor's cost per unit for that part alone. The book keeps the rest of the item. `unitMaterial` has to pay for all of its material: when the supplier's price covers only the tile, shingles or flooring, add the thinset and grout, nails or adhesive as an item with `unitCost`. |
| `unitPrice` | What the client pays per unit, before sales tax. No markup is added; `taxPct` applies to it as to every other line. For an amount that already has the tax in it, divide by 1 plus the rate: $175 at 8.25% is 175 / 1.0825 = 161.66. |
| `wastePct` | Extra material to buy, in percent. With `10`, 100 sq ft of tile cost as much material as 110, and the labor stays at 100. Not for items with `unitCost` or `unitPrice`. |
| `batch` | Only for items billed in whole squares: a short name such as `gray` or `red` when two colors or models are bought apart, so that each is rounded up by itself. Lines with a different `unitMaterial` are kept apart anyway. |
| `access` | `easy` or `difficult`: tight sites, upper floors, long carries. |
| `complexity` | `simple` or `complex`: detailed or irregular work. |
| `credit` | `true` for work taken out. Change orders only, always with `unitPrice`. |

`access` and `complexity` exist only for the trades whose prices the book can adjust. The script says so if one does not apply; put the difference in `unitCost` instead.

Where the note in the catalog says that something is billed in whole squares, your own `unitMaterial` or `unitLabor` is too: 2,016 sq ft of shingles are charged as 2,100. The lines of one product are added up first and rounded up once, and up to 0.05 sq ft over a full square does not start another. When the contractor knows the invoice total, set `unitMaterial` to 0 and add the invoice as an item of its own with `unitCost`.

Enter finished quantities and put the waste in `wastePct`. The book does not add any by itself.

## proposal

| Field | Meaning |
|---|---|
| `number`, `date`, `validDays` | Date defaults to today, validity to 30 days. |
| `summary` | Two or three sentences on what the client gets. |
| `detail` | `area` (default): a price per area. `item`: a price per line. `total`: one price for everything. |
| `exclusions`, `assumptions` | Lists: what is not included, and what has to be true for this price to hold. |
| `payments` | Each has `text`, which says when it is due, and one of `pct`, `amount` or `rest: true`. Amounts are to the cent, every payment is above zero, and together they are the total. A percentage is rounded down to the cent, and the last one that is not a deposit takes the rest. Next to a fixed `amount` the percentages have to fit to the cent, so give the last payment `rest: true`. `deposit: true` marks the down payment, so that the script can check it. |
| `start`, `duration` | Free text. |
| `terms` | Replaces the two default terms: changes in writing, and hidden conditions. |
| `warranty` | Only what the contractor actually offers. |

## changeOrder

See [change-order.md](change-order.md).

## company.json

What stays the same from job to job, so that the contractor says it once. Write only what they told you, and change it when they give a new number. Every part is optional.

```json
{
  "company": { "name": "Blue Heron Builders", "phone": "(512) 555-0162", "color": "#1e293b" },
  "markupPct": 25,
  "tripFee": 175
}
```

The script does not read this file. For a new job, copy `company` into the estimate file and `markupPct` into `pricing`. A change order keeps the markup of its contract. Add `tripFee`, what the client pays for a visit before sales tax, as an item with `unitPrice` on small jobs, if they charge one there. When they tell you the fee and charge sales tax, ask whether the tax is in it.

The file holds the markup, so it is for the contractor only. Never send it to a client or quote from it in anything the client reads.
