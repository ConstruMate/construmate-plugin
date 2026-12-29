/**
 * Reads, checks and prices an estimate file. Every amount this plugin reports
 * is calculated here, from price-book.json and the contractor's own numbers.
 */
import fs from 'node:fs';
import { UNITS } from './wording.mjs';

export const book = JSON.parse(fs.readFileSync(new URL('../price-book.json', import.meta.url), 'utf8'));
const byId = new Map(book.items.map((item) => [item.id, item]));

/** Trades whose prices the book can adjust for site access and complexity. */
const ADJUSTABLE = new Set(Object.keys(book.adjust.access.difficult));
/** What a material grade does to material prices. Labor does not change. */
const GRADES = { budget: 0.85, standard: 1, premium: 1.25 };
/** Fields that replace one part of a book cost with the contractor's own number. */
const OWN_PART = { unitMaterial: 'material', unitLabor: 'labor' };
/** Labor follows the local market in full, everything else by this share. */
const NON_LABOR_REGION_SHARE = 0.3;
/** Below this cost a job is dominated by the trip, which the book does not price. */
const SMALL_JOB = 1000;

const cents = (n) => +n.toFixed(2);
export const sum = (values) => cents(values.reduce((total, n) => total + n, 0));

/** An estimate that cannot be priced or printed as written, with every reason. */
export class EstimateError extends Error {
  constructor(problems) {
    super(problems.join('\n'));
    this.problems = problems;
  }
}

// ---------------------------------------------------------------- the catalog

const SMALL_WORDS = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'para', 'y']);
const wordsOf = (text) => text.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase()
  .normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z0-9]+/).filter((word) => word && !SMALL_WORDS.has(word));
const index = book.items.map((item) => {
  const trade = item.id.split('.')[0];
  return [item, wordsOf(`${item.id} ${item.en} ${item.es} ${book.trades[trade].label} ${book.trades[trade].es}`)];
});

/** Items whose name, id or trade contains every word of the phrase, in any form of the word. */
export function findItems(phrase) {
  const wanted = wordsOf(phrase).map((word) => (word.length > 4 ? word.replace(/(ing|e?s|e)$/, '') : word));
  return wanted.length ? index.filter(([, words]) => wanted.every((w) => words.some((word) => word.startsWith(w)))).map(([item]) => item) : [];
}

/** National unit cost range of an item, all kinds of cost together. */
export const unitRange = (item) => [0, 1].map((end) => sum(Object.values(item.cost).map((range) => range[end])));

// ------------------------------------------------------------------ the region

const metros = Object.entries(book.regions.metros);
/** A city as people write it: "Saint Paul", "St Paul" and "St. Paul" are one place. */
const cityKey = (name) => name.split(',')[0].trim().toLowerCase().replace(/[.'’]/g, '')
  .replace(/^saint /, 'st ').replace(/^ft /, 'fort ').replace(/^mt /, 'mount ');
const metroByZip = (zip) => metros.find(([, metro]) => metro.zip3.includes(zip?.slice(0, 3)));
const metroByCity = (city, state) => metros.find(([, metro]) => metro.state === state && metro.cities.some((name) => cityKey(name) === cityKey(city)));

/** Where a job is priced: by its ZIP, else by its city, else by the state alone. */
export function regionFor({ city = '', state, zip } = {}) {
  const code = state?.toUpperCase();
  const [label, metro] = metroByZip(zip) ?? metroByCity(city, code) ?? [];
  if (metro) return { label, factor: metro.factor, state: metro.state, metro: true };
  if (!code) return { label: 'national average', factor: 1, state: null, metro: false };
  const [name, factor] = book.regions.states[code];
  return { label: name, factor, state: code, metro: false };
}

// ------------------------------------------------------------- the file format

/** Works out a quantity such as "2 x (8 + 5) x 8 - 21" or "ceil(100 / 8) + 1". NaN when it is not a calculation. */
export function calculate(text) {
  const tokens = text.toLowerCase().replace(/[x×]/g, '*').match(/ceil|\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
  let at = 0;
  const factor = () => {
    const token = tokens[at++] ?? '';
    if (token === 'ceil') return tokens[at] === '(' ? Math.ceil(factor() - 1e-9) : NaN;
    if (token !== '(') return /\d/.test(token) ? Number(token) : NaN;
    const inside = total();
    return tokens[at++] === ')' ? inside : NaN;
  };
  const chain = (next, plus, minus) => {
    let value = next();
    while (tokens[at] === plus || tokens[at] === minus) {
      const first = tokens[at++] === plus;
      const other = next();
      if (plus === '+') value = first ? value + other : value - other;
      else value = first ? value * other : value / other;
    }
    return value;
  };
  const total = () => chain(() => chain(factor, '*', '/'), '+', '-');
  const value = total();
  return at === tokens.length ? value : NaN;
}
/** A quantity as a number. Only money is rounded: a calculation is worth the same as its result typed in. */
const quantityOf = (qty) => (typeof qty === 'string' ? Number(calculate(qty).toFixed(9)) : qty);
/** Units of the book that exist only whole. Half a load can be hauled; half a post cannot be set. */
const WHOLE = new Set(['each', 'window', 'step', 'set', 'piece', 'drop', 'point', 'array', 'trip', 'visit']);

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isWording = (value) => isText(value)
  || (value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length > 0 && Object.entries(value).every(([lang, text]) => ['en', 'es'].includes(lang) && isText(text)));
const oneOf = (...options) => ({ is: (value) => options.includes(value), say: `must be ${options.map((o) => `"${o}"`).join(' or ')}` });

const text = { is: isText, say: 'must be a non-empty string' };
const wording = { is: isWording, say: 'must be a string, or {"en": "...", "es": "..."}' };
const wordings = { is: (value) => Array.isArray(value) && value.every(isWording), say: 'must be a list of strings or {"en", "es"} pairs' };
const list = { is: (value) => Array.isArray(value) && value.length > 0, say: 'must be a non-empty list' };
const amount = { is: (value) => Number.isFinite(value) && value >= 0, say: 'must be a number, zero or more' };
const positive = { is: (value) => Number.isFinite(value) && value > 0, say: 'must be a number above zero' };
const quantity = { is: (value) => positive.is(quantityOf(value)), say: 'must be a number above zero, or a calculation in quotes such as "2 x (8 + 5) x 8"' };
const dollars = { is: (value) => Number.isInteger(value) && value > 0, say: 'must be a whole number of dollars' };
const toTheCent = (field) => ({ is: (value) => field.is(value) && cents(value) === value, say: `${field.say}, with at most two decimals` });
const signed = { is: Number.isFinite, say: 'must be a number' };
const changes = { is: (value) => [value].flat().every(toTheCent(signed).is), say: 'must be the total of each earlier change order, such as [541.25, -200], with at most two decimals, or 0' };
const adjustment = { is: (value) => Number.isFinite(value) && value > -100, say: 'must be a percentage above -100' };
const color = { is: (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value), say: 'must be a color like "#1e293b"' };
const flag = { is: (value) => typeof value === 'boolean', say: 'must be true or false' };
const yes = { is: (value) => value === true, say: 'can only be true; leave it out otherwise' };
const zipCode = { is: (value) => typeof value === 'string' && /^\d{5}(-\d{4})?$/.test(value), say: 'must be a five-digit ZIP code in quotes' };
const day = {
  is: (value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
  },
  say: 'must be a date like 2026-03-09',
};

export const FORMAT = {
  project: { name: wording, address: text, city: text, state: text, zip: zipCode },
  client: { name: text, address: text, phone: text, email: text },
  company: { name: text, license: text, address: text, phone: text, email: text, website: text, logo: text, style: oneOf('construction', 'simple'), color },
  pricing: { markupPct: amount, finalPrice: dollars, materials: oneOf(...Object.keys(GRADES)), adjustPct: adjustment, taxPct: amount },
  area: { name: wording, items: list },
  item: {
    id: text, text: wording, qty: quantity, unit: oneOf(...Object.keys(UNITS)), basis: text, assumed: flag, batch: text, wastePct: amount,
    unitCost: amount, unitMaterial: amount, unitLabor: amount, unitPrice: amount, access: oneOf('easy', 'difficult'), complexity: oneOf('simple', 'complex'), credit: flag,
  },
  proposal: {
    number: text, date: day, validDays: positive, summary: wording, detail: oneOf('area', 'item', 'total'),
    exclusions: wordings, assumptions: wordings, payments: list, start: wording, duration: wording, terms: wordings, warranty: wording,
  },
  payment: { text: wording, pct: positive, amount: toTheCent(positive), rest: yes, deposit: flag },
  changeOrder: {
    number: text, date: day, contractDate: day, reason: wording, originalPrice: toTheCent(positive), previousChanges: changes, addedDays: signed, payment: wording,
  },
};

function checkFields(value, format, at, problems, required = []) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    problems.push(`${at} must be an object`);
    return false;
  }
  for (const [key, field] of Object.entries(value)) {
    if (!Object.hasOwn(format, key)) problems.push(`${at}.${key} is not a field here; use ${Object.keys(format).join(', ')}`);
    else if (!format[key].is(field)) problems.push(`${at}.${key} ${format[key].say}`);
  }
  for (const key of required) if (value[key] === undefined) problems.push(`${at}.${key} is missing`);
  return true;
}

function checkItem(item, at, problems) {
  if (!checkFields(item, FORMAT.item, at, problems, ['qty', 'unit', 'basis'])) return;
  if (item.unitCost !== undefined && item.unitPrice !== undefined) problems.push(`${at} has both unitCost and unitPrice; keep one`);
  if (item.credit && item.unitPrice === undefined) problems.push(`${at} is a credit, so it needs unitPrice: what the signed contract charged for it`);
  const own = item.unitCost !== undefined || item.unitPrice !== undefined;
  if (item.id === undefined) {
    if (item.text === undefined) problems.push(`${at} needs an id from the catalog, or its own text`);
    if (!own) problems.push(`${at} has no id, so it needs unitCost (before markup) or unitPrice (what the client pays)`);
  } else if (isText(item.id)) {
    const entry = byId.get(item.id);
    if (!entry) {
      const [trade, name = trade] = item.id.split('.');
      const near = findItems(name).map((i) => i.id).sort((a, b) => b.startsWith(`${trade}.`) - a.startsWith(`${trade}.`)).slice(0, 4);
      problems.push(`${at}.id "${item.id}" is not in the catalog${near.length ? `; close: ${near.join(', ')}` : ''}`);
    } else if (item.unit !== undefined && item.unit !== entry.unit) {
      problems.push(`${at}: ${item.id} is priced per "${entry.unit}", not "${item.unit}"; convert the quantity`);
    } else if (WHOLE.has(entry.unit) && quantity.is(item.qty) && !Number.isInteger(quantityOf(item.qty))) {
      problems.push(`${at}.qty comes to ${quantityOf(item.qty)}, but ${item.id} is sold whole. Check the count and round up with ceil: posts for 100 ft at 8 ft apart are "ceil(100 / 8) + 1". For part of a job, use an item without an id, with its own unitCost or unitPrice`);
    }
  }
  for (const [key, kind] of Object.entries(OWN_PART)) {
    if (item[key] !== undefined && (own || !byId.get(item.id)?.cost[kind])) problems.push(`${at}.${key} replaces the book's ${kind} cost, which this item does not use; set unitCost for the whole line`);
  }
  if (item.wastePct !== undefined && (own || !byId.get(item.id)?.cost.material)) problems.push(`${at}.wastePct adds to the material cost, which this item does not use; put the waste in its own price`);
  if (item.batch !== undefined && (own || !byId.get(item.id)?.pack)) problems.push(`${at}.batch is only for items the book bills in whole squares; leave it out`);
  for (const key of ['access', 'complexity']) {
    if (item[key] !== undefined && (own || !ADJUSTABLE.has(String(item.id).split('.')[0]))) {
      problems.push(`${at}.${key} does not apply to this item; put the difference in its unitCost`);
    }
  }
}

function checkRegion({ city, state, zip } = {}, problems) {
  if (city !== undefined && state === undefined && zip === undefined) problems.push('project.city needs project.state next to it');
  if (state !== undefined && !Object.hasOwn(book.regions.states, String(state).toUpperCase())) {
    problems.push(`project.state "${state}" must be a two-letter US state code`);
  }
  const [, metro] = metroByZip(String(zip)) ?? [];
  if (metro && state !== undefined && metro.state !== String(state).toUpperCase()) {
    problems.push(`project.zip ${zip} is in ${metro.state}, but project.state is ${state}`);
  }
}

/** Throws an EstimateError that lists everything wrong with the file at once. */
export function checkEstimate(estimate) {
  const problems = [];
  const sections = ['project', 'client', 'company', 'pricing', 'areas', 'proposal', 'changeOrder'];
  if (estimate === null || typeof estimate !== 'object' || Array.isArray(estimate)) throw new EstimateError(['The file must hold one JSON object']);
  for (const key of Object.keys(estimate)) if (!sections.includes(key)) problems.push(`"${key}" is not a section; use ${sections.join(', ')}`);
  for (const key of sections) if (key !== 'areas' && estimate[key] !== undefined) checkFields(estimate[key], FORMAT[key], key, problems);
  if (!list.is(estimate.areas)) problems.push(`areas ${list.say}`);
  else {
    estimate.areas.forEach((area, a) => {
      if (!checkFields(area, FORMAT.area, `areas[${a}]`, problems, ['name', 'items']) || !Array.isArray(area.items)) return;
      area.items.forEach((item, i) => checkItem(item, `areas[${a}].items[${i}]`, problems));
      if (!estimate.changeOrder && area.items.some((item) => item?.credit)) problems.push(`areas[${a}] has a credit, which only a change order can have`);
    });
    if (estimate.pricing?.finalPrice !== undefined && estimate.pricing.markupPct !== undefined) problems.push('pricing has both markupPct and finalPrice; keep the one the contractor asked for last');
    if (estimate.pricing?.finalPrice !== undefined && estimate.changeOrder) problems.push('pricing.finalPrice does not work on a change order; set unitPrice on its items');
  }
  if (Array.isArray(estimate.proposal?.payments)) {
    estimate.proposal.payments.forEach((payment, i) => {
      const at = `proposal.payments[${i}]`;
      if (!checkFields(payment, FORMAT.payment, at, problems, ['text'])) return;
      if (['pct', 'amount', 'rest'].filter((key) => payment[key] !== undefined).length !== 1) problems.push(`${at} needs exactly one of pct, amount or rest`);
    });
  }
  checkRegion(estimate.project, problems);
  if (problems.length) throw new EstimateError(problems);
}

// ------------------------------------------------------------------- the price

/** What is bought together: one catalog item, unless the job has two products under its name. */
const purchase = ({ id, batch, unitMaterial }) => JSON.stringify([id, batch, unitMaterial]);
/** Material is bought with waste; labor is paid for the finished work. */
const withWaste = (n, { wastePct = 0 }) => n * (1 + wastePct / 100);
/** So little over a full pack comes from rounded measurements. Nobody buys one more for it. */
const MEASURING_ERROR = 0.05;
const packs = (all, pack) => Math.max(1, Math.ceil((all - MEASURING_ERROR) / pack));
/** Sales tax to the cent, half a cent up, the same for a credit as for a sale. Counted in whole numbers, which have no error. */
const taxOn = (price, pct) => cents((Math.sign(price) * Math.round((Math.round(Math.abs(price) * 100) * Math.round(pct * 1e5)) / 1e7)) / 100);
/**
 * Tax on a change: what the change does to the tax of the whole contract. Were every
 * change taxed by itself, two credits could give back a cent more than was charged.
 * An agreed total may not split into a price and its tax to the cent. What is left over
 * stays in the contract, and goes with it when the last of the work is taken out. That
 * is followed from one document to the next, so a change that is undone leaves no trace.
 */
function taxOnChange(price, pct, { originalPrice, previousChanges = 0 }) {
  if (originalPrice === undefined) return taxOn(price, pct);
  let [before, base, leftOver] = [0, 0, 0];
  for (const amount of [originalPrice, previousChanges].flat()) {
    before = cents(before + amount);
    base = cents((before - leftOver) / (1 + pct / 100));
    leftOver = cents(before - base - taxOn(base, pct));
  }
  const after = cents(base + price);
  if (pct && price < 0 && Math.abs(after) <= 0.02) return cents(-before - price);
  return cents(taxOn(after, pct) - taxOn(base, pct));
}

/**
 * Cost of one catalog item, by kind of cost, at the middle of the book's range.
 * `ordered` is how much of this product the whole estimate finishes and buys:
 * what is sold in packs is rounded up once for the job, not for every slope.
 */
function bookCost(item, ordered, { region, grade, adjust }) {
  const entry = byId.get(item.id);
  const trade = item.id.split('.')[0];
  const site = (book.adjust.access[item.access]?.[trade] ?? 1) * (book.adjust.complexity[item.complexity]?.[trade] ?? 1);
  const share = (all, part) => packs(all, entry.pack) * entry.pack * (part / all);
  const finished = entry.pack ? share(ordered.finished, item.qty) : item.qty;
  const bought = entry.pack ? share(ordered.bought, withWaste(item.qty, item)) : withWaste(item.qty, item);
  const cost = { low: 0, high: 0, kinds: {} };
  const own = Object.fromEntries(Object.entries(OWN_PART).map(([key, kind]) => [kind, item[key]]));
  for (const [kind, range] of Object.entries(entry.cost)) {
    const billed = kind === 'material' ? bought : finished;
    if (own[kind] !== undefined) {
      cost.kinds[kind] = cents(billed * own[kind]);
      cost.low += cost.kinds[kind];
      cost.high += cost.kinds[kind];
      continue;
    }
    const [low, high] = range.map((unit) => +(unit * site).toFixed(4));
    const factors = [
      kind === 'material' ? grade : 1,
      kind === 'labor' ? region.factor : 1 + (region.factor - 1) * NON_LABOR_REGION_SHARE,
      adjust,
    ];
    // Rounded to cents at each step, as the ConstruMate app does it.
    const scale = (unit) => factors.reduce((n, factor) => cents(n * factor), cents(billed * unit));
    cost.kinds[kind] = scale((low + high) / 2);
    cost.low += scale(low);
    cost.high += scale(high);
  }
  return cost;
}

/** The contractor's own cost for an item: one number, no range. */
function ownCost(item) {
  const cost = cents(item.qty * item.unitCost);
  return { low: cost, high: cost, kinds: { own: cost } };
}

/** Splits a total over the weights in whole dollars, so that the parts add up to it. */
function allocate(total, weights) {
  const whole = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((weight) => (total * weight) / whole);
  const parts = exact.map(Math.floor);
  const byRemainder = exact.map((n, i) => i).sort((a, b) => (exact[b] - parts[b]) - (exact[a] - parts[a]));
  let missing = cents(total - sum(parts));
  for (const i of byRemainder) {
    const step = Math.min(1, missing);
    parts[i] = cents(parts[i] + step);
    missing = cents(missing - step);
  }
  return parts;
}

/** Gives the lines with a cost the prices that make the job come to finalPrice. */
function meetFinalPrice(finalPrice, lines) {
  const open = lines.filter((line) => line.cost !== null);
  const fixed = sum(lines.filter((line) => line.cost === null).map((line) => line.price));
  const left = cents(finalPrice - fixed);
  if (!open.length && !left) return;
  if (left <= 0) throw new EstimateError([`pricing.finalPrice is ${money(finalPrice)}, but the lines with a unitPrice already come to ${money(fixed)}`]);
  if (sum(open.map((line) => line.cost)) <= 0) throw new EstimateError([`pricing.finalPrice leaves ${money(left)} to spread over the lines, but none of them has a cost`]);
  const parts = allocate(left, open.map((line) => line.cost));
  open.forEach((line, i) => { line.price = parts[i]; });
}

/**
 * Prices a checked estimate. Costs are the contractor's; prices are what the
 * client pays. `price` stays null while the markup is unknown.
 */
export function priceEstimate(estimate) {
  checkEstimate(estimate);
  const { markupPct, finalPrice, materials = 'standard', adjustPct = 0, taxPct = 0 } = estimate.pricing ?? {};
  const region = regionFor(estimate.project);
  const settings = { region, grade: GRADES[materials], adjust: 1 + adjustPct / 100 };
  const flags = [];
  // Credits and lines with the contractor's own total buy nothing at the book's price.
  const measured = estimate.areas.map((area) => ({
    ...area,
    items: area.items.map((item) => ({ ...item, qty: quantityOf(item.qty), ...(typeof item.qty === 'string' && { calculation: item.qty }) })),
  }));
  const bought = measured.flatMap((area) => area.items).filter((item) => item.unitPrice === undefined && item.unitCost === undefined);
  const ordered = {};
  for (const item of bought) {
    const all = ordered[purchase(item)] ??= { finished: 0, bought: 0 };
    all.finished += item.qty;
    all.bought += withWaste(item.qty, item);
  }

  const areas = measured.map((area) => ({
    name: area.name,
    items: area.items.map((item) => {
      const line = { ...item, name: item.text ?? { en: byId.get(item.id).en, es: byId.get(item.id).es }, cost: null, low: 0, high: 0, kinds: {}, price: null };
      if (item.unitPrice !== undefined) {
        line.price = cents((item.credit ? -1 : 1) * item.qty * item.unitPrice);
        return line;
      }
      Object.assign(line, item.unitCost === undefined ? bookCost(item, ordered[purchase(item)], settings) : ownCost(item));
      line.cost = sum(Object.values(line.kinds));
      if (markupPct !== undefined) line.price = Math.round(line.cost * (1 + markupPct / 100));
      return line;
    }),
  }));

  const lines = areas.flatMap((area) => area.items);
  if (finalPrice !== undefined) meetFinalPrice(finalPrice, lines);

  const costed = lines.filter((line) => line.cost !== null);
  const cost = sum(costed.map((line) => line.cost));
  const kinds = {};
  for (const line of costed) for (const [kind, n] of Object.entries(line.kinds)) kinds[kind] = cents((kinds[kind] ?? 0) + n);
  const priced = lines.every((line) => line.price !== null);
  for (const area of areas) {
    area.cost = sum(area.items.map((line) => line.cost ?? 0));
    area.price = priced ? sum(area.items.map((line) => line.price)) : null;
  }
  const price = priced ? sum(areas.map((area) => area.price)) : null;
  const tax = priced ? taxOnChange(price, taxPct, estimate.changeOrder ?? {}) : null;
  const markup = priced ? cents(sum(costed.map((line) => line.price)) - cost) : null;

  if (!region.state) flags.push('No state given, so these are national average prices. Add project.state.');
  else if (!region.metro && !estimate.project.zip && metros.some(([, metro]) => metro.state === region.state)) {
    flags.push(`Priced for ${region.label} outside its large metro areas. If the job is in one of them, add project.zip: they have their own prices.`);
  }
  if (!priced) flags.push('No markup set, so there is no client price yet. Ask the contractor for their markup.');
  if (markup !== null && markup < 0 && !estimate.changeOrder) flags.push(`The final price is below the estimated cost by ${money(-markup)}.`);
  const assumed = lines.filter((line) => line.assumed);
  for (const { name, qty, unit, basis, calculation } of areas.flatMap((area) => area.items)) {
    const [size, width, length] = /(\d+(?:\.\d+)?)\s*(?:ft|feet|')?\s*[x×]\s*(\d+(?:\.\d+)?)/i.exec(basis) ?? [];
    if (size && unit === 'sq ft' && !calculation && Math.abs(width * length - qty) > qty / 100) {
      flags.push(`${say(name)}: ${qty.toLocaleString('en-US')} sq ft does not follow from "${basis}". Write the calculation in qty, and the script will do it.`);
    }
  }
  if (assumed.length) flags.push(`Assumed quantities to confirm: ${assumed.map((line) => `${say(line.name)} (${line.basis})`).join('; ')}.`);
  // A supplier quotes the tile or the shingles, not what sets or fastens them.
  const supplied = new Set(costed.filter((line) => line.unitMaterial > 0).map((line) => say(line.name)));
  if (supplied.size) flags.push(`Your material price replaces all the material the book has for: ${[...supplied].join('; ')}. If it pays for the product alone, add what goes with it, such as thinset and grout, nails or adhesive, as an item with unitCost.`);
  if (!estimate.changeOrder && costed.some((line) => line.unitCost === undefined) && cost < SMALL_JOB) {
    flags.push('Small job: the book adds no trip charge or minimum. If no line here pays for coming out, ask what the contractor charges to show up and add it as an item.');
  }

  return {
    region, materials, markupPct, adjustPct, taxPct, areas, flags,
    totals: {
      cost, kinds, price, tax, markup,
      low: sum(costed.map((line) => line.low)),
      high: sum(costed.map((line) => line.high)),
      ownPrices: sum(lines.filter((line) => line.cost === null).map((line) => line.price ?? 0)),
      total: priced ? cents(price + tax) : null,
    },
  };
}

/**
 * Turns the payment plan into amounts that add up to the total to the cent. A
 * percentage is never rounded up, because a deposit may have a legal limit; the
 * last one that is not a deposit takes what is left. An amount the contractor
 * gave never moves, and next to one the percentages have to fit to the cent.
 */
export function paymentPlan(payments, total) {
  const given = sum(payments.map((payment) => payment.amount ?? 0));
  const pct = payments.reduce((all, payment) => all + (payment.pct ?? 0), 0);
  const plan = payments.map((payment) => ({ ...payment, due: payment.amount ?? Math.floor(total * (payment.pct ?? 0) + 1e-6) / 100 }));
  const open = plan.filter((payment) => payment.rest);
  const shares = plan.filter((payment) => payment.pct);
  const last = shares.filter((payment) => !payment.deposit).at(-1) ?? (given ? undefined : shares.at(-1));
  if (open.length > 1) throw new EstimateError(['proposal.payments can have only one "rest"']);
  const left = cents(total - sum(plan.map((payment) => payment.due)));
  if (open.length) {
    if (left <= 0) throw new EstimateError([`proposal.payments already add up to ${money(cents(total - left))}, so nothing is left for "rest"`]);
    open[0].due = left;
  } else {
    // Before rounding: thirds written with two decimals come to 99.99%.
    const missing = cents(total - given - (total * pct) / 100);
    const allowed = given ? 0.01 : Math.max(0.01, total / 10_000);
    if (left && (!last || Math.abs(missing) > allowed)) {
      throw new EstimateError([`proposal.payments add up to ${money(cents(total - missing))}, but the price is ${money(total)}. Give the last one "rest": true`]);
    }
    if (last) last.due = cents(last.due + left);
  }
  const empty = plan.find((payment) => payment.due <= 0);
  if (empty) throw new EstimateError([`proposal.payments: "${say(empty.text ?? 'a payment')}" comes to ${money(empty.due)}. Every payment must be above zero`]);
  return plan;
}

/** "$1,250", or "$1,250.50" when there are cents to show. */
export function money(n) {
  const digits = Number.isInteger(n) ? 0 : 2;
  const value = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${n < 0 ? '−' : ''}$${value}`;
}

/** The wording of a name for the contractor, who reads whichever language exists. */
export const say = (value) => (typeof value === 'string' ? value : value.en ?? value.es);
