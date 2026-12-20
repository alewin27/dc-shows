// The venues the app covers. Each venue lists the sources tried in order;
// the first source that returns shows wins.
//
//   jsonld:       venue calendar pages that embed schema.org Event data
//   ticketmaster: the Ticketmaster Discovery API (only used when the
//                 TICKETMASTER_API_KEY secret is set in the repository)
//
// `musicOnly` drops non-music events (sports, theater, comedy) at venues
// that host everything.

export const VENUES = [
  { id: '930', name: '9:30 Club', area: 'DC', url: 'https://www.930.com/',
    pages: ['https://www.930.com/', 'https://www.930.com/events/'],
    tm: '9:30 Club' },
  { id: 'anthem', name: 'The Anthem', area: 'DC', url: 'https://www.theanthemdc.com/',
    pages: ['https://www.theanthemdc.com/', 'https://www.theanthemdc.com/events/'],
    tm: 'The Anthem' },
  { id: 'lincoln', name: 'Lincoln Theatre', area: 'DC', url: 'https://www.thelincolndc.com/',
    pages: ['https://www.thelincolndc.com/', 'https://www.thelincolndc.com/events/'],
    tm: 'Lincoln Theatre' },
  { id: 'atlantis', name: 'The Atlantis', area: 'DC', url: 'https://www.theatlantis.com/',
    pages: ['https://www.theatlantis.com/', 'https://www.theatlantis.com/events/'],
    tm: 'The Atlantis' },
  { id: 'blackcat', name: 'Black Cat', area: 'DC', url: 'https://www.blackcatdc.com/',
    pages: ['https://www.blackcatdc.com/schedule.html', 'https://www.blackcatdc.com/'] },
  { id: 'dc9', name: 'DC9', area: 'DC', url: 'https://dc9.club/',
    pages: ['https://dc9.club/', 'https://dc9.club/events/'], tm: 'DC9' },
  { id: 'unionstage', name: 'Union Stage', area: 'DC', url: 'https://www.unionstage.com/',
    pages: ['https://www.unionstage.com/', 'https://www.unionstage.com/events/'],
    tm: 'Union Stage' },
  { id: 'pearlstreet', name: 'Pearl Street Warehouse', area: 'DC', url: 'https://www.pearlstreetwarehouse.com/',
    pages: ['https://www.pearlstreetwarehouse.com/', 'https://www.pearlstreetwarehouse.com/events/'] },
  { id: 'songbyrd', name: 'Songbyrd', area: 'DC', url: 'https://songbyrddc.com/',
    pages: ['https://songbyrddc.com/', 'https://songbyrddc.com/events/'] },
  { id: 'pieshop', name: 'Pie Shop', area: 'DC', url: 'https://www.pieshopdc.com/',
    pages: ['https://www.pieshopdc.com/', 'https://www.pieshopdc.com/events/'] },
  { id: 'comet', name: 'Comet Ping Pong', area: 'DC', url: 'https://www.cometpingpong.com/',
    pages: ['https://www.cometpingpong.com/events', 'https://www.cometpingpong.com/'] },
  { id: 'howard', name: 'Howard Theatre', area: 'DC', url: 'https://thehowardtheatre.com/',
    pages: ['https://thehowardtheatre.com/', 'https://thehowardtheatre.com/events/'],
    tm: 'The Howard Theatre' },
  { id: 'echostage', name: 'Echostage', area: 'DC', url: 'https://www.echostage.com/',
    pages: ['https://www.echostage.com/', 'https://www.echostage.com/events/'],
    tm: 'Echostage' },
  { id: 'flash', name: 'Flash', area: 'DC', url: 'https://flashdc.com/',
    pages: ['https://flashdc.com/', 'https://flashdc.com/events/'] },
  { id: 'capone', name: 'Capital One Arena', area: 'DC', url: 'https://www.capitalonearena.com/events',
    pages: ['https://www.capitalonearena.com/events'], tm: 'Capital One Arena', musicOnly: true },
  { id: 'kennedy', name: 'Kennedy Center', area: 'DC', url: 'https://www.kennedy-center.org/whats-on/',
    pages: ['https://www.kennedy-center.org/whats-on/explore-by-genre/contemporary/',
            'https://www.kennedy-center.org/whats-on/'], musicOnly: true },
  { id: 'bluesalley', name: 'Blues Alley', area: 'DC', url: 'https://www.bluesalley.com/',
    pages: ['https://www.bluesalley.com/', 'https://www.bluesalley.com/events/'] },
  { id: 'wolftrap', name: 'Wolf Trap', area: 'VA', url: 'https://www.wolftrap.org/calendar.aspx',
    pages: ['https://www.wolftrap.org/calendar.aspx'], tm: 'Wolf Trap', musicOnly: true },
  { id: 'fillmore', name: 'The Fillmore Silver Spring', area: 'MD', url: 'https://www.fillmoresilverspring.com/shows',
    pages: ['https://www.fillmoresilverspring.com/shows'], tm: 'The Fillmore Silver Spring' },
  { id: 'merriweather', name: 'Merriweather Post Pavilion', area: 'MD', url: 'https://www.merriweathermusic.com/',
    pages: ['https://www.merriweathermusic.com/', 'https://www.merriweathermusic.com/events/'],
    tm: 'Merriweather Post Pavilion' },
];
