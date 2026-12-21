// The venues the app covers.
//
//   pages:   the venue's own listing pages
//   parser:  which reader in sources/sites.js understands those pages;
//            without one, the pages' schema.org event data is used
//   match:   for sites shared by several venues, the venue name to keep
//   tm:      the venue's name on Ticketmaster. Used when the website gives
//            nothing and the TICKETMASTER_API_KEY secret is set.
//   musicOnly: drop sports, theater and comedy at venues that host everything

export const VENUES = [
  { id: '930', name: '9:30 Club', area: 'DC', url: 'https://www.930.com/',
    pages: ['https://www.930.com/'], parser: '930', tm: '9:30 Club' },
  { id: 'anthem', name: 'The Anthem', area: 'DC', url: 'https://theanthemdc.com/',
    pages: ['https://theanthemdc.com/'], parser: 'eventCards', tm: 'The Anthem' },
  { id: 'lincoln', name: 'Lincoln Theatre', area: 'DC', url: 'https://www.thelincolndc.com/',
    pages: ['https://www.thelincolndc.com/'], parser: 'eventListItems', tm: 'Lincoln Theatre' },
  { id: 'atlantis', name: 'The Atlantis', area: 'DC', url: 'https://theatlantis.com/',
    pages: ['https://theatlantis.com/'], parser: 'eventListItems', tm: 'The Atlantis' },
  { id: 'blackcat', name: 'Black Cat', area: 'DC', url: 'https://www.blackcatdc.com/schedule.html',
    pages: ['https://www.blackcatdc.com/schedule.html'], parser: 'blackcat' },
  { id: 'dc9', name: 'DC9', area: 'DC', url: 'https://www.dc9.club/',
    pages: ['https://www.dc9.club/'], parser: 'dc9' },
  { id: 'unionstage', name: 'Union Stage', area: 'DC', url: 'https://www.unionstage.com/',
    pages: ['https://www.unionstage.com/'], parser: 'unionstage', match: 'Union Stage', tm: 'Union Stage' },
  { id: 'pearlstreet', name: 'Pearl Street Warehouse', area: 'DC', url: 'https://www.pearlstreetwarehouse.com/',
    pages: ['https://www.pearlstreetwarehouse.com/'], parser: 'unionstage', match: 'Pearl Street Warehouse' },
  { id: 'songbyrd', name: 'Songbyrd', area: 'DC', url: 'https://songbyrddc.com/events/',
    pages: ['https://songbyrddc.com/events/'], parser: 'songbyrd' },
  { id: 'pieshop', name: 'Pie Shop', area: 'DC', url: 'https://www.pieshopdc.com/shows',
    pages: ['https://www.pieshopdc.com/shows'], parser: 'pieshop' },
  { id: 'comet', name: 'Comet Ping Pong', area: 'DC', url: 'https://www.cometpingpong.com/livemusic',
    pages: ['https://calendar.rediscoverfirebooking.com/cpp-shows/'], parser: 'comet' },
  { id: 'howard', name: 'Howard Theatre', area: 'DC', url: 'https://thehowardtheatre.com/',
    pages: ['https://thehowardtheatre.com/'], parser: 'unionstage', match: 'Howard Theatre', tm: 'The Howard Theatre' },
  { id: 'echostage', name: 'Echostage', area: 'DC', url: 'https://www.echostage.com/all-events/',
    pages: ['https://www.echostage.com/all-events/', 'https://www.echostage.com/all-events/page/2/',
            'https://www.echostage.com/all-events/page/3/', 'https://www.echostage.com/all-events/page/4/'], parser: 'echostage', tm: 'Echostage' },
  // Run by Live Nation; its website refuses automated access.
  { id: 'warner', name: 'Warner Theatre', area: 'DC', url: 'https://www.warnertheatredc.com/',
    pages: [], tm: 'Warner Theatre' },
  { id: 'flash', name: 'Flash', area: 'DC', url: 'https://flashdc.com/',
    pages: ['https://flashdc.com/'] },
  { id: 'capone', name: 'Capital One Arena', area: 'DC', url: 'https://www.capitalonearena.com/events',
    // Its website doesn't say which events are concerts, so only Ticketmaster is used.
    pages: [], tm: 'Capital One Arena', musicOnly: true },
  // The Kennedy Center's and Wolf Trap's websites refuse automated access.
  { id: 'kennedy', name: 'Kennedy Center', area: 'DC', url: 'https://www.kennedy-center.org/whats-on/',
    pages: [], musicOnly: true },
  // Blues Alley's calendar is drawn in the browser by a Wix app, so the page holds no listings.
  { id: 'bluesalley', name: 'Blues Alley', area: 'DC', url: 'https://www.bluesalley.com/events',
    pages: [] },
  { id: 'wolftrap', name: 'Wolf Trap', area: 'VA', url: 'https://www.wolftrap.org/calendar.aspx',
    pages: [], tm: 'Wolf Trap', musicOnly: true },
  { id: 'fillmore', name: 'The Fillmore Silver Spring', area: 'MD', url: 'https://www.fillmoresilverspring.com/shows',
    pages: [], tm: 'The Fillmore Silver Spring' },
  { id: 'merriweather', name: 'Merriweather Post Pavilion', area: 'MD', url: 'https://merriweathermusic.com/',
    pages: ['https://merriweathermusic.com/'], parser: 'eventCards', tm: 'Merriweather Post Pavilion' },
];
