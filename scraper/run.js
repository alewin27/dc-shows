// Weekly update: fetch every venue, compare with last week, and write
// site/data/shows.json (all upcoming shows) and site/data/changes.json
// (what changed in each update).
//
//   node scraper/run.js            fetch live data
//   TICKETMASTER_API_KEY=... node scraper/run.js

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { VENUES } from './venues.js';
import { eventsFromHtml } from './sources/jsonld.js';
import { PARSERS } from './sources/sites.js';
import { fetchTicketmaster } from './sources/ticketmaster.js';
import { todayET, makeShow } from './normalize.js';

const DATA = new URL('../site/data/', import.meta.url);
const CACHE = new URL('./tm-venue-ids.json', import.meta.url);
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const HISTORY_WEEKS = 12;

async function fetchWithTimeout(url, accept) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept, 'accept-language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(30000),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}
const fetchText = async url => (await fetchWithTimeout(url, 'text/html,application/xhtml+xml')).text();
const fetchJson = async url => (await fetchWithTimeout(url, 'application/json')).json();

const readJson = async (url, fallback) => {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch { return fallback; }
};

export async function collectVenue(venue, { tmKey, idCache, fetchText, fetchJson }) {
  const notes = [];
  // 1. The venue's own website: every listed page, combined.
  const found = [];
  for (const page of venue.pages ?? []) {
    try {
      const body = await fetchText(page);
      const shows = venue.parser
        ? PARSERS[venue.parser](body, page, venue.match).map(r => makeShow(venue, r)).filter(Boolean)
        : eventsFromHtml(body, venue);
      notes.push(`${page}: ${shows.length} events`);
      found.push(...shows);
    } catch (e) { notes.push(`${page}: ${e.message}`); }
  }
  if (found.length) return { shows: found, source: 'website', notes };
  // 2. Ticketmaster, when a key is configured.
  if (tmKey && venue.tm) {
    try {
      const r = await fetchTicketmaster(venue, tmKey, fetchJson, idCache);
      notes.push(...r.notes);
      if (r.shows.length) return { shows: r.shows, source: 'ticketmaster', notes };
    } catch (e) { notes.push(`ticketmaster: ${e.message}`); }
  } else if (venue.tm) notes.push('ticketmaster: no API key set');
  if (!notes.length) notes.push('no source available');
  return { shows: [], source: null, notes };
}

// Pure function: merges this week's results with last week's file.
export function mergeWeek({ previous, results, today, now }) {
  const prevShows = previous?.shows ?? [];
  const prevById = new Map(prevShows.map(s => [s.id, s]));
  const prevStatus = previous?.venues ?? {};
  const shows = [];
  const venues = {};
  const changes = { date: now, added: [], removed: [], updated: [] };

  for (const { venue, shows: found, source, notes } of results) {
    const upcoming = dedupe(found).filter(s => s.date >= today);
    const prevUpcoming = prevShows.filter(s => s.venue === venue.id && s.date >= today);

    if (!upcoming.length && !(venue.pages ?? []).length && !venue.tm) {
      // No source configured for this venue: nothing to keep.
      venues[venue.id] = { ok: false, source: null, lastSuccess: null, count: 0, notes };
      continue;
    }
    if (!upcoming.length) {
      // Fetch failed or the site changed: keep last week's shows rather than
      // wiping the venue, and flag it in the app as not updated.
      shows.push(...prevUpcoming);
      venues[venue.id] = {
        ok: false,
        source: prevStatus[venue.id]?.source ?? null,
        lastSuccess: prevStatus[venue.id]?.lastSuccess ?? null,
        count: prevUpcoming.length,
        notes,
      };
      continue;
    }

    venues[venue.id] = { ok: true, source, lastSuccess: now, count: upcoming.length, notes };
    const ids = new Set();
    for (const s of upcoming) {
      ids.add(s.id);
      const old = prevById.get(s.id);
      s.firstSeen = old?.firstSeen ?? now;
      // A venue's first successful read is a baseline, not news.
      if (!old) { if (prevStatus[venue.id]?.lastSuccess) changes.added.push(s.id); }
      else {
        const diffs = [];
        if (old.time !== s.time) diffs.push({ field: 'time', from: old.time, to: s.time });
        if (old.status !== s.status) diffs.push({ field: 'status', from: old.status, to: s.status });
        if (diffs.length) changes.updated.push({ id: s.id, diffs });
      }
      shows.push(s);
    }
    for (const old of prevUpcoming) {
      if (!ids.has(old.id)) changes.removed.push({ id: old.id, venue: old.venue, title: old.title, date: old.date, time: old.time });
    }
  }

  shows.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.title.localeCompare(b.title));
  return { shows, venues, changes };
}

function dedupe(list) {
  const seen = new Map();
  for (const s of list) if (!seen.has(s.id)) seen.set(s.id, s);
  return [...seen.values()];
}

async function main() {
  const tmKey = process.env.TICKETMASTER_API_KEY || '';
  const idCache = await readJson(CACHE, {});
  const previous = await readJson(new URL('shows.json', DATA), null);
  const history = await readJson(new URL('changes.json', DATA), []);
  const now = new Date().toISOString();
  const today = todayET();

  const results = [];
  for (const venue of VENUES) {
    const r = await collectVenue(venue, { tmKey, idCache, fetchText, fetchJson });
    console.log(`${r.shows.length ? '✓' : '✗'} ${venue.name}: ${r.shows.length} shows (${r.source ?? 'none'})`);
    for (const n of r.notes) console.log(`    ${n}`);
    results.push({ venue, ...r });
  }

  const { shows, venues, changes } = mergeWeek({ previous, results, today, now });
  const venueMeta = Object.fromEntries(VENUES.map(v => [v.id, {
    name: v.name, area: v.area, url: v.url, ...venues[v.id],
    // No website reader and no Ticketmaster key: the app says so rather
    // than calling the venue "not updated".
    unavailable: !(v.pages ?? []).length && !(tmKey && v.tm),
  }]));

  await mkdir(DATA, { recursive: true });
  await writeFile(new URL('shows.json', DATA), JSON.stringify({ updated: now, venues: venueMeta, shows }, null, 1));
  await writeFile(new URL('changes.json', DATA), JSON.stringify([changes, ...history].slice(0, HISTORY_WEEKS), null, 1));
  await writeFile(CACHE, JSON.stringify(idCache, null, 2));

  const ok = Object.values(venues).filter(v => v.ok).length;
  const possible = Object.values(venueMeta).filter(v => !v.unavailable).length;
  console.log(`\n${shows.length} upcoming shows; ${ok}/${possible} venues updated (${VENUES.length - possible} have no source); ` +
    `${changes.added.length} added, ${changes.removed.length} removed, ${changes.updated.length} changed.`);
  // Fail the GitHub run (so GitHub emails the owner) if most venues broke.
  if (ok < possible / 2) { console.error('Fewer than half the venues updated.'); process.exitCode = 1; }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
