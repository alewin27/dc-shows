// DC Shows: renders site/data/shows.json, which a GitHub job rebuilds weekly.

const $ = s => document.querySelector(s);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

const state = {
  data: null,
  changes: [],
  tab: store.get('tab', 'all'),
  query: '',
  hidden: new Set(store.get('hiddenVenues', [])),
  starred: new Set(store.get('starred', [])),
};

const TZ = 'America/New_York';
const todayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const parseDay = d => new Date(`${d}T12:00:00`);
const addDays = (d, n) => { const x = parseDay(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

function fmtTime(t) {
  if (!t) return '';
  let [h, m] = t.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return m ? `${h}:${String(m).padStart(2, '0')}${ap}` : `${h}${ap}`;
}
function dayLabel(d) {
  const today = todayET();
  const dt = parseDay(d);
  const full = dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  if (d === today) return `<b>Tonight</b> · ${full}`;
  if (d === addDays(today, 1)) return `<b>Tomorrow</b> · ${full}`;
  return full;
}
const venueName = id => state.data?.venues?.[id]?.name ?? id;

// ---------- data ----------

async function load() {
  try {
    const [shows, changes] = await Promise.all([
      fetch('data/shows.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)),
      fetch('data/changes.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : [])).catch(() => []),
    ]);
    state.data = shows;
    state.changes = changes ?? [];
  } catch {
    state.data = null;
  }
  renderHeader();
  renderVenueSheet();
  render();
}

const latest = () => state.changes[0] ?? { added: [], removed: [], updated: [] };

function visible(list) {
  const q = state.query.trim().toLowerCase();
  const today = todayET();
  return list.filter(s =>
    s.date >= today &&
    !state.hidden.has(s.venue) &&
    (!q || `${s.title} ${s.support ?? ''} ${venueName(s.venue)}`.toLowerCase().includes(q)));
}

// ---------- rendering ----------

function renderHeader() {
  const d = state.data;
  if (!d) { $('#updated').textContent = 'No listings yet'; return; }
  const when = new Date(d.updated).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const stale = Object.values(d.venues).filter(v => v.ok === false && !v.unavailable).length;
  $('#updated').textContent = `Updated ${when} · ${d.shows.length.toLocaleString()} shows` + (stale ? ` · ${stale} venue${stale > 1 ? 's' : ''} not updated` : '');
  const ch = latest();
  const newN = visible(d.shows.filter(s => ch.added.includes(s.id))).length;
  $('#newCount').textContent = newN || '';
  const chN = ch.updated.length + ch.removed.filter(r => !state.hidden.has(r.venue)).length;
  $('#changesCount').textContent = chN || '';
  $('#filterDot').hidden = state.hidden.size === 0;
}

function showCard(s, extraBadge) {
  const node = $('#showTpl').content.firstElementChild.cloneNode(true);
  const dt = parseDay(s.date);
  node.querySelector('.when').innerHTML =
    `<span class="mon">${dt.toLocaleDateString('en-US', { month: 'short' })}</span>` +
    `<span class="num">${dt.getDate()}</span><span class="tm">${fmtTime(s.time)}</span>`;
  node.querySelector('h3').textContent = s.title;
  node.querySelector('.support').textContent = s.support ? `with ${s.support}` : '';
  const where = node.querySelector('.where');
  where.append(venueName(s.venue));
  const badges = [];
  if (latest().added.includes(s.id)) badges.push(['new', 'New']);
  if (s.status === 'cancelled') badges.push(['cancelled', 'Cancelled']);
  if (s.status === 'postponed') badges.push(['postponed', 'Postponed']);
  if (s.status === 'soldout') badges.push(['soldout', 'Sold out']);
  if (extraBadge) badges.push(extraBadge);
  for (const [cls, text] of badges) {
    const b = document.createElement('span');
    b.className = `badge ${cls}`; b.textContent = text; where.append(b);
  }
  if (s.status === 'cancelled') node.classList.add('is-cancelled');
  const link = node.querySelector('.show-main');
  link.href = s.url || state.data.venues[s.venue]?.url || '#';

  const star = node.querySelector('.star');
  star.setAttribute('aria-pressed', state.starred.has(s.id));
  star.onclick = () => {
    state.starred.has(s.id) ? state.starred.delete(s.id) : state.starred.add(s.id);
    store.set('starred', [...state.starred]);
    star.setAttribute('aria-pressed', state.starred.has(s.id));
    if (state.tab === 'starred') render();
  };
  node.querySelector('.cal').onclick = () => addToCalendar(s);
  return node;
}

function renderDays(list, main) {
  let day = null, section = null;
  for (const s of list) {
    if (s.date !== day) {
      day = s.date;
      section = document.createElement('section');
      section.className = 'day';
      section.innerHTML = `<h2 class="day-head">${dayLabel(day)}</h2>`;
      main.append(section);
    }
    section.append(showCard(s));
  }
}

function empty(main, title, text) {
  main.innerHTML = `<div class="empty"><strong>${title}</strong>${text}</div>`;
}

function render() {
  const main = $('#list');
  main.replaceChildren();
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === state.tab));
  const d = state.data;
  if (!d) return empty(main, 'No listings yet', 'Listings appear after the first weekly update runs.');

  if (state.tab === 'changes') return renderChanges(main);

  let list = d.shows;
  if (state.tab === 'new') list = list.filter(s => latest().added.includes(s.id));
  if (state.tab === 'starred') list = list.filter(s => state.starred.has(s.id));
  list = visible(list);

  if (!list.length) {
    if (state.query) return empty(main, 'No matches', `Nothing upcoming matches “${state.query}”.`);
    if (state.tab === 'new') return empty(main, 'Nothing new this week', 'Shows announced since the last weekly update will appear here.');
    if (state.tab === 'starred') return empty(main, 'No starred shows', 'Tap the star on any show to keep it here.');
    return empty(main, 'No shows', 'Check the venue filter (top right).');
  }
  renderDays(list, main);
}

function renderChanges(main) {
  const ch = latest();
  const byId = new Map(state.data.shows.map(s => [s.id, s]));
  const when = ch.date ? new Date(ch.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : '';
  const head = (t, n) => {
    const h = document.createElement('h2'); h.className = 'section-title'; h.textContent = t; main.append(h);
    if (n) { const p = document.createElement('p'); p.className = 'section-note'; p.textContent = n; main.append(p); }
  };

  const changed = visible(ch.updated.map(u => byId.get(u.id)).filter(Boolean));
  const gone = ch.removed.filter(r => !state.hidden.has(r.venue) && r.date >= todayET());
  const added = visible(state.data.shows.filter(s => ch.added.includes(s.id)));

  if (!changed.length && !gone.length && !added.length) {
    return empty(main, 'No changes', when ? `Nothing changed in the ${when} update.` : 'Changes appear from the second weekly update on.');
  }
  if (changed.length) {
    head('Changed', `Time or status changed in the ${when} update.`);
    for (const s of changed) {
      const card = showCard(s);
      const diffs = ch.updated.find(u => u.id === s.id).diffs;
      const p = document.createElement('p');
      p.className = 'support change-detail';
      p.textContent = diffs.map(x => x.field === 'time'
        ? `Time: ${fmtTime(x.from) || '—'} → ${fmtTime(x.to) || '—'}`
        : `Was ${x.from}, now ${x.to}`).join(' · ');
      card.querySelector('.what').append(p);
      main.append(card);
    }
  }
  if (gone.length) {
    head('No longer listed', 'These dropped off the venue’s calendar: often cancelled, sometimes moved or renamed.');
    for (const r of gone) main.append(showCard({ ...r, status: 'cancelled', url: null }, ['removed', 'Removed']));
  }
  if (added.length) {
    head(`Newly announced (${added.length})`);
    renderDays(added, main);
  }
}

function renderVenueSheet() {
  const venues = Object.entries(state.data?.venues ?? {});
  const ul = $('#venueList');
  ul.replaceChildren();
  for (const [id, v] of venues) {
    const li = document.createElement('li');
    const meta = v.unavailable
      ? `<span class="v-meta">${v.area} · Not in the app yet. <a href="${v.url}" target="_blank" rel="noopener">See the venue’s calendar</a></span>`
      : v.ok === false && !v.lastSuccess
      ? `<span class="v-meta stale">${v.area} · Couldn’t be read yet. <a href="${v.url}" target="_blank" rel="noopener">See the venue’s calendar</a></span>`
      : v.ok === false
      ? `<span class="v-meta stale">Not updated this week · ${v.count} shows from ${v.lastSuccess ? new Date(v.lastSuccess).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'no successful update yet'}</span>`
      : `<span class="v-meta">${v.area} · ${v.count} upcoming</span>`;
    li.innerHTML = `<label><input type="checkbox" ${state.hidden.has(id) ? '' : 'checked'}><span class="v-name"></span></label>`;
    li.querySelector('.v-name').append(v.name);
    li.querySelector('.v-name').insertAdjacentHTML('beforeend', meta);
    li.querySelector('input').onchange = e => setHidden([id], !e.target.checked);
    ul.append(li);
  }
  const areas = $('#areas');
  areas.replaceChildren();
  for (const [code, label] of [['DC', 'D.C.'], ['VA', 'Virginia'], ['MD', 'Maryland']]) {
    const ids = venues.filter(([, v]) => v.area === code).map(([id]) => id);
    if (!ids.length) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', ids.every(id => !state.hidden.has(id)));
    b.onclick = () => setHidden(ids, ids.every(id => !state.hidden.has(id)));
    areas.append(b);
  }
}

function setHidden(ids, hide) {
  for (const id of ids) hide ? state.hidden.add(id) : state.hidden.delete(id);
  store.set('hiddenVenues', [...state.hidden]);
  renderVenueSheet(); renderHeader(); render();
}

// ---------- add to calendar ----------

function addToCalendar(s) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const d = s.date.replace(/-/g, '');
  const esc = t => String(t ?? '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  let when;
  if (s.time) {
    const start = `${d}T${s.time.replace(':', '')}00`;
    const endDate = new Date(`${s.date}T${s.time}:00`); endDate.setHours(endDate.getHours() + 3);
    const p = n => String(n).padStart(2, '0');
    const end = `${endDate.getFullYear()}${p(endDate.getMonth() + 1)}${p(endDate.getDate())}T${p(endDate.getHours())}${p(endDate.getMinutes())}00`;
    when = [`DTSTART;TZID=${TZ}:${start}`, `DTEND;TZID=${TZ}:${end}`];
  } else {
    when = [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(s.date, 1).replace(/-/g, '')}`];
  }
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DC Shows//EN', 'BEGIN:VEVENT',
    `UID:${s.id.replace(/[^a-z0-9]/gi, '')}@dcshows`, `DTSTAMP:${stamp}`, ...when,
    `SUMMARY:${esc(s.title)}`, `LOCATION:${esc(venueName(s.venue))}`,
    `DESCRIPTION:${esc((s.support ? `with ${s.support}\n` : '') + (s.url ?? ''))}`,
    s.url ? `URL:${s.url}` : null, 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
}

// ---------- wiring ----------

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  state.tab = b.dataset.tab; store.set('tab', state.tab); render(); scrollTo({ top: 0 });
});
let searchTimer;
$('#search').addEventListener('input', e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.query = e.target.value; render(); }, 120);
});
$('#venuesBtn').onclick = () => $('#venuesSheet').showModal();
$('#venuesSheet').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#allVenues').onclick = () => setHidden([...state.hidden], false);
$('#noVenues').onclick = () => setHidden(Object.keys(state.data?.venues ?? {}), true);

new ResizeObserver(([e]) => document.documentElement.style.setProperty('--header-h', `${Math.round(e.target.getBoundingClientRect().height)}px`))
  .observe($('.top'));

// Check for a new weekly update whenever the app comes back to the foreground.
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
load();
