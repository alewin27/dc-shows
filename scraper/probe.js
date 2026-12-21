// Diagnostic run: saves each venue page and a summary of what it holds
// (event data, ticketing links), so custom parsers can be written for
// venues whose pages lack schema.org event data.
//
//   node scraper/probe.js    → writes probe/*.html and probe/summary.md

import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { VENUES } from './venues.js';
import { eventsFromHtml } from './sources/jsonld.js';

const OUT = new URL('../probe/', import.meta.url);
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const TICKETING = ['ticketmaster', 'livenation', 'etix', 'dice.fm', 'seetickets', 'eventbrite', 'axs.com', 'tixr', 'ticketweb', 'showclix', 'prekindle', 'ra.co', 'venuepilot', 'rockhouse', 'audienceview', 'tessitura', 'ticketfly', 'opendate'];

await mkdir(OUT, { recursive: true });
const lines = ['# Venue probe', '', `Run ${new Date().toISOString()}`, '', '| Venue | Page | HTTP | KB | JSON-LD events | Ticketing links | Feeds/APIs |', '|---|---|---|---|---|---|---|'];

// With scraper/probe-urls.txt present, probe those pages instead of each
// venue's configured pages.
let targets = VENUES.map(v => ({ v, pages: v.pages }));
try {
  const extra = (await readFile(new URL('./probe-urls.txt', import.meta.url), 'utf8'))
    .split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/));
  if (extra.length) {
    const byId = Object.fromEntries(VENUES.map(v => [v.id, v]));
    const groups = new Map();
    for (const [id, url] of extra) groups.set(id, [...(groups.get(id) ?? []), url]);
    targets = [...targets, ...[...groups].map(([id, pages]) => ({ v: { ...byId[id], id: `x-${id}` }, pages }))];
  }
} catch { /* no extra list */ }

for (const { v, pages } of targets) {
  for (const [i, page] of pages.entries()) {
    let status = 'error', html = '';
    try {
      const res = await fetch(page, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(30000) });
      status = res.status;
      html = await res.text();
    } catch (e) { status = `${e.message} ${e.cause?.code ?? e.cause?.message ?? ''}`.slice(0, 80); }
    await writeFile(new URL(`${v.id}-${i}.html`, OUT), html);
    // Also save a couple of linked event/calendar pages from the first page.
    if (i === 0 && html) {
      const host = new URL(page).host;
      const links = [...new Set([...html.matchAll(/href=["']([^"'#]+)["']/gi)].map(m => { try { return new URL(m[1], page).href; } catch { return null; } })
        .filter(u => u && new URL(u).host === host && /event|show|calendar|concert|tickets|performance/i.test(new URL(u).pathname) && u !== page))].slice(0, 40);
      await writeFile(new URL(`${v.id}-links.txt`, OUT), links.join('\n'));
      for (const [j, link] of links.filter(u => /\/(event|show|e)s?\/[^/]+/i.test(new URL(u).pathname)).slice(0, 1).entries()) {
        try {
          const r = await fetch(link, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(30000) });
          await writeFile(new URL(`${v.id}-detail${j}.html`, OUT), `<!-- ${link} ${r.status} -->\n` + await r.text());
        } catch { /* ignore */ }
      }
    }
    const events = html ? eventsFromHtml(html, v).length : 0;
    const tix = TICKETING.filter(t => html.includes(t)).join(', ');
    const feeds = [...new Set((html.match(/https?:[^"'\s<>]*(?:\.ics|\/feed\/?|\/wp-json\/[^"'\s<>]*|\/api\/[^"'\s<>]*|\.json)(?=["'\s<>])/gi) ?? []))].slice(0, 4).join('<br>');
    lines.push(`| ${v.name} | ${page} | ${status} | ${Math.round(html.length / 1024)} | ${events} | ${tix} | ${feeds} |`);
  }
}
await writeFile(new URL('summary.md', OUT), lines.join('\n') + '\n');
console.log(lines.join('\n'));
