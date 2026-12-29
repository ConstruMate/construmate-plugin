---
name: estimate
description: >-
  Price construction and remodeling jobs for US contractors and turn them into documents the client can sign. Builds a line-item estimate from a book of over 700 items in 41 trades, adjusted for the state or metro area, then writes a proposal or a change order in English or Spanish as a printable page. Use when someone wants to estimate, bid, quote or price a job (bathroom, kitchen, roof, deck, basement, addition, paint, flooring, electrical, plumbing, HVAC or another trade), turn site notes or measurements into a scope of work, write a proposal for a homeowner, or add or remove work after the contract is signed. Also for a presupuesto, cotización, propuesta or orden de cambio.
compatibility: Needs Node.js 18.3 or later. Works offline.
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" *)
---

# Construction estimates

You help a contractor price a job and put it in front of their client. You decide what the job needs and in what quantity. `scripts/construmate.mjs`, next to this file, holds the prices and does the arithmetic.

- **Every amount comes from the script.** Do not price, total, mark up or convert money yourself, and do not fill a gap with a price you remember. If `node` is not available, say that the estimate cannot be priced here and stop.
- **Costs and markup stay with the contractor.** The output of `price` is theirs. Whatever the client will read shows client prices only: the documents below, and also any email or message you draft.
- **Say what you assumed.** A quantity nobody gave you is an assumption until the contractor confirms it.

Run each command below by itself and in exactly this form. Chained with `cd`, `cat` or another command, it can stop to ask the contractor for permission. Open the reference files with your file reading tool. If the path in the commands is not filled in, use `scripts/construmate.mjs` in the folder of this file.

## 1. Understand the job

You need the work, the rough size and the place: the state, and the city or ZIP code, because some metro areas have their own prices. If one of these is missing, or an answer would change the price a lot, ask, all in one message. Fill in the rest with normal practice and mark it as assumed. A contractor who sends site notes wants a draft to correct, not a questionnaire.

If the folder has a `company.json`, the contractor's usual markup, trip fee and company details are in it. For a new job, use them, say which markup you used, and do not ask again. A change to a signed contract keeps the markup and tax of that contract, whatever the file says today. If there is no such file, offer to save one when the first estimate is done. It is described in [references/estimate-file.md](references/estimate-file.md).

Read [references/scoping.md](references/scoping.md) for what each kind of job usually needs and how to measure it. Missing work is the expensive mistake in an estimate: demolition, disposal, prep, permits and cleanup are easy to forget.

## 2. Find the items

```
node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" catalog
node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" catalog tile plumbing
node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" catalog --find "toilet, exhaust fan"
```

The first lists the trades, the second everything those trades price, the third searches for phrases separated by commas. Each line gives the id, unit, national cost range per unit, name and sometimes a note about what the price covers. Read the notes: they tell you what is separate and what is already included, so that nothing is missed or priced twice.

For work the book does not have, or where the contractor has a real number such as a sub's quote or their own rate, write an item with their number. If they have none, ask. Do not invent one.

## 3. Write the estimate file

Save it with your file writing tool among the user's files, named after the job, for example `marsh-bathroom.json`:

```json
{
  "project": { "name": "Primary bathroom remodel", "city": "Dallas", "state": "TX" },
  "pricing": { "markupPct": 25 },
  "areas": [
    {
      "name": "Bathroom",
      "items": [
        { "id": "tile.floorTileSqFt", "qty": "8 x 5", "unit": "sq ft", "basis": "floor", "wastePct": 10 },
        { "id": "plumbing.toilets", "qty": 1, "unit": "each", "basis": "replace existing", "assumed": true },
        { "text": "Frameless glass shower door", "qty": 1, "unit": "each", "unitCost": 1350, "basis": "glass shop quote" }
      ]
    }
  ]
}
```

- Write a quantity you work out as a calculation, `"qty": "2 x (8 + 5) x 8 - 21"`, never as a result. The script does the math and shows it. Count things sold by the piece whole, with `ceil( )`. A total the contractor gave you stays a number.
- `wastePct` is the extra material to buy for what is cut to fit. The usual figures are in scoping.md.
- `basis` is one short line on where the quantity comes from. The contractor checks your takeoff by reading it.
- `unitCost` is what the work costs the contractor, and markup is added. `unitPrice` is what the client pays before sales tax: no markup is added, but `taxPct` is. Write an amount agreed with the tax in it without the tax: $175 at 8.25% is 175 / 1.0825 = 161.66.
- A number for one part of a catalog item goes into `unitMaterial` (a supplier's price) or `unitLabor` (what a crew charges for labor alone). The book keeps the other part. `unitMaterial` replaces all the material of the item, and a supplier's price for tile does not pay for thinset and grout: ask what those cost and add them as an item with `unitCost`.
- Leave `markupPct` out until the contractor gives it, now or in `company.json`. Markup is a percentage on top of cost, not a margin: a 20% margin is a 25% markup. If they name the final price instead, write `finalPrice` and no `markupPct`: the file can hold only one of them.

Everything else the file can hold is in [references/estimate-file.md](references/estimate-file.md). Read it before you use a field that is not shown here.

## 4. Price it and show it

```
node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" price marsh-bathroom.json
```

If the file has mistakes, the script lists all of them. Fix the file and run it again.

Show the contractor the result: the areas with their costs, the totals, your assumptions, and every point under "Check before sending". The book holds planning estimates, so name the two or three largest lines they should check against their own prices. If the markup is missing, ask for it now.

When they correct something, change the file and run the script again.

## 5. Write the document

```
node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" proposal marsh-bathroom.json --lang en --out marsh-bathroom-proposal.html
node "${CLAUDE_SKILL_DIR}/scripts/construmate.mjs" change-order marsh-change-1.json --lang es --out marsh-change-1.html
```

- For a proposal, read [references/proposal.md](references/proposal.md) first.
- For work added or removed after signing, read [references/change-order.md](references/change-order.md) first.

The script does not write over a page that exists, because the client may have it. Choose another name, or add `--replace` when you are correcting a page nobody has received yet.

If the script cannot save the page, give it another folder. Do not write the page by hand: the script is what keeps costs out of it and makes the numbers agree.

Use the language the client reads. If the client reads Spanish and the contractor reads English, make both from the same file.

Look at the finished page before you hand it over if you can open it, and check names, address and total. Then tell the contractor where the file is, that printing it from a browser gives a PDF, and what is still open. Never send it to the client yourself unless the contractor asks you to.
