/**
 * The two client documents, as self-contained HTML that prints on Letter paper
 * and reads on a phone. Clients see prices only: costs, markup, quantity notes
 * and flags never reach this file's output.
 */
import fs from 'node:fs';
import path from 'node:path';
import { EstimateError, money, paymentPlan, sum } from './estimate.mjs';
import { UNITS, WORDS } from './wording.mjs';

const LOGO_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const LOGO_LIMIT = 1024 * 1024;

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

const CSS = `
:root { --ink: #020817; --muted: #475569; --line: #e2e8f0; --tint: #f1f5f9; --accent: #3762ff; }
* { box-sizing: border-box; }
body { margin: 0; color: var(--ink); background: #fff; font: 400 1rem/1.5 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 50rem; margin: 0 auto; padding: 2.5rem 1.5rem 4rem; }
h1, h2, h3, p, ul, dl, dd, table { margin: 0; }
h1 { font-size: 1.875rem; line-height: 1.2; font-weight: 700; letter-spacing: -0.015em; text-wrap: balance; }
h2 { font-size: 1.25rem; line-height: 1.3; font-weight: 650; }
h3 { font-size: 1rem; font-weight: 650; }
section { margin-top: 2.25rem; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem 2rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); }
header img { display: block; max-width: 14rem; max-height: 4.5rem; margin-bottom: 0.5rem; }
.company { font-size: 1.125rem; font-weight: 650; }
.contact { color: var(--muted); overflow-wrap: anywhere; }
.title { margin-top: 2rem; }
.kind { color: var(--accent); font-weight: 600; margin-bottom: 0.25rem; }
.facts { display: grid; grid-template-columns: 1fr; gap: 1rem 1.5rem; margin-top: 1.5rem; }
.facts dd { overflow-wrap: anywhere; }
.date { white-space: nowrap; }
dt { color: var(--muted); }
.lead { margin-top: 1.5rem; max-width: 42rem; }
.panel { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 1rem 2.5rem; margin-top: 1.75rem; padding: 1.25rem 1.5rem; background: var(--tint); border-radius: 0.75rem; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.panel .total dd { font-size: 2rem; line-height: 1.15; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.panel dd { font-weight: 600; }
table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
caption { padding-bottom: 0.5rem; text-align: left; font-weight: 650; }
th, td { padding: 0.5rem 0; border-top: 1px solid var(--line); text-align: left; vertical-align: top; font-weight: 400; }
thead th { color: var(--muted); }
th + th, td { padding-left: 1rem; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
tfoot th, tfoot td { font-weight: 650; }
tfoot .part th, tfoot .part td { font-weight: 400; }
tfoot .due th, tfoot .due td { font-size: 1.125rem; border-top-color: var(--ink); }
.area { margin-top: 1rem; padding-top: 0.75rem; border-top: 1px solid var(--line); }
.head { display: flex; justify-content: space-between; gap: 1rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.area ul { margin-top: 0.375rem; columns: 2 18rem; column-gap: 2.5rem; }
.area li { break-inside: avoid; }
.area table { margin-top: 0.5rem; }
.long { white-space: normal; }
.count { color: var(--muted); white-space: nowrap; margin-left: 0.375rem; }
.quiet { color: var(--muted); }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: 0 2.5rem; }
ul { margin-top: 0.75rem; padding-left: 1.125rem; }
li + li { margin-top: 0.375rem; }
h2 + p { margin-top: 0.75rem; }
.sign { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 1.5rem 2.5rem; margin-top: 1rem; }
.sign > div { display: grid; grid-template-columns: 1.7fr 1fr; gap: 0 1rem; }
.sign h3, .sign p:first-of-type { grid-column: 1 / -1; }
.sign p { padding-top: 0.375rem; margin-top: 2.5rem; border-top: 1px solid var(--ink); color: var(--muted); }
@media (min-width: 40rem), print { .facts { grid-template-columns: repeat(2, minmax(min-content, 1.5fr)) repeat(2, minmax(min-content, 1fr)); } }
@page { size: Letter; margin: 0.65in; @bottom-right { content: counter(page) " / " counter(pages); font: 9pt system-ui, sans-serif; color: #475569; } }
@media print {
  html { font-size: 10.5pt; }
  main { max-width: none; padding: 0; }
  section { margin-top: 1.5rem; }
  header { padding-bottom: 0.75rem; }
  .title { margin-top: 1.25rem; }
  .facts { margin-top: 1rem; }
  tr, li, .panel, .keep { break-inside: avoid; }
  h2, h3, .head { break-after: avoid; }
}
`;

/** The look of the web app's standard proposal: a colored letterhead, ruled headings, dark table heads. */
const CONSTRUCTION = `
header { align-items: center; padding: 2rem 1.5rem; margin: -2.5rem -1.5rem 0; border: 0; background: var(--brand); color: var(--on-brand); print-color-adjust: exact; -webkit-print-color-adjust: exact; }
header img { background: #fff; padding: 0.375rem 0.5rem; border-radius: 0.375rem; }
header .company { font-size: 1.5rem; line-height: 1.2; font-weight: 800; letter-spacing: -0.015em; }
header .contact { color: inherit; }
section > h2 { padding-bottom: 0.375rem; border-bottom: 2px solid var(--accent); font-size: 1rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--brand-text); }
section > h2 + .area { border-top: 0; margin-top: 0.25rem; }
.panel { border-radius: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.panel .total dd { font-weight: 800; color: var(--brand-text); }
thead th { padding: 0.375rem 0.75rem; border: 0; font-weight: 600; background: var(--brand); color: var(--on-brand); print-color-adjust: exact; -webkit-print-color-adjust: exact; }
thead ~ tbody th { padding-left: 0.75rem; }
thead ~ tbody td:last-child { padding-right: 0.75rem; }
@media print {
  header { margin: 0; padding: 0.75rem 1.25rem; }
  th, td { padding-top: 0.3125rem; padding-bottom: 0.3125rem; }
  .panel { margin-top: 1.25rem; padding: 0.875rem 1.25rem; }
}
`;

/** How bright a color is to the eye, from 0 to 1, as WCAG defines it. */
function luminance(color) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Styles for this company. A brand color too pale to read on white is used for areas only, with dark text on it. */
function look({ style = 'construction', color }) {
  const brand = color ?? '#1e293b';
  const readable = 1.05 / (luminance(brand) + 0.05) >= 4.5;
  const vars = [`--brand: ${brand}`, `--on-brand: ${readable ? '#fff' : '#020817'}`, `--brand-text: ${readable ? brand : '#020817'}`, ...(color ? [`--accent: ${color}`] : [])];
  return `:root { ${vars.join('; ')}; }\n${color ? '.kind { color: var(--brand-text); }\n' : ''}${style === 'simple' ? '' : CONSTRUCTION}`;
}

/** Turns wording into text in one language and remembers what is missing. */
function translator(lang) {
  const missing = new Set();
  const pick = (value, at) => {
    const text = typeof value === 'string' ? { en: value } : value;
    if (text[lang]) return esc(text[lang]);
    missing.add(`${at} has no ${lang === 'es' ? 'Spanish' : 'English'} text: write it as {"en": "...", "es": "..."}`);
    return '';
  };
  return { missing, pick };
}

/** The logo as a data URL, so that the document stays a single file. */
function logoTag(company, baseDir) {
  if (!company.logo) return '';
  const file = path.resolve(baseDir, company.logo);
  const type = LOGO_TYPES[path.extname(file).toLowerCase()];
  if (!type) throw new EstimateError([`company.logo must be one of ${Object.keys(LOGO_TYPES).join(', ')}`]);
  if (!fs.existsSync(file)) throw new EstimateError([`company.logo: no file at ${file}`]);
  if (fs.statSync(file).size > LOGO_LIMIT) throw new EstimateError(['company.logo is over 1 MB; use a smaller image']);
  return `<img src="data:${type};base64,${fs.readFileSync(file).toString('base64')}" alt="">`;
}

function requireFields(estimate, required) {
  const problems = required.filter((at) => at.split('.').reduce((value, key) => value?.[key], estimate) === undefined)
    .map((at) => `${at} is missing: ask the contractor`);
  if (problems.length) throw new EstimateError(problems);
}

const facts = (pairs) => pairs.filter(([, value]) => value).map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
const bullets = (title, items) => (items.length ? `<section><h2>${title}</h2><ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul></section>` : '');

function quantity({ qty, unit }, lang) {
  // 3.125 cu yd has to show its third decimal, or the client cannot check the price against it.
  const number = qty.toLocaleString('en-US', { maximumFractionDigits: qty < 100 ? 3 : 2 });
  const shown = `${number} ${UNITS[unit][lang][qty === 1 ? 0 : 1]}`.trim();
  // "10 tons (2,000 lb each)" does not fit in one line on a phone.
  return shown.endsWith(')') ? `<span class="long">${shown}</span>` : shown;
}

const sumRow = (name, value, kind = '') => `<tr class="${kind}"><th scope="row">${name}</th><td>${money(value)}</td></tr>`;
/** The totals. A table of their own: a browser repeats the foot of a long table on every page it prints. */
const sumTable = (words, { taxPct, totals }, ...rows) => `<table class="keep"><tfoot>${
  totals.tax ? sumRow(words.subtotal, totals.price, 'part') + sumRow(words.tax(taxPct), totals.tax, 'part') : ''}${rows.join('')}</tfoot></table>`;

/** One area of the scope: a compact list, or a table when each line has a price. */
function areaBlock({ name, price, items, lang, words, detail }) {
  const head = `<div class="head"><h3>${name}</h3>${detail === 'total' ? '' : `<span>${money(price)}</span>`}</div>`;
  if (detail === 'item') {
    const rows = items.map((item) => `<tr><th scope="row">${item.label}</th><td>${quantity(item, lang)}</td><td>${money(item.price)}</td></tr>`);
    return `<div class="area${items.length < 6 ? ' keep' : ''}">${head}<table>
<thead><tr><th scope="col">${words.work}</th><th scope="col">${words.quantity}</th><th scope="col">${words.price}</th></tr></thead>
<tbody>${rows.join('')}</tbody></table></div>`;
  }
  const count = (item) => {
    if (item.unit !== 'each') return ` <span class="count">${quantity(item, lang)}</span>`;
    return item.qty === 1 ? '' : ` <span class="count">× ${quantity(item, lang)}</span>`;
  };
  return `<div class="area keep">${head}<ul>${items.map((item) => `<li>${item.label}${count(item)}</li>`).join('')}</ul></div>`;
}

/** Letterhead, title and the facts both documents open with. */
function opening({ estimate, words, lang, pick, kind, number, dates, baseDir }) {
  const { company, client, project } = estimate;
  const contact = [company.license && `${words.license} ${esc(company.license)}`, ...['phone', 'email', 'website', 'address'].map((key) => company[key] && esc(company[key]))];
  return `<header>
<div>${logoTag(company, baseDir)}<p class="company">${esc(company.name)}</p></div>
<div class="contact">${contact.filter(Boolean).map((line) => `<div>${line}</div>`).join('')}</div>
</header>
<div class="title"><p class="kind">${kind}${number ? ` ${words.number} ${esc(number)}` : ''}</p><h1>${pick(project.name, 'project.name')}</h1></div>
<dl class="facts">${facts([
    [words.preparedFor, [client.name, client.address !== project.address && client.address, client.phone, client.email].filter(Boolean).map(esc).join('<br>').replace('@', '@<wbr>')],
    [words.project, project.address && esc(project.address)],
    ...dates.map(([name, day]) => [name, day && `<span class="date">${new Date(`${day}T00:00:00Z`).toLocaleDateString(words.locale, { dateStyle: 'long', timeZone: 'UTC' })}</span>`]),
  ])}</dl>`;
}

function signatures(words, text, company) {
  const block = (who) => `<div><h3>${who}</h3>${[words.signature, words.printedName, words.date].map((name) => `<p>${name}</p>`).join('')}</div>`;
  return `<section class="keep"><h2>${words.acceptance}</h2><p>${text}</p><div class="sign">${block(words.clientSignature)}${block(esc(company))}</div></section>`;
}

const page = (lang, title, company, body) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${CSS}${look(company)}</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;

function finish(missing, html) {
  if (missing.size) throw new EstimateError([...missing]);
  return html;
}

export function proposalHtml(estimate, priced, { lang, today, baseDir }) {
  if (estimate.changeOrder) throw new EstimateError(['This file is a change order. Use the change-order command for it']);
  requireFields(estimate, ['company.name', 'client.name', 'project.name']);
  if (priced.totals.price === null) throw new EstimateError(['pricing.markupPct is missing: ask the contractor for their markup']);
  const words = WORDS[lang];
  const { missing, pick } = translator(lang);
  const { totals } = priced;
  const plan = estimate.proposal ?? {};
  const date = plan.date ?? today;
  const detail = plan.detail ?? 'area';
  const texts = (key) => (plan[key] ?? []).map((value, i) => pick(value, `proposal.${key}[${i}]`));
  const optional = (key) => plan[key] && pick(plan[key], `proposal.${key}`);

  const areas = priced.areas.map((area, a) => areaBlock({
    lang, words, detail,
    name: pick(area.name, `areas[${a}].name`),
    price: area.price,
    items: area.items.map((item, i) => ({ ...item, label: pick(item.name, `areas[${a}].items[${i}].text`) })),
  }));
  const payments = plan.payments && paymentPlan(plan.payments, totals.total).map((payment, i) => {
    const share = payment.pct ? ` <span class="quiet">(${payment.pct}%)</span>` : '';
    return `<tr><th scope="row">${pick(payment.text, `proposal.payments[${i}].text`)}${share}</th><td>${money(payment.due)}</td></tr>`;
  });
  const terms = plan.terms ? texts('terms') : words.defaultTerms.map(esc);
  const summary = optional('summary');
  const warranty = optional('warranty');

  return finish(missing, page(lang, `${words.proposal}: ${pick(estimate.project.name, 'project.name')}`, estimate.company, [
    opening({ estimate, words, lang, pick, baseDir, kind: words.proposal, number: plan.number, dates: [[words.date, date], [words.validUntil, addDays(date, plan.validDays ?? 30)]] }),
    summary ? `<p class="lead">${summary}</p>` : '',
    `<dl class="panel"><div class="total"><dt>${words.totalPrice}</dt><dd>${money(totals.total)}</dd></div>${facts([[words.start, optional('start')], [words.duration, optional('duration')]])}</dl>`,
    `<section><h2>${words.scope}</h2>${areas.join('')}${sumTable(words, priced, sumRow(words.totalPrice, totals.total, 'due'))}</section>`,
    payments ? `<section class="keep"><h2>${words.payments}</h2><table><tbody>${payments.join('')}</tbody></table></section>` : '',
    `<div class="columns">${bullets(words.exclusions, texts('exclusions'))}${bullets(words.assumptions, texts('assumptions'))}</div>`,
    warranty ? `<section><h2>${words.warranty}</h2><p>${warranty}</p></section>` : '',
    bullets(words.terms, terms),
    signatures(words, words.acceptProposal(esc(estimate.company.name), pick(estimate.project.name, 'project.name'), money(totals.total)), estimate.company.name),
  ].filter(Boolean).join('\n')));
}

export function changeOrderHtml(estimate, priced, { lang, today, baseDir }) {
  requireFields(estimate, ['company.name', 'client.name', 'project.name', 'changeOrder.number', 'changeOrder.reason',
    'changeOrder.originalPrice', 'changeOrder.previousChanges', 'changeOrder.addedDays']);
  if (priced.totals.price === null) throw new EstimateError(['pricing.markupPct is missing: ask the contractor for their markup']);
  const words = WORDS[lang];
  const { missing, pick } = translator(lang);
  const change = estimate.changeOrder;
  const { totals } = priced;
  const places = priced.areas.map((area, a) => pick(area.name, `areas[${a}].name`));
  const rows = priced.areas.flatMap((area, a) => {
    const place = priced.areas.length > 1 ? ` <span class="quiet">(${places[a]})</span>` : '';
    return area.items.map((item, i) => `<tr><th scope="row">${pick(item.name, `areas[${a}].items[${i}].text`)}${place}</th><td>${quantity(item, lang)}</td><td>${money(item.price)}</td></tr>`);
  });
  const earlier = sum([change.previousChanges].flat());
  const before = sum([change.originalPrice, earlier]);
  const newTotal = sum([before, totals.total]);
  for (const [when, total] of [['before', before], ['after', newTotal]]) {
    if (total < 0) throw new EstimateError([`The contract would come to ${money(total)} ${when} this change. Check changeOrder.originalPrice, changeOrder.previousChanges and the credits`]);
  }

  return finish(missing, page(lang, `${words.changeOrder} ${esc(change.number)}: ${pick(estimate.project.name, 'project.name')}`, estimate.company, [
    opening({ estimate, words, lang, pick, baseDir, kind: words.changeOrder, number: change.number, dates: [[words.date, change.date ?? today], [words.contractDate, change.contractDate]] }),
    `<section><h2>${words.reason}</h2><p>${pick(change.reason, 'changeOrder.reason')}</p></section>`,
    `<section><h2>${words.changes}</h2><table>${places.length === 1 ? `
<caption>${places[0]}</caption>` : ''}
<thead><tr><th scope="col">${words.work}</th><th scope="col">${words.quantity}</th><th scope="col">${words.price}</th></tr></thead>
<tbody>${rows.join('')}</tbody></table>
${sumTable(words, priced,
    sumRow(words.thisChange, totals.total), sumRow(words.originalPrice, change.originalPrice, 'part'),
    earlier ? sumRow(words.previousChanges, earlier, 'part') : '', sumRow(words.newTotal, newTotal, 'due'))}</section>`,
    `<p class="lead"><strong>${words.schedule}:</strong> ${words.addedDays(change.addedDays)}</p>`,
    change.payment ? `<p><strong>${words.payment}:</strong> ${pick(change.payment, 'changeOrder.payment')}</p>` : '',
    signatures(words, words.acceptChange(money(newTotal)), estimate.company.name),
  ].join('\n')));
}
