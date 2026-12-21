// Each venue reader against an excerpt of that venue's real page
// (saved December 2026). Dates without a year are read relative to
// "today", so the clock is fixed to the day the excerpts were saved.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARSERS, parseTime, withYear } from '../sources/sites.js';
import { makeShow } from '../normalize.js';

mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-21T15:00:00Z') });

const fixture = name => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');

const CASES = [
  // fixture, reader, venue match, shows, first title, date, time, support, status
  ['930', '930', null, 3, 'Thievery Corporation', '2026-12-20', '20:00', 'Captain Planet', 'soldout'],
  ['anthem', 'eventCards', null, 3, 'New Year’s Eve with DJ Trixie Mattel', '2026-12-31', '21:00', 'DJ Mateo Segade', 'scheduled'],
  ['merriweather', 'eventCards', null, 2, 'A Fest Called Soul – 2-Day Pass', '2027-06-05', '11:00', undefined, 'scheduled'],
  ['lincoln', 'eventListItems', null, 3, 'Pete Holmes', '2027-01-16', '18:00', null, 'soldout'],
  ['atlantis', 'eventListItems', null, 3, 'shallou', '2026-12-31', '22:00', null, 'scheduled'],
  ['blackcat', 'blackcat', null, 3, 'KING BUFFALO', '2026-12-17', '19:00', 'BORRACHO', 'scheduled'],
  ['dc9', 'dc9', null, 3, 'EIGHTIES WARS : 80s DANCE PARTY', '2026-12-26', '22:00', null, 'scheduled'],
  ['songbyrd', 'songbyrd', null, 3, 'SHAOLIN JAZZ ‘CAN I KICK IT’ FT. “BATMAN RETURNS”', '2026-12-22', '19:00', 'ft. DJ 2 Tone Jones', 'scheduled'],
  ['howard', 'unionstage', 'Howard Theatre', 3, 'Alex Jean: The Welcome Home Tour', '2026-12-29', '20:00', 'Reece', 'scheduled'],
  ['pieshop', 'pieshop', null, 3, 'Nayan', '2026-12-20', '20:00', 'Short Lives, Sonorosa', 'scheduled'],
  ['comet', 'comet', null, 3, 'Monster Movie Mondays: American Werewulf in London (1981)', '2026-12-21', '19:00', null, 'scheduled'],
  ['echostage', 'echostage', null, 3, 'Chris Lake (NYW)', '2026-12-26', '22:00', 'Marco Strous, AVISHEK', 'scheduled'],
];

for (const [name, reader, match, count, title, date, time, support, status] of CASES) {
  test(`reads ${name}`, () => {
    const shows = PARSERS[reader](fixture(name), 'https://example.com/', match)
      .map(r => makeShow({ id: name, url: '' }, r)).filter(Boolean);
    assert.equal(shows.length, count);
    const s = shows[0];
    assert.deepEqual({ title: s.title, date: s.date, time: s.time, status: s.status }, { title, date, time, status });
    if (support !== undefined) assert.equal(s.support, support);
    assert.ok(s.url, 'has a link');
  });
}

test('the shared Union Stage Presents reader keeps only the requested venue', () => {
  assert.equal(PARSERS.unionstage(fixture('howard'), 'https://example.com/', 'Pearl Street Warehouse').length, 0);
});

test('reads show times in the forms venues write them', () => {
  assert.equal(parseTime('Doors: 9:00PM'), '21:00');
  assert.equal(parseTime('Doors at 7:00'), '19:00');
  assert.equal(parseTime('10PM'), '22:00');
  assert.equal(parseTime('Gates: 11:00 am'), '11:00');
  assert.equal(parseTime('12:30 am'), '00:30');
  assert.equal(parseTime('no time'), null);
});

test('puts dates without a year in the right year', () => {
  assert.equal(withYear(12, 30, '2026-12-21'), '2026-12-30');
  assert.equal(withYear(1, 5, '2026-12-21'), '2027-01-05');
  assert.equal(withYear(12, 1, '2026-12-21'), '2026-12-01');
  assert.equal(withYear(12, 28, '2027-01-03'), '2026-12-28');
});
