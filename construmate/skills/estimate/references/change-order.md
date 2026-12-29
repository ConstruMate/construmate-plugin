# Change orders

A change order records work added to or taken out of a signed contract, what it does to the price and the schedule, and both signatures. It should be signed before the extra work starts. California, for one, does not let a contractor enforce a change against a homeowner unless the order states the work, the amount and the effect on the payments or the completion date.

Make a new file for each one. Do not edit the signed estimate.

```json
{
  "project": { "name": "Hall bathroom remodel", "address": "88 Orchard St, Austin, TX 78704", "state": "TX", "zip": "78704" },
  "client": { "name": "Rosa Delgado" },
  "company": { "name": "Blue Heron Builders", "phone": "(512) 555-0162" },
  "pricing": { "markupPct": 30 },
  "areas": [
    {
      "name": "Bathroom",
      "items": [
        { "id": "flooring.subfloorRepairSqFt", "qty": "6 x 4", "unit": "sq ft", "basis": "rot under the old tub" },
        { "text": "Credit: glass shower door, supplied and installed by your own glass shop", "qty": 1, "unit": "each", "unitPrice": 1755, "credit": true, "basis": "price in the signed proposal" }
      ]
    }
  ],
  "changeOrder": {
    "number": "1",
    "contractDate": "2026-03-16",
    "reason": "We found rotted subfloor under the old tub. Your own glass shop will supply and install the shower door.",
    "originalPrice": 14850,
    "previousChanges": 0,
    "addedDays": 2,
    "payment": "The difference comes off the final payment."
  }
}
```

| Field | Meaning |
|---|---|
| `number` | 1, 2, 3 within the project. |
| `date` | Defaults to today. |
| `contractDate` | When the original contract was signed. |
| `reason` | Written to the client, in plain words: what was found or asked for. |
| `originalPrice` | Total of the signed contract, tax included. |
| `previousChanges` | Total of each earlier change order, in order and with its tax: `[541.25, -200]`. `0` if there are none. If only their sum is known, that one number; undoing a change can then be a cent off. |
| `addedDays` | Working days added. `0` if none, negative if the job gets shorter. |
| `payment` | When the client pays the difference, or gets it back. |

- **Added work** is priced like any estimate, with the markup of the signed estimate unless the contractor says otherwise. Do not take it from `company.json`, which may have changed since. If you cannot see that estimate, ask.
- **Removed work** gets `credit: true`, and a `text` that says it is a credit. Credit the price from the signed proposal with `unitPrice`, not today's book price. If the contractor keeps part of it, for material already ordered or time already spent, credit the smaller amount and say why in `reason`.
- **The client buys only the product** and the contractor still installs it: credit the product alone. Ask how much of the signed price was the installation, unless the proposal shows it.
- **Tax:** if the contract was taxed, set the same `taxPct` and credit the price before tax. The script takes the tax off as well: removing a $1,000 line at 8.25% lowers the contract by $1,082.50. It works the tax out on the whole contract before and after the change, so the tax on one change can be a cent off its own percentage, and the contract always comes out right. Undoing the latest change gives back exactly what it added. Undoing an older one can move a cent from one document to another, and the contract total is still right. That takes every number in `previousChanges` to the cent, as the earlier documents show it.
- The contract total can fall to zero but not below it. The script stops there, because one of the numbers is wrong.
- Every line shows its price here, so the client sees exactly what they approve.
- Ask for any of these numbers you do not have. Never guess the original price.
