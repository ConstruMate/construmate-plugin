# ConstruMate for Claude

Price a construction or remodeling job and give your client a proposal they can sign. For contractors in the United States.

![A proposal for a bathroom remodel: total price, start date, and scope of work with a price for each area](images/proposal.png)

## Install

In Claude Code:

```
/plugin install construmate --marketplace construmate/construmate-plugin
```

## Try it

- "Estimate a bathroom remodel in Dallas, 5 by 8 feet: new floor and shower tile, vanity, toilet and fan. My markup is 25%."
- "Here are my notes from the site visit. Make a proposal for the homeowner in English and Spanish."
- "We found 24 square feet of rotted subfloor under the tub. Write a change order for the signed proposal."
- "Hazme una cotización para una terraza de madera de 12 por 16 pies en Phoenix."

## What you get

- **An estimate** by room or phase, with your cost, your markup and the client's price. It says where every quantity comes from and lists what to check before you send anything.
- **A proposal** in English or Spanish with the scope, price, payment schedule, exclusions and signature lines. It is a web page that prints cleanly, so you can save it as a PDF. Your costs and markup never appear in it. It carries your logo and brand color, in a bold style or a plain one that saves ink.
- **A change order** when the job changes after signing: what is added or removed, the new contract total and the effect on the schedule.

Your own numbers come first. A sub's quote or your flat fee replaces the book price for that line. A supplier's price replaces the material part of it. Claude can save your company details, markup and trip fee in a small file, `company.json`, next to your estimates, so you say them once per folder.

## Where the prices come from

The price book is part of the plugin: over 700 items in 41 trades, from ConstruMate. Each has a low and a high cost for material, labor and equipment. Prices are adjusted for your state, and for 57 metro areas such as Chicago, Dallas–Fort Worth and Los Angeles.

These are ConstruMate's own planning estimates. They are not quotes and do not come from a published cost index, so check the big lines against your own suppliers and subs before you commit to a price.

## What it runs

The plugin is one skill with one Node.js script and no other dependencies. Node.js 18.3 or later must be installed on your computer when you use Claude Code; the code environment on claude.ai has it.

The script reads the estimate file Claude writes and your logo if you name one, and it writes the page you ask for. It makes no network requests, stores nothing elsewhere and needs no account. Your conversation with Claude is handled by Claude as usual.

In its default mode, Claude Code asks you before it uses the skill for the first time and before Claude writes or changes the estimate file. Once you agree to the skill, its script runs without asking again, and that includes saving a proposal or change order. The script does not write over a page that exists unless it is run with `--replace`, which Claude is told to use only for a page nobody has received yet.

## Limits

- Prices are in US dollars, for the United States.
- The proposal is not a complete home improvement contract. Many states require their own wording, notices and cancellation rights. Have your contract terms checked once for your state.
- The book adds no minimum charge or trip fee. Claude asks about them on small jobs. Waste is a percentage on the line, usually 10%, and you can change it. Only emergency call-outs for water, fire and mold have a price.

## License

Free to use for your business, on as many jobs as you like. What you make with it is yours. You may pass on unchanged copies, but not sell the plugin, publish a changed version or reuse the price book in another product. The full terms are in [LICENSE](LICENSE).

## Help

Write to [support@construmate.app](mailto:support@construmate.app). ConstruMate also has a [web app](https://construmate.app) for estimates, client portals and invoices. The plugin works without it.
