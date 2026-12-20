// Ticketmaster Discovery API (free key from developer.ticketmaster.com).
// Used only when the TICKETMASTER_API_KEY secret is set.

import { makeShow } from '../normalize.js';

const API = 'https://app.ticketmaster.com/discovery/v2';
const STATES = { DC: 'DC', VA: 'VA', MD: 'MD' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function api(path, params, key, fetchJson) {
  const q = new URLSearchParams({ ...params, apikey: key });
  await sleep(250); // stay well under the 5 requests/second limit
  return fetchJson(`${API}/${path}?${q}`);
}

export async function findVenueId(venue, key, fetchJson) {
  const data = await api('venues.json', { keyword: venue.tm, stateCode: STATES[venue.area], size: 20 }, key, fetchJson);
  const list = data?._embedded?.venues ?? [];
  const want = venue.tm.toLowerCase().replace(/^the /, '');
  const match = list.find(v => v.name.toLowerCase().replace(/^the /, '') === want)
    ?? list.find(v => v.name.toLowerCase().includes(want));
  return match?.id ?? null;
}

export function showsFromEvents(events, venue) {
  return events
    .filter(e => !venue.musicOnly || (e.classifications ?? []).some(c => c.segment?.name === 'Music'))
    .map(e => {
      const start = e.dates?.start?.dateTime ?? (e.dates?.start?.localDate
        ? `${e.dates.start.localDate}${e.dates.start.localTime ? 'T' + e.dates.start.localTime.slice(0, 5) : ''}`
        : null);
      const img = (e.images ?? []).filter(i => i.ratio === '16_9').sort((a, b) => a.width - b.width)[0];
      const attractions = (e._embedded?.attractions ?? []).map(a => a.name);
      const pr = e.priceRanges?.[0];
      return makeShow(venue, {
        title: e.name,
        start,
        url: e.url,
        image: img?.url,
        status: e.dates?.status?.code,
        support: attractions.length > 1 ? attractions.slice(1).join(', ') : null,
        price: pr?.min ? `$${Math.round(pr.min)}+` : null,
      });
    })
    .filter(Boolean);
}

export async function fetchTicketmaster(venue, key, fetchJson, idCache) {
  if (!key || !venue.tm) return { shows: [], notes: ['ticketmaster: skipped'] };
  let id = idCache[venue.id];
  if (!id) {
    id = await findVenueId(venue, key, fetchJson);
    if (!id) return { shows: [], notes: [`ticketmaster: no venue match for "${venue.tm}"`] };
    idCache[venue.id] = id;
  }
  const events = [];
  for (let page = 0; page < 5; page++) {
    const data = await api('events.json', { venueId: id, size: 200, page, sort: 'date,asc' }, key, fetchJson);
    events.push(...(data?._embedded?.events ?? []));
    if (page + 1 >= (data?.page?.totalPages ?? 1)) break;
  }
  const shows = showsFromEvents(events, venue);
  return { shows, notes: [`ticketmaster venue ${id}: ${shows.length} events`] };
}
