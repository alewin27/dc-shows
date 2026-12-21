// Readers for venue websites that list shows in their page markup rather
// than as schema.org data. Each takes the page HTML and returns raw show
// records ({ title, start, url, support, status, image }); makeShow() turns
// them into the app's format. Built against the venues' pages as of
// December 2026: when a venue redesigns its site, its reader needs updating.

import { load } from 'cheerio';
import { todayET } from '../normalize.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = n => String(n).padStart(2, '0');
const text = $el => $el.text().replace(/\s+/g, ' ').trim();

export function monthNum(s) {
  const i = MONTHS.indexOf(String(s).trim().slice(0, 3).toLowerCase());
  return i < 0 ? null : i + 1;
}

// Listings without a year: pick the year that puts the date nearest to
// today, so December pages showing January dates land in the next year.
export function withYear(month, day, today = todayET()) {
  if (!month || !day) return null;
  const y = Number(today.slice(0, 4));
  const candidates = [y - 1, y, y + 1].map(yr => `${yr}-${pad(month)}-${pad(day)}`);
  const t = Date.parse(today);
  return candidates.reduce((best, d) => {
    // Prefer future dates; allow up to 30 days in the past.
    const score = dd => { const diff = (Date.parse(dd) - t) / 864e5; return diff < -30 ? 1e9 : Math.abs(diff); };
    return score(d) < score(best) ? d : best;
  });
}

// "Doors: 9:00PM", "7:00 pm", "10PM", "Doors at 7:00" → "21:00" etc.
// Times without am/pm are taken as evening times.
export function parseTime(s) {
  const m = String(s ?? '').match(/(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\b|(\d{1,2}):(\d{2})/i);
  if (!m) return null;
  let h, min, ap;
  if (m[1]) { h = +m[1]; min = +(m[2] ?? 0); ap = m[3].toLowerCase(); }
  else { h = +m[4]; min = +m[5]; ap = h >= 1 && h <= 11 ? 'p' : null; }
  if (h > 23 || min > 59) return null;
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  return `${pad(h)}:${pad(min)}`;
}

// Prefers the show time, falling back to doors (or any time given).
function showTime(s) {
  const show = String(s).match(/show[^0-9]{0,10}([0-9][^|•/]*)/i);
  return parseTime(show?.[1]) ?? parseTime(s);
}

const start = (date, time) => (date ? (time ? `${date}T${time}` : date) : null);
const abs = (href, base) => { try { return href ? new URL(href, base).href : null; } catch { return null; } };
const isSoldOut = $el => /sold\s*out/i.test(text($el.find('a, span, button')));

// 9:30 Club: list-view cards ("Sun 20 Dec", "Doors: 8 PM").
export function parse930(html, base) {
  const $ = load(html);
  return $('article.list-view-item').map((_, el) => {
    const $el = $(el);
    const m = text($el.find('.dates').first()).match(/(\d{1,2})\s+([A-Za-z]{3,})/);
    const date = m ? withYear(monthNum(m[2]), +m[1]) : null;
    return {
      title: text($el.find('.event-name').first()),
      start: start(date, showTime(text($el.find('.times').first()))),
      support: $el.find('.artist-info .supports').map((_, h) => text($(h))).get().filter(Boolean).join(', ') || null,
      url: abs($el.find('a[href]').first().attr('href'), base),
      status: $el.find('.sold-out').length ? 'soldout' : (/cancel/i.test(text($el.find('.topline-info'))) ? 'cancelled' : null),
    };
  }).get();
}

// The Anthem and Merriweather: ".event" cards.
export function parseEventCards(html, base) {
  const $ = load(html);
  return $('.event').map((_, el) => {
    const $el = $(el);
    const title = text($el.find('h3').first());
    const all = text($el);
    let date = null;
    const full = all.match(/([A-Z][a-z]+)\s+(\d{1,2}),\s*(\d{4})/);
    const short = text($el.find('.event__date')).match(/(\d{1,2})\/(\d{1,2})/);
    if (full && monthNum(full[1])) date = `${full[3]}-${pad(monthNum(full[1]))}-${pad(full[2])}`;
    else if (short) date = withYear(+short[1], +short[2]);
    const support = text($el.find('.event__attractions').first()) || text($el.find('h4').first()) || null;
    const time = parseTime(all.match(/(?:doors|gates|show)[^0-9]{0,6}([0-9:]+\s*[ap]\.?m)/i)?.[1]);
    return {
      title, start: start(date, time), support,
      url: abs($el.find('h3 a, a.event__title-container, a.event__image').first().attr('href'), base),
    };
  }).get();
}

// Lincoln Theatre and The Atlantis: ".event-list-item" with full dates.
export function parseEventListItems(html, base) {
  const $ = load(html);
  return $('.event-list-item').map((_, el) => {
    const $el = $(el);
    const m = text($el.find('.item-date')).match(/([A-Za-z]{3})[a-z]*\s+(\d{1,2}),\s*(\d{4})/);
    const date = m && monthNum(m[1]) ? `${m[3]}-${pad(monthNum(m[1]))}-${pad(m[2])}` : null;
    const time = showTime(text($el.find('.item-time, .item-subtitle')));
    return {
      title: text($el.find('.item-title').first()),
      start: start(date, time),
      support: text($el.find('.item-supporting').first()) || null,
      url: abs($el.find('a').first().attr('href'), base),
      status: isSoldOut($el.find('.list-item-cta')) ? 'soldout' : null,
    };
  }).get();
}

// Black Cat: ".show" blocks with "Thursday December 17" dates.
export function parseBlackCat(html, base) {
  const $ = load(html);
  return $('.show').map((_, el) => {
    const $el = $(el);
    const m = text($el.find('.date')).match(/([A-Za-z]+)\s+(\d{1,2})\s*$/);
    const date = m ? withYear(monthNum(m[1]), +m[2]) : null;
    const status = /cancel/i.test(text($el)) ? 'cancelled' : (/sold\s*out/i.test(text($el)) ? 'soldout' : null);
    return {
      title: text($el.find('.headline').first()),
      start: start(date, parseTime(text($el.find('.show-text')))),
      support: $el.find('.support').map((_, s) => text($(s))).get().filter(Boolean).join(', ') || null,
      url: abs($el.find('.headline a').attr('href'), base),
      status,
    };
  }).get();
}

// DC9: "Plot" theme listing cards ("DC9 · Sat, Dec 26 Doors: 10pm • Show: 10pm").
export function parseDC9(html, base) {
  const $ = load(html);
  return $('.listing').map((_, el) => {
    const $el = $(el);
    const meta = text($el.find('.listingDateTime, .listing__metadata').first()) || text($el);
    const m = meta.match(/([A-Za-z]{3})[a-z]*\s+(\d{1,2})(?!\d)/g)?.map(x => x.match(/([A-Za-z]{3})[a-z]*\s+(\d{1,2})/))
      .find(x => monthNum(x[1]));
    const date = m ? withYear(monthNum(m[1]), +m[2]) : null;
    return {
      title: text($el.find('.listing__title').first()),
      start: start(date, showTime(text($el))),
      url: abs($el.find('a.listing__titleLink, .listing__title a, a.blockLink').first().attr('href'), base),
    };
  }).get();
}

// Songbyrd: WP Event Manager list.
export function parseSongbyrd(html, base) {
  const $ = load(html);
  return $('.wpem-event-layout-wrapper').map((_, el) => {
    const $el = $(el);
    const d = $el.find('.wpem-event-infomation .wpem-from-date').first();
    const date = withYear(monthNum(text(d.find('.wpem-month'))), +text(d.find('.wpem-date')));
    const support = text($el.find('.wpem-event-supporting-acts')).replace(/^supporting acts:\s*/i, '') || null;
    return {
      title: text($el.find('.wpem-heading-text').first()),
      start: start(date, parseTime(text($el.find('.wpem-event-date-time-text')))),
      support,
      url: abs($el.find('a.wpem-event-action-url').first().attr('href'), base),
      status: /sold\s*out/i.test(text($el.find('.ticket-status'))) ? 'soldout' : null,
    };
  }).get();
}

// Union Stage Presents sites (Howard Theatre, Union Stage, Pearl Street
// Warehouse, Pie Shop): Webflow ".show-item" cards with a venue field.
export function parseUnionStageGroup(html, base, venueName) {
  const $ = load(html);
  const want = venueName?.toLowerCase().replace(/^the /, '');
  return $('.show-item').map((_, el) => {
    const $el = $(el);
    const venue = text($el.find('[fs-list-field="venues"]').first()).toLowerCase().replace(/^the /, '');
    if (want && venue && !venue.includes(want)) return null;
    const date = withYear(monthNum(text($el.find('.event-month').first())), +text($el.find('.event-day').first()));
    return {
      title: text($el.find('.show-card-header').first()),
      start: start(date, showTime(text($el.find('.info-footer')))),
      support: text($el.find('.info-header .uui-text-size-medium').first()) || null,
      url: abs($el.find('a[href]').first().attr('href'), base),
      status: /sold\s*out/i.test(text($el)) ? 'soldout' : (/cancel/i.test(text($el)) ? 'cancelled' : null),
    };
  }).get().filter(Boolean);
}

// Pie Shop: Webflow cards ("Dec 20 8:00 pm", "Headliner w/ Support").
export function parsePieShop(html, base) {
  const $ = load(html);
  return $('.uui-layout88_item').map((_, el) => {
    const $el = $(el);
    const date = withYear(monthNum(text($el.find('.event-month').first())), +text($el.find('.event-day').first()));
    const [title, support] = text($el.find('h3').first()).split(/\s+w\/\s+/i);
    return {
      title, support: support ?? null,
      start: start(date, parseTime(text($el.find('.event-time-new').first()))),
      url: abs($el.find('a[href]').first().attr('href'), base),
      status: /sold\s*out/i.test(text($el)) ? 'soldout' : null,
    };
  }).get();
}

// Comet Ping Pong: booking calendar embedded on its Live Music page.
export function parseComet(html, base) {
  const $ = load(html);
  return $('.uui-layout88_item-cpp').map((_, el) => {
    const $el = $(el);
    const m = text($el.find('.heading-date').first()).match(/([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/);
    const date = m && monthNum(m[1]) ? `${m[3]}-${pad(monthNum(m[1]))}-${pad(m[2])}` : null;
    return {
      title: text($el.find('h3').first()),
      start: start(date, parseTime(text($el.find('.heading-time').first()))),
      url: abs($el.find('a[href]').first().attr('href'), base),
    };
  }).get();
}

// Echostage: WordPress posts drawn as Elementor cards
// ("SAT December 26 • DOORS: 10PM / SHOW: 10PM"). Cards carry no link, but
// each sits in an article with its post number, and /?p=<number> leads to
// the show's page.
export function parseEchostage(html, base) {
  const $ = load(html);
  return $('.event-grid-card').map((_, el) => {
    const $el = $(el);
    $el.find('style, script').remove();
    const all = text($el);
    const m = all.match(/\b([A-Z][a-z]+)\s+(\d{1,2})\s*•/);
    const date = m && monthNum(m[1]) ? withYear(monthNum(m[1]), +m[2]) : null;
    const post = $el.closest('article').attr('id')?.match(/post-(\d+)/)?.[1];
    return {
      title: text($el.find('h1, h2, h3').first()),
      start: start(date, showTime(all)),
      support: all.match(/Support:\s*(.+)$/i)?.[1] ?? null,
      url: abs($el.find('a[href]').first().attr('href'), base) ?? (post ? abs(`/?p=${post}`, base) : null),
    };
  }).get();
}

// Comet Ping Pong: Squarespace events collection as JSON (?format=json).
export function parseSquarespaceJson(json, base) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return [...(data.upcoming ?? []), ...(data.items ?? [])].map(e => ({
    title: e.title,
    start: e.startDate ? new Date(e.startDate).toISOString() : null,
    url: abs(e.fullUrl, base),
    image: e.assetUrl || null,
  }));
}

export const PARSERS = {
  '930': parse930,
  eventCards: parseEventCards,
  eventListItems: parseEventListItems,
  blackcat: parseBlackCat,
  dc9: parseDC9,
  songbyrd: parseSongbyrd,
  unionstage: parseUnionStageGroup,
  echostage: parseEchostage,
  squarespace: parseSquarespaceJson,
  pieshop: parsePieShop,
  comet: parseComet,
};
