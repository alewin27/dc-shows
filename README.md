# DC Shows

An iPhone home-screen app listing upcoming shows at 21 Washington, D.C.–area
music venues. Every Monday morning a free GitHub job reads each venue's
calendar, records what changed since the week before, and republishes the
app on GitHub Pages.

**Venues:** 9:30 Club, The Anthem, Lincoln Theatre, The Atlantis, Black Cat,
DC9, Union Stage, Pearl Street Warehouse, Songbyrd, Pie Shop, Comet Ping Pong,
Howard Theatre, Echostage, Flash, Capital One Arena (music only), Kennedy
Center (music only), Blues Alley, Warner Theatre, Wolf Trap (VA), The Fillmore Silver Spring
(MD), Merriweather Post Pavilion (MD).

## What the app does

- **Upcoming:** every show, grouped by day, with search and a venue/state filter.
- **New:** shows announced since last week's update.
- **Changes:** time changes, cancellations and postponements, and shows that
  dropped off a venue's calendar.
- **Starred:** shows you've starred. Tap the calendar button on any show to
  add it to your iPhone calendar. Tapping a show opens its ticket page.
- Works offline with the last listings it downloaded.

## Setup (one time, about 10 minutes)

1. Push this folder to a new GitHub repository. It must be **public** for
   free GitHub Pages; the listings are public information anyway.
2. In the repository: **Settings → Pages → Source: GitHub Actions**.
3. Optional but recommended: get a free key at
   <https://developer.ticketmaster.com> and add it under
   **Settings → Secrets and variables → Actions → New repository secret**,
   named `TICKETMASTER_API_KEY`. Ticketmaster-ticketed venues (Capital One
   Arena, Echostage, The Fillmore and others) are then read from its API,
   which is more reliable than reading their websites.
4. **Actions → Weekly update → Run workflow.** When it finishes, the app is at
   `https://<your-username>.github.io/<repository-name>/`.
5. On your iPhone, open that address in **Safari**, tap **Share → Add to
   Home Screen**.

After that it updates itself every Monday. The app checks for new listings
each time you open it.

## If a venue stops updating

Venue websites change. When a venue can't be read, the app keeps its shows
from the last good week and marks it "Not updated" in the Venues screen. If
fewer than half the venues update, the GitHub run fails and GitHub emails
you. Fix a venue by editing its pages in `scraper/venues.js`, or by adding a
custom reader in `scraper/sources/`.

**Probe venue sites** (in the Actions tab) saves every venue page to a
`probe` branch, with a summary of what event data each one contains. Use it
to see why a venue isn't being read.

## Developing

```
npm test          # scraper tests
npm run update    # fetch listings into site/data (needs internet access to the venue sites)
npm run serve     # preview at http://localhost:8080
```
