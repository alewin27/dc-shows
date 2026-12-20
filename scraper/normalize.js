// Shared helpers that turn raw event data into the app's show records.

const TZ = 'America/New_York';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };

export function decodeEntities(s) {
  return String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

export function cleanText(s) {
  return decodeEntities(String(s ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

// Turns an ISO-ish date string into { date: 'YYYY-MM-DD', time: 'HH:MM' | null }
// in Eastern time. Strings without an offset are taken as local Eastern time.
export function splitDateTime(value) {
  if (!value) return null;
  const s = String(value).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i);
  if (!m) {
    const d = new Date(s);
    if (isNaN(d)) return null;
    return fromInstant(d);
  }
  const [, y, mo, d, h, mi, zone] = m;
  if (zone && h) return fromInstant(new Date(s.replace(' ', 'T')));
  return { date: `${y}-${mo}-${d}`, time: h ? `${h}:${mi}` : null };
}

function fromInstant(d) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function todayET(now = new Date()) {
  return fromInstant(now).date;
}

export function normTitle(t) {
  return cleanText(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function showId(venueId, date, title) {
  return `${venueId}:${date}:${normTitle(title).slice(0, 60).replace(/ /g, '-')}`;
}

// Maps schema.org / Ticketmaster status words to ours.
export function normStatus(s) {
  const v = String(s ?? '').toLowerCase();
  if (v.includes('cancel')) return 'cancelled';
  if (v.includes('postpon') || v.includes('reschedul')) return 'postponed';
  if (/sold[\s_-]?out/.test(v)) return 'soldout';
  return 'scheduled';
}

export function makeShow(venue, { title, start, url, image, status, support, price }) {
  const dt = splitDateTime(start);
  const name = cleanText(title);
  if (!dt || !name) return null;
  return {
    id: showId(venue.id, dt.date, name),
    venue: venue.id,
    title: name,
    support: support ? cleanText(support) : null,
    date: dt.date,
    time: dt.time,
    url: url || venue.url,
    image: image || null,
    status: normStatus(status),
    price: price || null,
  };
}
