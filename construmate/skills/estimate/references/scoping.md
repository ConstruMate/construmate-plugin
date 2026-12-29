# Scoping and measuring

## What each job usually needs

Walk through the list for the job and put in what applies. Ask about a line only when the answer changes the price a lot. The names in code are catalog trades or items.

**Every job**
- Demolition: `demolitionHaulAway`. Disposal: one of the dumpsters or haul-aways in `deliveryLogistics`, not several for the same debris.
- Floor and dust protection `miscellaneousOther.siteProtectionCount`, final cleaning `miscellaneousOther.finalCleanupCount`.
- Permits: `miscellaneousOther.buildingPermitCount` and the electrical, plumbing and mechanical ones. Fees vary widely by city; use the real fee when it is known.
- Homes built before 1978 can have lead paint, and older materials asbestos: `demolitionHaulAway.leadPaintTestingCount`, `demolitionHaulAway.asbestosTestingCount`.
- Patching and paint where walls or ceilings are opened.

**Bathroom:** `demolitionHaulAway.bathroomTeardownFullCount` for the whole room, or only what comes out. Behind wet tile: `tile.backerBoardSqFt` and `tile.waterproofMembraneSqFt`. Then `tile.curbThresholdLinFt`, `tile.nicheEach`, `tile.edgeTrimLinFt`, `plumbing.showerPanBase` or `plumbing.bathtubInstall`, `plumbing.showerGlassDoor`, faucets, toilet, `plumbing.shutoffValves`, `hvac.bathExhaustFanCount`, `electrical.gfciOutlets`, lights, `drywall.moistureResistantSqFt` outside the shower, paint, baseboard, vanity, mirror. If a fixture moves: `plumbing.drainLineLinFt` and `plumbing.waterLineLinFt`.

**Kitchen:** `demolitionHaulAway.kitchenTeardownFullCount`. Cabinets by the foot of run, countertop area, `countertops.sinkCutoutEach`, backsplash. The sink: the cutout and the faucet do not include it, and the book has no price for the sink itself, setting it or connecting the drain. Ask who buys and installs it, and add their number as an item or note that a sub's bid covers it. Sink faucet, `plumbing.garbageDisposal`, installation of each appliance, range hood with `appliances.ventDuctingLinFt`, `electrical.dedicatedCircuits`, `electrical.gfciOutlets`, `electrical.underCabinetLightingLinFt`, flooring, drywall repair, paint, cabinet hardware.

**Roof:** `roofing.tearOff` for each layer, the covering, `roofing.underlaymentSqFt`, `roofing.iceWaterShieldSqFt` at eaves and valleys in cold states, `roofing.ridgeCapLinFt`, `roofing.ridgeVentLinFt`, `roofing.flashingValleyLinFt`, `roofing.flashingPipeBootEach`, `roofing.flashingChimneyCount`, an allowance of `roofing.deckingRepairSqFt`, gutters.

**Deck:** `decks.footingsEach`, `decks.joistFramingSqFt`, `decks.ledgerFlashingLinFt` if it is attached to the house, boards, `decks.woodRailingLinFt` or, for metal and composite, `decks.railingLinFt` (codes usually require one above 30 inches), `decks.stairStepsEach`, `decks.sealStainSqFt` for wood, `decks.demoOldDeckSqFt`.

**Basement or room addition:** moisture first (`waterproofing`), then framing, wiring and plumbing rough-in, `insulation`, drywall hung and finished, doors, trim, paint, flooring, heating and cooling. A bedroom needs smoke and CO detectors and an emergency way out. `windowsDoors.egressWindows` is only for a new opening below grade: its price includes cutting the wall, digging and the window well, but not a drain or a ladder. Ask how deep the well is, where its water goes and what the supplier's package has. Add `waterproofing.windowWellDrainEach` if nobody else brings the drain. Codes usually ask for a ladder or steps in a well deeper than 44 inches: the book has none, so ask for the price. Above grade take the window of the plans, such as `windowsDoors.casementWindows`, and tell the contractor to check its clear opening and sill height against the local code. An addition also needs excavation, foundation, roof framing, sheathing, roofing, windows, siding, `miscellaneousOther.architecturalDrawingsCount` and often `miscellaneousOther.engineeringReportCount`.

**Interior paint:** walls, ceilings, `painting.trimLinFt`, doors, `drywall.patchSmallCount`, `painting.primerCoatSqFt` over stains, bare drywall or strong colors.

**Flooring:** removal of the old floor, `flooring.floorLevelingSqFt`, `flooring.underlaymentPaddingSqFt` or `flooring.moistureBarrierSqFt` over concrete, `flooring.transitionStripsLinFt`, baseboard, stairs.

**Siding, windows and doors:** `stuccoSiding.weatherBarrierSqFt`, `stuccoSiding.trimLinFt`, corners, `stuccoSiding.caulkingSealingLinFt`, `stuccoSiding.scaffolding` above one story, inside casing and paint, `windowsDoors.includeDemo` for the old units.

**Heating and cooling:** equipment, duct repair or replacement, thermostat, `electrical.dedicatedCircuits`, mechanical permit.

**Fence:** removal of the old fence, posts, gates, stain.

**Concrete, driveway, drainage:** removal, `driveways.baseGravelSqFt`, `driveways.expansionJointsLinFt`, `drainage`, `excavation.haulOffCuYd`.

**Anything that digs**, posts and footings included: remind the contractor to call 811 before the work. The utilities mark their own lines for free, so that is never an item. They do not mark private ones, such as gas to a pool heater or power to a shed. If there may be some, ask, and add `excavation.utilityLocateEach` for a locating company.

**Water, fire or mold damage:** call-out, extraction, equipment by unit and day, removal, treatment, then the rebuild as a normal job.

## What the book leaves out

- A trip charge or minimum. On a small job these can be most of the price, so ask what the contractor charges to show up. Only the emergency call-out for water, fire and mold has a price: `restoration.emergencyCalloutEach`.
- Overtime, parking, and the contractor's overhead and profit. The last two belong in the markup. For a long drive there is `miscellaneousOther.travelMiles`.

## Measuring

| Quantity | How |
|---|---|
| Wall area | Perimeter x ceiling height. Leave single doors and windows in; subtract larger openings. |
| Shower walls | Total width of the tiled walls x tile height. |
| Drywall | Walls plus ceiling. Finishing is the same area again, as its own item. |
| Baseboard | Perimeter minus door openings. |
| Countertop | Run in feet x 25.5 / 12, for the standard depth of 25.5 inches. Add islands and overhangs. |
| Roof surface | Footprint with overhangs x slope factor: 1.03077641 at 3/12, 1.05409255 at 4/12, 1.08333333 at 5/12, 1.11803399 at 6/12, 1.15770367 at 7/12, 1.20185043 at 8/12, 1.25000000 at 9/12, 1.30170828 at 10/12, 1.41421356 at 12/12. Use every digit, in `qty`: `"38 x 50 x 1.05409255"`. Slopes of different pitch each get their own line. If the pitch is a guess, mark it `assumed`: it can move the roof by a whole square. |
| Posts, piers | Gaps rounded up, plus one: `"ceil(100 / 8) + 1"` for a straight 100 ft fence with posts at most 8 ft apart. Every straight run gets its own `ceil`, and a corner post counts once. If the posts at both ends are already there, it is minus one. |
| Balusters | They stand between posts, so there is one fewer than gaps: `"ceil((72 + 1.5) / (3.75 + 1.5)) - 1"` for an opening of 72 inches, balusters 1.5 inches wide and gaps of at most 3.75 inches. Every opening gets its own `ceil`. Codes usually want gaps under 4 inches. |
| Siding | Perimeter x wall height, plus gables (width x height / 2), minus large openings. |
| Concrete | Length x width x thickness in feet / 27 = cubic yards. |
| Excavated soil | Hole volume in cubic yards x about 1.25 to haul it off, because loose soil takes more room. |

**Waste:** measure the finished work and set `wastePct` on material that is cut to fit: 10 for tile, plank flooring, drywall, siding, decking and shingles; 15 for tile laid diagonally or a roof with many valleys. The contractor's own figure wins.

No size at all? Use a common one, mark it assumed and say so: a hall bathroom is about 5 x 8 ft with 8 ft ceilings, a two-car garage about 20 x 20 ft.

From photos, count things and read materials, but do not trust them for dimensions. From plans, use the written dimensions and not the drawing's scale.
