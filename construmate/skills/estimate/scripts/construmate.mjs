#!/usr/bin/env node
/**
 * ConstruMate estimating for Claude. Runs offline on Node.js 18.3 or later; it
 * reads the files it is given and writes only the file named by --out.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { changeOrderHtml, proposalHtml } from './lib/documents.mjs';
import { EstimateError, book, findItems, money, paymentPlan, priceEstimate, say, unitRange } from './lib/estimate.mjs';

const USAGE = `Usage:
  construmate.mjs catalog                                 list the trades
  construmate.mjs catalog tile plumbing                   list what those trades price
  construmate.mjs catalog --find "toilet, exhaust fan"    search, phrases separated by commas
  construmate.mjs price <estimate.json>                   check and price an estimate
  construmate.mjs proposal <estimate.json> --lang en|es --out <file.html>
  construmate.mjs change-order <change.json> --lang en|es --out <file.html>
  Add --replace to write over a document that exists.`;

const itemLine = (item) => {
  const [low, high] = unitRange(item);
  return `${item.id} | ${item.unit} | ${money(low)}–${money(high)} | ${item.en}${item.note ? ` | ${item.note}` : ''}`;
};

function catalog(trades, find) {
  if (find) {
    for (const phrase of find.split(',').map((part) => part.trim()).filter(Boolean)) {
      const found = findItems(phrase);
      console.log(`${phrase}:`);
      console.log(found.length ? found.map((item) => `  ${itemLine(item)}`).join('\n') : '  nothing; try other words, or list the trade');
    }
    return;
  }
  if (!trades.length) {
    for (const [trade, { label }] of Object.entries(book.trades)) {
      console.log(`${trade} | ${label} | ${book.items.filter((item) => item.id.startsWith(`${trade}.`)).length} items`);
    }
    return;
  }
  // "demolition" is enough for demolitionHaulAway.
  const matches = (word) => (book.trades[word] ? [word] : Object.keys(book.trades).filter((trade) => `${trade} ${book.trades[trade].label}`.toLowerCase().includes(word.toLowerCase())));
  const wanted = new Set(trades.flatMap(matches));
  if (wanted.size) console.log('id | unit | national cost per unit, low–high | what it is | note');
  for (const trade of wanted) for (const item of book.items) if (item.id.startsWith(`${trade}.`)) console.log(itemLine(item));
  const unknown = trades.filter((word) => !matches(word).length);
  if (unknown.length) throw new EstimateError([`No trade called ${unknown.join(', ')}. Trades: ${Object.keys(book.trades).join(', ')}`]);
}

/** The contractor's own view: costs, markup, price and what to check. */
function summary(estimate, priced) {
  const { totals, region, areas } = priced;
  const cell = (n) => (n === null ? '–' : money(n));
  const kindNames = { material: 'materials', labor: 'labor', equipment: 'equipment', permit: 'permits', other: 'other', own: 'your own costs' };
  const lines = [
    `# ${estimate.project?.name ? say(estimate.project.name) : 'Estimate'}`,
    'For the contractor only: this shows costs and markup.',
    '',
    `Region: ${region.label} (labor × ${region.factor}). Materials: ${priced.materials}.${priced.adjustPct ? ` Book costs adjusted ${priced.adjustPct}%.` : ''}`,
  ];
  for (const area of areas) {
    lines.push('', `## ${say(area.name)}`, '', '| Work | Quantity | From | Cost | Client price |', '|---|---:|---|---:|---:|');
    for (const item of area.items) {
      const basis = `${item.calculation ? `${item.calculation}; ` : ''}${item.basis}${item.wastePct ? `; material +${item.wastePct}% waste` : ''}${item.assumed ? ' (assumed)' : ''}`;
      lines.push(`| ${say(item.name)} | ${item.qty.toLocaleString('en-US')} ${item.unit} | ${basis} | ${cell(item.cost)} | ${cell(item.price)} |`);
    }
    lines.push(`| **Area total** | | | **${cell(area.cost)}** | **${cell(area.price)}** |`);
  }
  lines.push('', '## Totals', '', `Cost: ${money(totals.cost)} (${Object.entries(totals.kinds).map(([kind, n]) => `${kindNames[kind]} ${money(n)}`).join(', ')})`);
  if (totals.ownPrices) lines.push(`Set by you as prices, no cost known: ${money(totals.ownPrices)}`);
  if (totals.markup !== null) lines.push(`Markup: ${money(totals.markup)}${totals.cost ? ` (${((totals.markup / totals.cost) * 100).toFixed(1)}% of cost, ${((totals.markup / (totals.cost + totals.markup)) * 100).toFixed(1)}% margin)` : ''}`);
  if (totals.tax) lines.push(`Sales tax: ${money(totals.tax)}`);
  if (totals.total !== null) lines.push(`Client price: ${money(totals.total)}`);
  if (totals.high > totals.low) {
    lines.push(`Cost range for this scope: ${money(Math.round(totals.low))}–${money(Math.round(totals.high))}`, '', BOOK_NOTE);
  }
  return lines.join('\n');
}

const checks = (flags) => (flags.length ? `\n## Check before sending\n\n${flags.map((flag) => `- ${flag}`).join('\n')}` : '');
const BOOK_NOTE = 'Book costs are planning estimates at 2026 US prices, before markup. They are not quotes: check the big items against current supplier and sub prices.';

function readEstimate(file) {
  if (!file) throw new EstimateError(['Name the estimate file.', '', USAGE]);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); // Windows editors add the mark
  } catch (error) {
    throw new EstimateError([`Cannot read ${file}: ${error.message}`]);
  }
}

/** Local calendar date, the one the contractor would write on the page. */
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** What a document says, or leaves out, that can cost the contractor later. */
function termFlags({ proposal, changeOrder }, { region, totals: { total } }) {
  if (changeOrder) return changeOrder.payment ? [] : ['The page does not say when the difference is paid or credited. Ask, and add changeOrder.payment.'];
  if (region.state !== 'CA' || !proposal?.payments) return [];
  const law = 'Business and Professions Code 7159.5';
  const cap = `California caps the down payment on home improvement work at $1,000 or 10% of the price, whichever is less (${law}).`;
  const plan = paymentPlan(proposal.payments, total);
  const deposits = plan.filter((payment) => payment.deposit);
  const down = deposits.reduce((sum, payment) => sum + payment.due, 0);
  const flags = [];
  if (!deposits.length) flags.push(`${cap} No payment here has deposit: true. Set it if one is due before the work starts.`);
  else if (down > Math.min(1000, total / 10)) flags.push(`${cap} This one is ${money(down)}.`);
  let paid = 0;
  const steps = plan.map((payment) => { paid += payment.due; return { ...payment, paid }; }).slice(0, -1).filter((payment) => !payment.deposit);
  if (steps.length) {
    flags.push(`In California a progress payment may not be more than the work done and the material delivered by then (${law}). Compare each step with the areas finished by then: ${steps.map((step) => `after "${say(step.text)}" the client has paid ${money(+step.paid.toFixed(2))} of ${money(total)}`).join('; ')}.`);
  }
  return flags;
}

function writeDocument(render, file, { lang, out, replace }) {
  if (!['en', 'es'].includes(lang)) throw new EstimateError(['Choose the client\'s language: --lang en or --lang es']);
  if (!out || path.extname(out) !== '.html') throw new EstimateError(['Name the document: --out <file.html>']);
  const estimate = readEstimate(file);
  const priced = priceEstimate(estimate);
  const html = render(estimate, priced, { lang, today: today(), baseDir: path.dirname(path.resolve(file)) });
  const flags = [...priced.flags, ...termFlags(estimate, priced)];
  try {
    fs.writeFileSync(out, html, { flag: replace ? 'w' : 'wx' });
  } catch (error) {
    throw new EstimateError([error.code === 'EEXIST'
      ? `${out} already exists, and the client may have it. Choose another name, or add --replace to write over it.`
      : `Cannot write ${out}: ${error.message}. Choose a folder that exists and can be written to.`]);
  }
  console.log(`Wrote ${out}: ${money(priced.totals.total)}. To make a PDF, open it in a browser and print.${checks(flags)}`);
}

function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { find: { type: 'string' }, lang: { type: 'string' }, out: { type: 'string' }, replace: { type: 'boolean' }, help: { type: 'boolean' } },
  });
  const [command, ...rest] = positionals;
  if (values.help || !command) return console.log(USAGE);
  if (command === 'catalog') return catalog(rest, values.find);
  if (command === 'price') {
    const estimate = readEstimate(rest[0]);
    const priced = priceEstimate(estimate);
    return console.log(summary(estimate, priced) + checks(priced.flags));
  }
  if (command === 'proposal') return writeDocument(proposalHtml, rest[0], values);
  if (command === 'change-order') return writeDocument(changeOrderHtml, rest[0], values);
  throw new EstimateError([`Unknown command "${command}".`, '', USAGE]);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof EstimateError) && !String(error.code).startsWith('ERR_PARSE_ARGS')) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
