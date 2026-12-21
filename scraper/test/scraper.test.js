import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventsFromHtml } from '../sources/jsonld.js';
import { showsFromEvents } from '../sources/ticketmaster.js';
import { splitDateTime, decodeEntities } from '../normalize.js';
import { mergeWeek } from '../run.js';

const venue = { id: 'test', name: 'Test Hall', url: 'https://example.com/' };

const page = `<html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
 {"@type":"MusicEvent","name":"Band &amp; Friends","startDate":"2027-01-15T20:00:00-05:00",
  "url":"https://example.com/e/1","performer":[{"@type":"MusicGroup","name":"Band"},{"@type":"MusicGroup","name":"Opener"}],
  "offers":{"@type":"Offer","price":"25","availability":"https://schema.org/InStock"},
  "eventStatus":"https://schema.org/EventScheduled"},
 {"@type":"Organization","name":"Not an event"}]}</script>
<script type="application/ld+json">[{"@type":"Event","name":"DJ Night","startDate":"2027-01-16T22:00",
  "eventStatus":"https://schema.org/EventCancelled"},
  {"@type":"ComedyEvent","name":"Comic","startDate":"2027-01-17"}]</script>
</head></html>`;

test('reads schema.org events from a page', () => {
  const shows = eventsFromHtml(page, venue);
  assert.equal(shows.length, 3);
  assert.deepEqual(
    { title: shows[0].title, date: shows[0].date, time: shows[0].time, support: shows[0].support, price: shows[0].price },
    { title: 'Band & Friends', date: '2027-01-15', time: '20:00', support: 'Opener', price: '$25' });
  assert.equal(shows[1].status, 'cancelled');
  assert.equal(shows[2].time, null);
});

test('music-only venues keep only events marked as music', () => {
  const shows = eventsFromHtml(page, { ...venue, musicOnly: true });
  assert.deepEqual(shows.map(s => s.title), ['Band & Friends']);
});

test('converts UTC times to Eastern', () => {
  assert.deepEqual(splitDateTime('2027-07-04T00:30:00Z'), { date: '2027-07-03', time: '20:30' });
  assert.deepEqual(splitDateTime('2027-01-04T01:00:00Z'), { date: '2027-01-03', time: '20:00' });
  assert.equal(decodeEntities('Rock &#8217;n&#x27; Roll'), 'Rock ’n\' Roll');
});

test('reads Ticketmaster events', () => {
  const shows = showsFromEvents([
    { name: 'Arena Show', url: 'https://tm/1', dates: { start: { localDate: '2027-02-01', localTime: '19:30:00', dateTime: '2027-02-02T00:30:00Z' }, status: { code: 'onsale' } },
      classifications: [{ segment: { name: 'Music' } }], _embedded: { attractions: [{ name: 'Head' }, { name: 'Support' }] } },
    { name: 'Hockey', dates: { start: { localDate: '2027-02-02' } }, classifications: [{ segment: { name: 'Sports' } }] },
  ], { ...venue, musicOnly: true });
  assert.equal(shows.length, 1);
  assert.equal(shows[0].time, '19:30');
  assert.equal(shows[0].support, 'Support');
});

test('weekly merge finds added, removed and changed shows, and keeps venues that failed', () => {
  const v2 = { id: 'other', name: 'Other', pages: ['https://example.com/other'] };
  const mk = (id, v, date, time = '20:00', status = 'scheduled') => ({ id, venue: v, title: id, date, time, status, firstSeen: '2026-12-01' });
  const previous = { shows: [mk('a', 'test', '2027-01-01'), mk('b', 'test', '2027-01-02'), mk('c', 'other', '2027-01-03')],
    venues: { test: { lastSuccess: '2026-12-13' }, other: { source: 'website', lastSuccess: '2026-12-13' } } };
  const results = [
    { venue, source: 'website', notes: [], shows: [mk('a', 'test', '2027-01-01', '21:00'), mk('d', 'test', '2027-01-05')] },
    { venue: v2, source: null, notes: ['HTTP 403'], shows: [] },
  ];
  const { shows, venues, changes } = mergeWeek({ previous, results, today: '2026-12-20', now: '2026-12-21T00:00:00Z' });
  assert.deepEqual(shows.map(s => s.id), ['a', 'c', 'd']);
  assert.deepEqual(changes.added, ['d']);
  assert.deepEqual(changes.removed.map(r => r.id), ['b']);
  assert.deepEqual(changes.updated, [{ id: 'a', diffs: [{ field: 'time', from: '20:00', to: '21:00' }] }]);
  assert.equal(venues.other.ok, false);
  assert.equal(venues.other.lastSuccess, '2026-12-13');
  assert.equal(shows.find(s => s.id === 'a').firstSeen, '2026-12-01');
});

test("a venue's first successful read doesn't count as new shows", () => {
  const show = { id: 'n', venue: 'test', title: 'n', date: '2027-01-01', time: null, status: 'scheduled' };
  const { changes } = mergeWeek({ previous: { shows: [], venues: {} },
    results: [{ venue, source: 'website', notes: [], shows: [show] }], today: '2026-12-20', now: 'x' });
  assert.deepEqual(changes.added, []);
});
