// Reads schema.org Event data that many venue websites embed in
// <script type="application/ld+json"> blocks for search engines.

import { makeShow, cleanText } from '../normalize.js';

const EVENT_TYPES = /(^|:)(Event|MusicEvent|Festival|ComedyEvent|TheaterEvent|DanceEvent|SportsEvent|SocialEvent)$/;
const NON_MUSIC = /(^|:)(ComedyEvent|TheaterEvent|DanceEvent|SportsEvent|ChildrensEvent|EducationEvent|ScreeningEvent)$/;

export function extractJsonLd(html) {
  const blocks = [];
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const raw = m[1].trim().replace(/^<!--|-->$/g, '');
    try { blocks.push(JSON.parse(raw)); } catch {
      // Some sites leave raw control characters inside strings.
      try { blocks.push(JSON.parse(raw.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* skip */ }
    }
  }
  return blocks;
}

function* walk(node) {
  if (Array.isArray(node)) { for (const n of node) yield* walk(n); return; }
  if (!node || typeof node !== 'object') return;
  yield node;
  for (const key of ['@graph', 'itemListElement', 'item', 'subEvent', 'event', 'events']) {
    if (node[key]) yield* walk(node[key]);
  }
}

const types = n => [].concat(n['@type'] ?? []).map(String);
const first = v => (Array.isArray(v) ? v[0] : v);
const asText = v => (v && typeof v === 'object' ? v.name ?? v['@id'] ?? v.url : v);

export function eventsFromHtml(html, venue) {
  const shows = [];
  for (const block of extractJsonLd(html)) {
    for (const n of walk(block)) {
      const t = types(n);
      if (!t.some(x => EVENT_TYPES.test(x)) || !n.startDate) continue;
      if (venue.musicOnly && t.some(x => NON_MUSIC.test(x))) continue;
      const performers = [].concat(n.performer ?? []).map(asText).filter(Boolean).map(cleanText);
      const offer = first(n.offers);
      const show = makeShow(venue, {
        title: n.name,
        start: n.startDate,
        url: asText(first(n.url)) || offer?.url,
        image: asText(first(n.image)),
        status: n.eventStatus || offer?.availability,
        support: performers.length > 1 ? performers.slice(1).join(', ') : null,
        price: offer?.price ? `$${offer.price}` : (offer?.lowPrice ? `$${offer.lowPrice}+` : null),
      });
      if (show) shows.push(show);
    }
  }
  return shows;
}

export async function fetchJsonLd(venue, fetchText) {
  const shows = [];
  const tried = [];
  for (const page of venue.pages ?? []) {
    try {
      const html = await fetchText(page);
      const found = eventsFromHtml(html, venue);
      tried.push(`${page}: ${found.length} events`);
      shows.push(...found);
      if (found.length >= 5) break;
    } catch (e) {
      tried.push(`${page}: ${e.message}`);
    }
  }
  return { shows, notes: tried };
}
