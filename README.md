# paperlesspaper Integrations

This repository contains a Docker-ready collection of paperlesspaper Open Integrations. Each integration is a small HTML/CSS/JS provider that exposes a manifest, a render page, and optionally a settings page or server-side data route.

The structure is based on the official [paperlesspaper Open Integration overview](https://docs.paperlesspaper.de/open-integration/overview). That documentation defines the core contract this repo follows: a public `config.json`, a deterministic `render.html` surface for screenshot generation, optional `settings.html`, and loading markers that let paperlesspaper wait until async content is ready.

## Quick Start

Install dependencies and start the local provider:

```sh
npm install
npm start
```

The server listens on `http://localhost:3000` by default. Check the health endpoint with:

```sh
curl http://localhost:3000/health
```

## How It Works

Integrations live in `applications/<slug>/`.

| File               | Purpose                                                      |
| ------------------ | ------------------------------------------------------------ |
| `config.json`      | Install manifest consumed by paperlesspaper.                 |
| `render.html`      | Full-screen display surface captured for the ePaper image.   |
| `settings.html`    | Optional custom settings UI embedded by paperlesspaper.      |
| `api/*.js`         | Optional server-side routes exposed at `/<slug>/api/<name>`. |
| `languages/*.json` | Localized labels and descriptions.                           |
| `assets/*`         | Integration-specific PNG icons and static assets.            |

The Express server maps every application folder to predictable URLs:

```txt
/:slug/             -> applications/:slug/render.html
/:slug/render.html  -> applications/:slug/render.html
/:slug/config.json  -> applications/:slug/config.json
/:slug/api/:name    -> applications/:slug/api/:name.js
/assets/*           -> shared helper assets
```

Render pages use shared assets from `@paperlesspaper/openintegration`, copied into `public/` during `npm install` and Docker builds.

API routes accept both `GET` requests and same-origin JSON `POST` requests. Use `POST` for
passwords, client secrets, access tokens, and private capability URLs so those values do not appear
in query strings or routine URL access logs.

### Shared Calendar Integrations

Google Calendar, Churchdesk, Outlook Calendar, Nextcloud Calendar, Apple Calendar, Proton Calendar,
Webcal & iCalendar, and CalDAV Calendar use the same reusable calendar renderer from
`@paperlesspaper/openintegration`. Provider adapters only fetch and normalize events; agenda, day,
three-day, week, and year layouts, civil date ranges, recurrence handling, timezone display, fitting,
and eInk styling remain shared. Individual providers may offer fewer views when their upstream range
is limited.

Common settings include `view`, `locale`, `timeZone`, `dayRange`, `maxEvents`, `highlightToday`,
`highlightScale`, `showLocation`, `fontSize` (75–400%, default 100%), `noPadding`, and `fullWeekdayNames`. Each integration adds only the connection and presentation
options required by its datasource.

#### Calendar designs, images and icons

Google, Apple, Outlook, Nextcloud, Proton, CalDAV and Webcal now offer ten calendar
views: classic and modern agenda, Today & next, day, three days, calendar week,
the next seven days as a list or time grid, and year. Google Calendar also supports
`[icon:…]` shortcodes and automatic image discovery from event descriptions,
public image attachments and linked websites' preview metadata. Icons and images
can be enabled independently.

[![Calendar design overview](docs/screenshots/calendars/overview.png)](docs/screenshots/calendars/README.md)

**[Complete screenshot collection](docs/screenshots/calendars/README.md)** ·
[Interactive gallery](docs/screenshots/calendars/index.html) ·
[Google image sources and settings](applications/google-calendar/README.md#icons-and-images)

The collection contains **224 captures**, each as a browser PNG and a
processed Spectra 6 PNG: all ten views, personal options, icons/images, seven provider catalog
previews and three event-layout concepts. It covers **7.3-inch and 13-inch**
displays in both orientations, with light/dark comparisons for the shared views,
features and concepts. All calendar data and artwork are fictional examples.

| Icon shortcodes | Icons together with event images |
| --- | --- |
| [![Icon shortcodes](docs/screenshots/calendars/features/icons-blue-light-800x480-epd.png)](docs/screenshots/calendars/features/icons-blue-light-1600x1200-epd.png) | [![Icons and event images](docs/screenshots/calendars/features/icons-and-images-blue-light-800x480-epd.png)](docs/screenshots/calendars/features/icons-and-images-blue-light-1600x1200-epd.png) |

**Implementation status:** the calendar views, Google image discovery and icon
shortcodes are implemented. The **event magazine, event programme and event
poster remain separate design prototypes**, not selectable integration views.
They are clearly marked as concepts in the screenshot collection. Private Google
Drive images still require a separate authorized adapter. The production provider deploys updates automatically when a release is merged
into `main`.

| Event magazine · concept | Event programme · concept | Event poster · concept |
| --- | --- | --- |
| [![Event magazine concept](docs/screenshots/calendars/concepts/magazine-blue-light-800x480-epd.png)](docs/screenshots/calendars/concepts/magazine-blue-light-1600x1200-epd.png) | [![Event programme concept](docs/screenshots/calendars/concepts/program-blue-light-800x480-epd.png)](docs/screenshots/calendars/concepts/program-blue-light-1600x1200-epd.png) | [![Event poster concept](docs/screenshots/calendars/concepts/spotlight-blue-light-800x480-epd.png)](docs/screenshots/calendars/concepts/spotlight-blue-light-1600x1200-epd.png) |

#### Minimal day timeline

Select **Day timeline (minimal)** in any of the seven calendar integrations. Inspired by [this minimal calendar design](https://www.reddit.com/r/trmnl/comments/1xhfqqt/clean_minimal_calendar_plugin/), it combines a colored daily timeline, a large next-event time and a due list. Sidebar, time marker and free-gap labels are independently configurable. Use `[todo]` in an event title for deadlines.

[Settings and behavior](applications/google-calendar/README.md#minimal-day-timeline) · [All sizes and themes](docs/screenshots/calendars/README.md)

[![Minimal day timeline](docs/screenshots/calendars/views/day-timeline-blue-light-800x480-epd.png)](docs/screenshots/calendars/views/day-timeline-blue-light-1600x1200-epd.png)

#### Optional personal calendar features

All seven calendar integrations now offer **Day at a glance**, **automatic German/English icon suggestions**, **a personal heading and subtitle**, and **automatic / standard / compact / spacious information density**. Every feature can be controlled separately. Existing `fontSize`, image, location and manual `[icon:…]` options continue to work; explicit icons take priority. Extra features default off and density defaults to the existing standard layout.

The automatic mode reuses shared text fitting and the calendar's resize handling. The day summary uses the loaded events in the configured timezone and shows its update time.

[Settings and behavior](applications/google-calendar/README.md#personal-calendar-options) · [Examples at both sizes and orientations](docs/screenshots/calendars/README.md) · [Interactive gallery](docs/screenshots/calendars/index.html)

![Personal calendar with automatic density](docs/screenshots/calendars/personal/day-at-glance-blue-light-800x480-epd.png)

| Integration | Datasource and access model |
| --- | --- |
| [Google Calendar](applications/google-calendar/README.md) | Uses calendar events supplied by the paperlesspaper host and does not collect Google credentials. |
| [Churchdesk](applications/churchdesk/README.md) | Reads a public ChurchDesk rota by URL or UUID; private organization calendars are not supported. |
| [Outlook Calendar](applications/outlook-calendar/README.md) | Reads one Microsoft 365 work or school mailbox through Microsoft Graph `calendarView`, using an Entra application's client-credentials flow and admin-consented `Calendars.ReadBasic.All`. |
| [Nextcloud Calendar](applications/nextcloud-calendar/README.md) | Reads one private calendar through CalDAV using the instance URL, username, and a dedicated app password, with optional calendar-name or same-origin DAV-path selection. |
| [Apple Calendar](applications/apple-calendar/README.md) | Reads an iCloud calendar's public, read-only `webcal://` or HTTPS subscription feed; Apple Account credentials and private CalDAV are not used. |
| [Proton Calendar](applications/proton-calendar/README.md) | Reads a public **Share with anyone** link, which requires a paid Proton plan; Proton credentials and CalDAV are not used. |
| [Webcal & iCalendar](applications/webcal/README.md) | Reads a public, capability-link, or HTTP Basic-authenticated `webcal://`/HTTP(S) iCalendar feed. |
| [CalDAV Calendar](applications/caldav/README.md) | Reads one exact calendar collection URL with a date-bounded, read-only CalDAV `REPORT` using HTTP Basic authentication. |

JSON `POST` keeps connection values out of request URLs, but it is not a secret vault: the trusted
renderer and server adapter still receive those values, and explicit request-body logging or browser
inspection can expose them. Use a trusted HTTPS deployment, disable request-body logging for these
routes, grant read-only access where possible, and revoke or rotate exposed credentials and sharing
links.

## Baby · Pregnancy and development

[Baby](applications/baby/README.md) is a static, illustrated pregnancy and child-development
calendar in German and English. It separates the estimated due date from the actual birth
date, provides sourced weekly pregnancy content and developmental references through age
five, and supports corrected age for premature babies. Choose drawn or classic 3D images
before and after birth, with more intermediate stages and optional daily knowledge / activity
cards. Content rotates within sourced age bands instead of inventing day-specific milestones.
The labelled pregnancy demo can preview weeks 0–41.

## Bambu Lab · Now Printing

Displays the current or latest cloud print with a model image, estimated finish time,
planned filament and recent print history. Supports German/English and all four display sizes.
Start with the labelled demo, then enter your MakerWorld/Bambu access token and disable demo mode.
Cloud history supplies estimates rather than live printer telemetry; SD-card/LAN-only prints may be absent.

- [Setup, settings and troubleshooting](applications/bambu-lab/README.md)
- [Local preview](http://localhost:3000/bambu-lab/run) (after `npm start`)
- [Install manifest](https://integrations.paperlesspaper.de/bambu-lab/config.json) (after deployment)
- Check: `npm run check:bambu-lab`
- Refresh all eight eInk previews: `npm run screenshots -- --app bambu-lab`

## Available Integrations

The production base URL is:

```txt
https://integrations.paperlesspaper.de
```

For example, the Quote manifest is available at `https://integrations.paperlesspaper.de/quote/config.json`, and its interactive demo is available at `https://integrations.paperlesspaper.de/quote/run`.

For local development, use `http://localhost:3000/<slug>/config.json`.

| Icon                                                                                                       | Integration                                                                         | Demo                                                                          | Manifest URL                                                                             | Description                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="applications/parcel/assets/icon.png" alt="" width="200" height="200"> | [Parcel · Paketübersicht](applications/parcel/README.md) | [run](https://integrations.paperlesspaper.de/parcel/run) | [config](https://integrations.paperlesspaper.de/parcel/config.json) | Active and recent Parcel deliveries, expected dates and actionable status labels. |
| <img src="applications/readwise/assets/icon.png" alt="" width="200" height="200"> | [Readwise](applications/readwise/README.md) | [run](https://integrations.paperlesspaper.de/readwise/run) | [config](https://integrations.paperlesspaper.de/readwise/config.json) | A rotating Daily Review highlight with title, author and personal note. |
| <img src="applications/upcoming-movies/assets/icon.png" alt="" width="200" height="200"> | [Upcoming Movies](applications/upcoming-movies/README.md) | [run](https://integrations.paperlesspaper.de/upcoming-movies/run) | [config](https://integrations.paperlesspaper.de/upcoming-movies/config.json) | TMDB cinema posters, release dates and synopses, migrated from paperlesspaper-apps. |
| <img src="applications/bambu-lab/assets/icon.png" alt="" width="200" height="200"> | [Bambu Lab · Now Printing](applications/bambu-lab/README.md) | [run](https://integrations.paperlesspaper.de/bambu-lab/run) | [config](https://integrations.paperlesspaper.de/bambu-lab/config.json) | Bambu Lab cloud prints with model images, estimated finish time, filament and recent history. |
| <img src="applications/austria-weather-warnings/assets/icon.png" alt="" width="200" height="200"> | [Austria Weather Warnings](applications/austria-weather-warnings/README.md) | [run](https://integrations.paperlesspaper.de/austria-weather-warnings/run) | [config](https://integrations.paperlesspaper.de/austria-weather-warnings/config.json) | Current and upcoming official GeoSphere warnings for one Austrian municipality. |
| <img src="applications/ebike-status/assets/icon.png" alt="" width="200" height="200"> | [E-Bike Status](applications/ebike-status/README.md) | [run](https://integrations.paperlesspaper.de/ebike-status/run) | [config](https://integrations.paperlesspaper.de/ebike-status/config.json) | Battery and ride telemetry from Home Assistant, including Specialized Turbo. |
| <img src="applications/air-quality/assets/icon.png" alt="" width="200" height="200"> | [Air Quality](applications/air-quality/README.md) | [run](https://integrations.paperlesspaper.de/air-quality/run) | [config](https://integrations.paperlesspaper.de/air-quality/config.json) | European air quality, particulate matter and six-hour outlook from Open-Meteo/CAMS. |
| <img src="applications/river-levels/assets/icon.png" alt="" width="200" height="200"> | [River Levels](applications/river-levels/README.md) | [run](https://integrations.paperlesspaper.de/river-levels/run) | [config](https://integrations.paperlesspaper.de/river-levels/config.json) | Current water levels at up to three PEGELONLINE stations. |
| <img src="applications/github-releases/assets/icon.png" alt="" width="200" height="200"> | [GitHub Releases](applications/github-releases/README.md) | [run](https://integrations.paperlesspaper.de/github-releases/run) | [config](https://integrations.paperlesspaper.de/github-releases/config.json) | Newest published releases for up to four GitHub repositories. |
| <img src="applications/paperless-ngx-inbox/assets/icon.png" alt="" width="200" height="200"> | [Paperless-ngx Documents](applications/paperless-ngx-inbox/README.md) | [run](https://integrations.paperlesspaper.de/paperless-ngx-inbox/run) | [config](https://integrations.paperlesspaper.de/paperless-ngx-inbox/config.json) | Document counts and recent additions from a Paperless-ngx instance. |
| <img src="applications/fuel-prices/assets/icon.png" alt="" width="200" height="200"> | [Fuel Prices](applications/fuel-prices/README.md) | [run](https://integrations.paperlesspaper.de/fuel-prices/run) | [config](https://integrations.paperlesspaper.de/fuel-prices/config.json) | Nearby fuel prices from Tankerkönig. |
| <img src="applications/home-assistant-sensors/assets/icon.png" alt="" width="200" height="200"> | [Home Assistant Sensors](applications/home-assistant-sensors/README.md) | [run](https://integrations.paperlesspaper.de/home-assistant-sensors/run) | [config](https://integrations.paperlesspaper.de/home-assistant-sensors/config.json) | Selected Home Assistant sensor and binary sensor states. |
| <img src="applications/home-energy/assets/icon.png" alt="" width="200" height="200"> | [Home Energy](applications/home-energy/README.md) | [run](https://integrations.paperlesspaper.de/home-energy/run) | [config](https://integrations.paperlesspaper.de/home-energy/config.json) | Solar, consumption, yield and battery values from Home Assistant. |
| <img src="applications/mealie/assets/icon.png" alt="" width="200" height="200"> | [Mealie Meal Plan](applications/mealie/README.md) | [run](https://integrations.paperlesspaper.de/mealie/run) | [config](https://integrations.paperlesspaper.de/mealie/config.json) | Read-only Mealie meal plans in the shared calendar layouts. |
| <img src="applications/rocket-launches/assets/icon.png" alt="" width="200" height="200"> | [Rocket Launches](applications/rocket-launches/README.md) | [run](https://integrations.paperlesspaper.de/rocket-launches/run) | [config](https://integrations.paperlesspaper.de/rocket-launches/config.json) | Upcoming launches and schedule status from Launch Library 2. |
| <img src="applications/rss-news/assets/icon.png" alt="" width="200" height="200"> | [RSS News](applications/rss-news/README.md) | [run](https://integrations.paperlesspaper.de/rss-news/run) | [config](https://integrations.paperlesspaper.de/rss-news/config.json) | Headlines from up to four RSS or Atom feeds. |
| <img src="applications/planday/assets/icon.png" alt="" width="200" height="200"> | [Planday Dienstplan](applications/planday/README.md) | [run](https://integrations.paperlesspaper.de/planday/run) | [config](https://integrations.paperlesspaper.de/planday/config.json) | Staff shifts with employee names and times in the ten shared calendar layouts. |
| <img src="applications/school-timetable/assets/icon.png" alt="" width="200" height="200"> | [School Timetable](applications/school-timetable/README.md) | [run](https://integrations.paperlesspaper.de/school-timetable/run) | [config](https://integrations.paperlesspaper.de/school-timetable/config.json) | Manually maintained lessons in the shared calendar layouts. |
| <img src="applications/seasonal-produce/assets/icon.png" alt="" width="200" height="200"> | [Seasonal Produce](applications/seasonal-produce/README.md) | [run](https://integrations.paperlesspaper.de/seasonal-produce/run) | [config](https://integrations.paperlesspaper.de/seasonal-produce/config.json) | Seasonal German produce, with fresh harvest and storage distinguished. |
| <img src="applications/umami-stats/assets/icon.png" alt="" width="200" height="200"> | [Umami Stats](applications/umami-stats/README.md) | [run](https://integrations.paperlesspaper.de/umami-stats/run) | [config](https://integrations.paperlesspaper.de/umami-stats/config.json) | Visitors, pageviews, visits and a daily visitors chart from Umami. |
| <img src="applications/airtable/assets/icon.png" alt="" width="200" height="200">                          | [Airtable](applications/airtable/README.md)                                         | [run](https://integrations.paperlesspaper.de/airtable/run)                    | [config](https://integrations.paperlesspaper.de/airtable/config.json)                    | Shows one or more Airtable tables as compact eInk-friendly data views.                                                                         |
| <img src="applications/apple-calendar/assets/icon.png" alt="" width="200" height="200">                 | [Apple Calendar](applications/apple-calendar/README.md)                             | [run](https://integrations.paperlesspaper.de/apple-calendar/run)              | [config](https://integrations.paperlesspaper.de/apple-calendar/config.json)              | Shows events from a public, read-only iCloud Calendar subscription.                                                                            |
| <img src="applications/apple-photos-gallery/assets/icon.png" alt="" width="200" height="200">              | [Apple Photos Gallery](applications/apple-photos-gallery/README.md)                 | [run](https://integrations.paperlesspaper.de/apple-photos-gallery/run)        | [config](https://integrations.paperlesspaper.de/apple-photos-gallery/config.json)        | Shows a random or numbered image from a public iCloud shared album.                                                                            |
| <img src="applications/astronauts/assets/icon.png" alt="" width="200" height="200">                        | [Astronauts](applications/astronauts/README.md)                                     | [run](https://integrations.paperlesspaper.de/astronauts/run)                  | [config](https://integrations.paperlesspaper.de/astronauts/config.json)                  | Shows the current people in space, grouped by spacecraft or station.                                                                           |
| <img src="applications/bible-verses/assets/icon.png" alt="" width="200" height="200">                      | [Bible Verses](applications/bible-verses/README.md)                                 | [run](https://integrations.paperlesspaper.de/bible-verses/run)                | [config](https://integrations.paperlesspaper.de/bible-verses/config.json)                | Shows a random Bible verse or a curated verse of the day.                                                                                      |
| <img src="applications/bike-commute-card/assets/icon.png" alt="" width="200" height="200">                 | [Bike Commute Card](applications/bike-commute-card/README.md)                       | [run](https://integrations.paperlesspaper.de/bike-commute-card/run)           | [config](https://integrations.paperlesspaper.de/bike-commute-card/config.json)           | Shows rain window, wind, route status, and air quality for a bike commute.                                                                     |
| <img src="applications/bird-of-the-day/assets/icon.png" alt="" width="200" height="200">                   | [Bird of the Day](applications/bird-of-the-day/README.md)                           | [run](https://integrations.paperlesspaper.de/bird-of-the-day/run)             | [config](https://integrations.paperlesspaper.de/bird-of-the-day/config.json)             | Shows one deterministic daily bird with clean side-profile artwork and compact Wikipedia-sourced facts.                                        |
| <img src="applications/caldav/assets/icon.png" alt="" width="200" height="200">                           | [CalDAV Calendar](applications/caldav/README.md)                                    | [run](https://integrations.paperlesspaper.de/caldav/run)                      | [config](https://integrations.paperlesspaper.de/caldav/config.json)                      | Shows one calendar collection through authenticated, read-only CalDAV requests.                                                               |
| <img src="applications/chore-wheel/assets/icon.png" alt="" width="200" height="200">                       | [Chore Wheel](applications/chore-wheel/README.md)                                   | [run](https://integrations.paperlesspaper.de/chore-wheel/run)                 | [config](https://integrations.paperlesspaper.de/chore-wheel/config.json)                 | Shows a rotating household chore wheel that assigns chores to members deterministically by day or week.                                        |
| <img src="applications/churchdesk/assets/icon.png" alt="" width="200" height="200">                        | [Churchdesk](applications/churchdesk/README.md)                                     | [run](https://integrations.paperlesspaper.de/churchdesk/run)                  | [config](https://integrations.paperlesspaper.de/churchdesk/config.json)                  | Shows services and rota assignments from a public ChurchDesk rota.                                                                             |
| <img src="applications/constellations-in-the-sky/assets/icon.png" alt="" width="200" height="200">         | [Constellations in the Sky](applications/constellations-in-the-sky/README.md)       | [run](https://integrations.paperlesspaper.de/constellations-in-the-sky/run)   | [config](https://integrations.paperlesspaper.de/constellations-in-the-sky/config.json)   | Shows a seasonal constellation sky map with highlighted star patterns and labels.                                                              |
| <img src="applications/countdown-card/assets/icon.png" alt="" width="200" height="200">                    | [Countdown Card](applications/countdown-card/README.md)                             | [run](https://integrations.paperlesspaper.de/countdown-card/run)              | [config](https://integrations.paperlesspaper.de/countdown-card/config.json)              | Shows a configurable countdown or count-up with days, time, and optional progress.                                                             |
| <img src="applications/country-of-the-day/assets/icon.png" alt="" width="200" height="200">                | [Country of the Day](applications/country-of-the-day/README.md)                     | [run](https://integrations.paperlesspaper.de/country-of-the-day/run)          | [config](https://integrations.paperlesspaper.de/country-of-the-day/config.json)          | Shows one deterministic daily country with a flag, capital, region, area, languages, currency, and compact map-friendly facts.                 |
| <img src="applications/daily-buddhism-wisdom/assets/icon.png" alt="" width="200" height="200">             | [Daily Buddhism Wisdom](applications/daily-buddhism-wisdom/README.md)               | [run](https://integrations.paperlesspaper.de/daily-buddhism-wisdom/run)       | [config](https://integrations.paperlesspaper.de/daily-buddhism-wisdom/config.json)       | Shows a daily Buddhist wisdom quote from Buddha API.                                                                                           |
| <img src="applications/day-calendar/assets/icon.png" alt="" width="200" height="200">                      | [Day Calendar](applications/day-calendar/README.md)                                 | [run](https://integrations.paperlesspaper.de/day-calendar/run)                | [config](https://integrations.paperlesspaper.de/day-calendar/config.json)                | Shows the current day with optional demotivational quotes or funny facts from the paperlesspaper DayCalendar app.                              |
| <img src="applications/deutsche-bahn-abfahrten/assets/icon.png" alt="" width="200" height="200">           | [Deutsche Bahn Abfahrten](applications/deutsche-bahn-abfahrten/README.md)           | [run](https://integrations.paperlesspaper.de/deutsche-bahn-abfahrten/run)     | [config](https://integrations.paperlesspaper.de/deutsche-bahn-abfahrten/config.json)     | Shows a compact station-board view of upcoming realtime departures for a Deutsche Bahn station.                                                |
| <img src="applications/sbb-abfahrten/assets/icon.png" alt="" width="200" height="200"> | [SBB Abfahrten](applications/sbb-abfahrten/README.md) | [run](https://integrations.paperlesspaper.de/sbb-abfahrten/run) | [config](https://integrations.paperlesspaper.de/sbb-abfahrten/config.json) | Swiss departures with available delay forecasts, platform changes and station, destination and line filters. |
| <img src="applications/dinosaur-of-the-day/assets/icon.png" alt="" width="200" height="200">               | [Dinosaur of the Day](applications/dinosaur-of-the-day/README.md)                   | [run](https://integrations.paperlesspaper.de/dinosaur-of-the-day/run)         | [config](https://integrations.paperlesspaper.de/dinosaur-of-the-day/config.json)         | Shows one deterministic daily dinosaur with display-friendly silhouette artwork and compact Wikipedia-sourced facts.                           |
| <img src="applications/duden-wort-des-tages/assets/icon.png" alt="" width="200" height="200">              | [Duden Wort des Tages](applications/duden-wort-des-tages/README.md)                 | [run](https://integrations.paperlesspaper.de/duden-wort-des-tages/run)        | [config](https://integrations.paperlesspaper.de/duden-wort-des-tages/config.json)        | Shows Duden's German word of the day with meaning, usage, origin, type, and frequency.                                                         |
| <img src="applications/dwd-pollenflug/assets/icon.png" alt="" width="200" height="200">                    | [DWD Pollenflug](applications/dwd-pollenflug/README.md)                             | [run](https://integrations.paperlesspaper.de/dwd-pollenflug/run)              | [config](https://integrations.paperlesspaper.de/dwd-pollenflug/config.json)              | Shows current DWD pollen forecasts for a German forecast region.                                                                               |
| <img src="applications/finance-snapshot/assets/icon.png" alt="" width="200" height="200">                  | [Finance Snapshot](applications/finance-snapshot/README.md)                         | [run](https://integrations.paperlesspaper.de/finance-snapshot/run)            | [config](https://integrations.paperlesspaper.de/finance-snapshot/config.json)            | Shows a compact market dashboard with commodities, crypto, currencies, energy, indices, ETFs, stocks, and trend markers.                       |
| <img src="applications/fish-of-the-day/assets/icon.png" alt="" width="200" height="200">                   | [Fish of the Day](applications/fish-of-the-day/README.md)                           | [run](https://integrations.paperlesspaper.de/fish-of-the-day/run)             | [config](https://integrations.paperlesspaper.de/fish-of-the-day/config.json)             | Shows one deterministic daily prehistoric fish with generated CAD-like side-profile artwork and compact Wikipedia-sourced fossil facts.        |
| <img src="applications/formula-1-races/assets/icon.png" alt="" width="200" height="200">                   | [Formula 1 Races](applications/formula-1-races/README.md)                           | [run](https://integrations.paperlesspaper.de/formula-1-races/run)             | [config](https://integrations.paperlesspaper.de/formula-1-races/config.json)             | Shows the upcoming Formula 1 Grand Prix with circuit details, date, session times, and a track image.                                          |
| <img src="applications/google-calendar/assets/icon.png" alt="" width="200" height="200">                   | [Google Calendar](applications/google-calendar/README.md)                           | [run](https://integrations.paperlesspaper.de/google-calendar/run)             | [config](https://integrations.paperlesspaper.de/google-calendar/config.json)             | Displays Google Calendar events supplied by the paperlesspaper host.                                                                            |
| <img src="applications/google-drive-slideshow/assets/icon.png" alt="" width="200" height="200">              | [Google Drive Slideshow](applications/google-drive-slideshow/README.md)               | [run](https://integrations.paperlesspaper.de/google-drive-slideshow/run)      | [config](https://integrations.paperlesspaper.de/google-drive-slideshow/config.json)      | Cycles through a public or private Google Drive folder on a fixed schedule.                                                                    |
| <img src="applications/google-sheet-table/assets/icon.png" alt="" width="200" height="200">                | [Google Sheet Table](applications/google-sheet-table/README.md)                     | [run](https://integrations.paperlesspaper.de/google-sheet-table/run)          | [config](https://integrations.paperlesspaper.de/google-sheet-table/config.json)          | Shows matching rows from a public Google Sheet as a compact Date, Name, and Group table.                                                       |
| <img src="applications/guest-mode-card/assets/icon.png" alt="" width="200" height="200">                   | [Guest Mode Card](applications/guest-mode-card/README.md)                           | [run](https://integrations.paperlesspaper.de/guest-mode-card/run)             | [config](https://integrations.paperlesspaper.de/guest-mode-card/config.json)             | Shows a guest-ready welcome card with scannable Wi-Fi QR, checkout time, house rules, nearby picks, smart-home hints, and emergency contact.   |
| <img src="applications/human-rights/assets/icon.png" alt="" width="200" height="200">                     | [Human Rights — Article of the Day](applications/human-rights/README.md)             | [run](https://integrations.paperlesspaper.de/human-rights/run)                | [config](https://integrations.paperlesspaper.de/human-rights/config.json)                | Shows one deterministic daily article from the Universal Declaration of Human Rights in English or German, with optional article pinning.     |
| <img src="applications/immich-photos/assets/icon.png" alt="" width="200" height="200">                     | [Immich Photos](applications/immich-photos/README.md)                               | [run](https://integrations.paperlesspaper.de/immich-photos/run)               | [config](https://integrations.paperlesspaper.de/immich-photos/config.json)               | Shows random, newest, oldest, or daily photos from Immich.                                                                                     |
| <img src="applications/islamic-prayer-times/assets/icon.png" alt="" width="200" height="200">              | [Islamic Prayer Times](applications/islamic-prayer-times/README.md)                 | [run](https://integrations.paperlesspaper.de/islamic-prayer-times/run)        | [config](https://integrations.paperlesspaper.de/islamic-prayer-times/config.json)        | Shows location-based Islamic prayer times with calculation methods, next-prayer countdown, optional iqamah timing, and Hijri date.             |
| <img src="applications/jewish-date/assets/icon.png?v=20260704" alt="" width="200" height="200">            | [Jewish Date](applications/jewish-date/README.md)                                   | [run](https://integrations.paperlesspaper.de/jewish-date/run)                 | [config](https://integrations.paperlesspaper.de/jewish-date/config.json)                 | Shows the current Jewish/Hebrew calendar date with Hebrew typography, transliteration, and compact daily details.                              |
| <img src="applications/kids-fact-card/assets/icon.png" alt="" width="200" height="200">                    | [Kids Fact Card](applications/kids-fact-card/README.md)                             | [run](https://integrations.paperlesspaper.de/kids-fact-card/run)              | [config](https://integrations.paperlesspaper.de/kids-fact-card/config.json)              | Displays a kid-friendly dinosaur, space, or animal fact with a deterministic daily thinking prompt.                                            |
| <img src="applications/language-learning/assets/icon.png" alt="" width="200" height="200">                 | [Language Learning](applications/language-learning/README.md)                       | [run](https://integrations.paperlesspaper.de/language-learning/run)           | [config](https://integrations.paperlesspaper.de/language-learning/config.json)           | Shows a deterministic foreign-language word of the day with pronunciation, translation, example, and a small practice prompt.                  |
| <img src="applications/losung/assets/icon.png" alt="" width="200" height="200">                            | [Losung](applications/losung/README.md)                                             | [run](https://integrations.paperlesspaper.de/losung/run)                      | [config](https://integrations.paperlesspaper.de/losung/config.json)                      | Shows the daily Losung and Lehrtext Bible readings from losungen.de.                                                                           |
| <img src="applications/mastodon/assets/icon.png" alt="" width="200" height="200">                          | [Mastodon](applications/mastodon/README.md)                                         | [run](https://integrations.paperlesspaper.de/mastodon/run)                    | [config](https://integrations.paperlesspaper.de/mastodon/config.json)                    | Shows Mastodon timelines, hashtag streams, and profile feeds as compact eInk-friendly social cards.                                            |
| <img src="applications/meal-plan-calendar/assets/icon.png" alt="" width="200" height="200">                | [Meal Plan Calendar](applications/meal-plan-calendar/README.md)                     | [run](https://integrations.paperlesspaper.de/meal-plan-calendar/run)          | [config](https://integrations.paperlesspaper.de/meal-plan-calendar/config.json)          | Shows a family meal plan from a shared iCloud calendar with breakfast, lunch and dinner per day.                                             |
| <img src="applications/memo-medication-times/assets/icon.png" alt="" width="200" height="200">             | [Memo Medication Times](applications/memo-medication-times/README.md)               | [run](https://integrations.paperlesspaper.de/memo-medication-times/run)       | [config](https://integrations.paperlesspaper.de/memo-medication-times/config.json)       | Shows ANABOX smart medication intake times with medication colors, date header, last update, and a full-screen reminder during intake windows. |
| <img src="applications/climate-stripes/assets/icon.png" alt="" width="200" height="200"> | [Climate Stripes](applications/climate-stripes/README.md) | [run](https://integrations.paperlesspaper.de/climate-stripes/run) | [config](https://integrations.paperlesspaper.de/climate-stripes/config.json) | Original warming stripes and temperature bars for countries and cities. |
| <img src="applications/moon-phase/assets/icon.png" alt="" width="200" height="200">                        | [Moon Phase](applications/moon-phase/README.md)                                     | [run](https://integrations.paperlesspaper.de/moon-phase/run)                  | [config](https://integrations.paperlesspaper.de/moon-phase/config.json)                  | Shows the moon phase for a chosen date, with illumination, moon age, hemisphere, and an optional next major phase estimate.                    |
| <img src="applications/newsstand/assets/icon.png" alt="" width="200" height="200">                         | [Newsstand](applications/newsstand/README.md)                                       | [run](https://integrations.paperlesspaper.de/newsstand/run)                   | [config](https://integrations.paperlesspaper.de/newsstand/config.json)                   | Shows a fresh newspaper front page from Riley Walz's Papers archive.                                                                           |
| <img src="applications/nextcloud-calendar/assets/icon.png" alt="" width="200" height="200">             | [Nextcloud Calendar](applications/nextcloud-calendar/README.md)                     | [run](https://integrations.paperlesspaper.de/nextcloud-calendar/run)          | [config](https://integrations.paperlesspaper.de/nextcloud-calendar/config.json)          | Shows events from a private Nextcloud calendar through read-only CalDAV requests.                                                              |
| <img src="applications/nextcloud-photos/assets/icon.png" alt="" width="200" height="200">                  | [Nextcloud Photos](applications/nextcloud-photos/README.md)                         | [run](https://integrations.paperlesspaper.de/nextcloud-photos/run)            | [config](https://integrations.paperlesspaper.de/nextcloud-photos/config.json)            | Shows a daily, random, dated, or numbered photo from a private Nextcloud Photos album.                                                         |
| <img src="applications/nfl-scoreboard/assets/icon.png" alt="NFL Scoreboard icon" width="200" height="200"> | [NFL Scoreboard](applications/nfl-scoreboard/README.md)                             | [run](https://integrations.paperlesspaper.de/nfl-scoreboard/run)              | [config](https://integrations.paperlesspaper.de/nfl-scoreboard/config.json)              | Shows NFL scores, fixtures, live status, favorite-team highlights, and league leaders from ESPN.                                               |
| <img src="applications/opening-hours/assets/icon.png" alt="" width="200" height="200">                     | [Opening Hours](applications/opening-hours/README.md)                               | [run](https://integrations.paperlesspaper.de/opening-hours/run)               | [config](https://integrations.paperlesspaper.de/opening-hours/config.json)               | Shows current opening status, today's hours, and the weekly schedule for a place.                                                              |
| <img src="applications/outlook-calendar/assets/icon.png" alt="" width="200" height="200">               | [Outlook Calendar](applications/outlook-calendar/README.md)                         | [run](https://integrations.paperlesspaper.de/outlook-calendar/run)            | [config](https://integrations.paperlesspaper.de/outlook-calendar/config.json)            | Shows one Microsoft 365 work or school calendar through Microsoft Graph.                                                                        |
| <img src="applications/proton-calendar/assets/icon.png" alt="" width="200" height="200">                | [Proton Calendar](applications/proton-calendar/README.md)                           | [run](https://integrations.paperlesspaper.de/proton-calendar/run)             | [config](https://integrations.paperlesspaper.de/proton-calendar/config.json)             | Shows events from a read-only Proton Calendar sharing link.                                                                                     |
| <img src="applications/quote/assets/icon.png" alt="" width="200" height="200">                             | [Quote](applications/quote/README.md)                                               | [run](https://integrations.paperlesspaper.de/quote/run)                       | [config](https://integrations.paperlesspaper.de/quote/config.json)                       | Shows a deterministic daily quote.                                                                                                             |
| <img src="applications/simple-calendar/assets/icon.png" alt="" width="200" height="200">                   | [Simple Calendar](applications/simple-calendar/README.md)                           | [run](https://integrations.paperlesspaper.de/simple-calendar/run)             | [config](https://integrations.paperlesspaper.de/simple-calendar/config.json)             | Shows a configurable monthly calendar inspired by the TRMNL Simple Calendar recipe.                                                            |
| <img src="applications/simple-text/assets/icon.png" alt="" width="200" height="200">                       | [Simple Text](applications/simple-text/README.md)                                   | [run](https://integrations.paperlesspaper.de/simple-text/run)                 | [config](https://integrations.paperlesspaper.de/simple-text/config.json)                 | Displays configurable plain text or markdown notes with typography, alignment, and framing controls.                                           |
| <img src="applications/soccer-standings/assets/icon.png" alt="" width="200" height="200">                  | [Soccer Standings](applications/soccer-standings/README.md)                         | [run](https://integrations.paperlesspaper.de/soccer-standings/run)            | [config](https://integrations.paperlesspaper.de/soccer-standings/config.json)            | Shows European soccer league standings with favorite-team focus, crest-style markers, compact table rows, and an optional markdown note.       |
| <img src="applications/spacecraft-of-the-day/assets/icon.png" alt="" width="200" height="200">             | [Spacecraft of the Day](applications/spacecraft-of-the-day/README.md)               | [run](https://integrations.paperlesspaper.de/spacecraft-of-the-day/run)       | [config](https://integrations.paperlesspaper.de/spacecraft-of-the-day/config.json)       | Shows one deterministic daily spacecraft with centered portrait artwork and compact mission facts.                                             |
| <img src="applications/the-onion-editorial-cartoon/assets/icon.png" alt="" width="200" height="200">       | [The Onion - Editorial Cartoon](applications/the-onion-editorial-cartoon/README.md) | [run](https://integrations.paperlesspaper.de/the-onion-editorial-cartoon/run) | [config](https://integrations.paperlesspaper.de/the-onion-editorial-cartoon/config.json) | Shows a recent editorial cartoon from The Onion's Cartoons section.                                                                            |
| <img src="applications/todoist/assets/icon.png" alt="" width="200" height="200">                          | [Todoist](applications/todoist/README.md)                                           | [run](https://integrations.paperlesspaper.de/todoist/run)                    | [config](https://integrations.paperlesspaper.de/todoist/config.json)                    | Shows Todoist tasks for today, the next seven days, a project, or a custom filter.                                                              |
| <img src="applications/tour-de-france/assets/icon.png" alt="" width="200" height="200">                    | [Tour de France](applications/tour-de-france/README.md)                             | [run](https://integrations.paperlesspaper.de/tour-de-france/run)              | [config](https://integrations.paperlesspaper.de/tour-de-france/config.json)              | Shows the current, next, or selected Tour de France 2026 stage with route details, profile imagery, and best-effort official ranking data.     |
| <img src="applications/train-of-the-day/assets/icon.png" alt="" width="200" height="200">                  | [Train of the Day](applications/train-of-the-day/README.md)                         | [run](https://integrations.paperlesspaper.de/train-of-the-day/run)            | [config](https://integrations.paperlesspaper.de/train-of-the-day/config.json)            | Shows one deterministic daily train with first-car artwork and compact facts, focused mostly on European trains.                               |
| <img src="applications/historical-maps/assets/icon.png" alt="" width="200" height="200"> | [Historical Maps](applications/historical-maps/README.md) | [run](https://integrations.paperlesspaper.de/historical-maps/run) | [config](https://integrations.paperlesspaper.de/historical-maps/config.json) | Five historical colour maps with daily rotation, visible source credits and full-sheet or detail views. Inspired by thefinkus/trmnl-maps; Library of Congress scans. |
| <img src="applications/travel-map/assets/icon.png" alt="" width="200" height="200">                        | [Travel Map](applications/travel-map/README.md)                                     | [run](https://integrations.paperlesspaper.de/travel-map/run)                  | [config](https://integrations.paperlesspaper.de/travel-map/config.json)                  | Shows a personal visited map for countries, US states, or German Bundesländer with year-based coloring.                                        |
| <img src="applications/traffic-sign-of-the-day/assets/icon.png" alt="Vorfahrt-gewähren-Schild" width="200" height="200"> | [Verkehrsschild des Tages](applications/traffic-sign-of-the-day/README.md) | [run](https://integrations.paperlesspaper.de/traffic-sign-of-the-day/run) | [config](https://integrations.paperlesspaper.de/traffic-sign-of-the-day/config.json) | 150 deutsche Verkehrszeichen mit täglichem Wechsel, Bedeutung, Verhaltensregeln und Hinweisen; gemeinsames Layout wie Zug und Baum des Tages. |
| <img src="applications/tree-of-the-day/assets/icon.png" alt="" width="200" height="200">                   | [Tree of the Day](applications/tree-of-the-day/README.md)                           | [run](https://integrations.paperlesspaper.de/tree-of-the-day/run)             | [config](https://integrations.paperlesspaper.de/tree-of-the-day/config.json)             | Shows one deterministic daily tree with generated botanical artwork and compact Wikipedia-sourced facts.                                       |
| <img src="applications/uptime-kuma-monitor/assets/icon.png" alt="" width="200" height="200">               | [Uptime Kuma Monitor](applications/uptime-kuma-monitor/README.md)                   | [run](https://integrations.paperlesspaper.de/uptime-kuma-monitor/run)         | [config](https://integrations.paperlesspaper.de/uptime-kuma-monitor/config.json)         | Shows public Uptime Kuma status pages with monitor states, 24-hour uptime, heartbeat history, incidents, and maintenance windows.              |
| <img src="applications/vocabulary/assets/icon.png" alt="" width="200" height="200">                       | [Vocabulary](applications/vocabulary/README.md)                                     | [run](https://integrations.paperlesspaper.de/vocabulary/run)                  | [config](https://integrations.paperlesspaper.de/vocabulary/config.json)                  | Shows a new word each day with pronunciation, meaning, example usage, related words, and a reflection prompt.                                  |
| <img src="applications/waste-collection-schedule/assets/icon.png" alt="" width="200" height="200">         | [Waste Collection Schedule](applications/waste-collection-schedule/README.md)       | [run](https://integrations.paperlesspaper.de/waste-collection-schedule/run)   | [config](https://integrations.paperlesspaper.de/waste-collection-schedule/config.json)   | Shows upcoming waste collection dates from an ICS/iCal feed or manual recurring schedules.                                                     |
| <img src="applications/weather/assets/icon.png" alt="" width="200" height="200">                           | [Weather](applications/weather/README.md)                                           | [run](https://integrations.paperlesspaper.de/weather/run)                     | [config](https://integrations.paperlesspaper.de/weather/config.json)                     | Shows current weather and a three-day forecast from Open-Meteo.                                                                                |
| <img src="applications/webcal/assets/icon.png" alt="" width="200" height="200">                           | [Webcal & iCalendar](applications/webcal/README.md)                                 | [run](https://integrations.paperlesspaper.de/webcal/run)                      | [config](https://integrations.paperlesspaper.de/webcal/config.json)                      | Shows events from a Webcal subscription or an HTTP(S) iCalendar feed URL.                                                                      |
| <img src="applications/wikipedia/assets/icon.png" alt="" width="200" height="200"> | [Wikipedia](applications/wikipedia/README.md) | [run](https://integrations.paperlesspaper.de/wikipedia/run) | [config](https://integrations.paperlesspaper.de/wikipedia/config.json) | Featured articles, historical events and most-viewed articles with daily changes and seven-day trends in ten editions. |
| <img src="applications/world-cup-2026/assets/icon.png" alt="" width="200" height="200">                    | [World Cup 2026](applications/world-cup-2026/README.md)                             | [run](https://integrations.paperlesspaper.de/world-cup-2026/run)              | [config](https://integrations.paperlesspaper.de/world-cup-2026/config.json)              | Shows World Cup 2026 fixtures, latest results, and the favorite-team group table in an eInk-friendly tournament dashboard.                     |
| <img src="applications/your-life-in-weeks/assets/icon.png" alt="" width="200" height="200">                | [Your Life in Weeks](applications/your-life-in-weeks/README.md)                     | [run](https://integrations.paperlesspaper.de/your-life-in-weeks/run)          | [config](https://integrations.paperlesspaper.de/your-life-in-weeks/config.json)          | Shows a week-by-week lifetime grid from a configurable birth date, with age, progress, and current-week markers.                               |
| <img src="applications/xkcd/assets/icon.png" alt="" width="200" height="200">                              | [XKCD](applications/xkcd/README.md)                                                 | [run](https://integrations.paperlesspaper.de/xkcd/run)                        | [config](https://integrations.paperlesspaper.de/xkcd/config.json)                        | Shows the latest, random, or offset XKCD comic.                                                                                                |

## Dashboard integrations

The new daily-use integrations cover fuel prices, seasonal produce, school timetables,
Mealie meal plans, RSS news, rocket launches, Umami analytics, Austrian weather warnings,
Home Assistant sensors, home energy and e-bike status. Additional integrations cover
air quality, river levels, GitHub releases and Paperless-ngx documents. They use purposeful Spectra 6
color accents, German/English UI, and both display orientations.

See [setup, network configuration and validation](docs/dashboard-integrations.md),
[guideline feedback](docs/integration-guideline-feedback.md), and
[icon generation prompts](docs/integration-icon-prompts.md). The existing Day Calendar's
`season-daylight` mode now adds a seven-day daylight delta chart using SunCalc.

## Development

Use the render URL while building an integration:

```txt
http://localhost:3000/<slug>/
```

Use the manifest URL when installing it in paperlesspaper:

```txt
http://localhost:3000/<slug>/config.json
```

Open Integrations should render within `100vw` by `100vh`, avoid browser-only chrome, and keep layout stable for predictable screenshots. If an integration fetches data, create the loading marker immediately and only mark the page loaded once content is ready:

```html
<div id="website-has-loading-element"></div>
<div id="website-has-loaded">ready</div>
```

## OpenIntegration CLI

This repo installs `@paperlesspaper/openintegration` from `vendor/openintegration`, so after `npm install` the CLI can be run with `npx paperlesspaper-openintegration`.

Create a starter integration:

```sh
npx paperlesspaper-openintegration scaffold ./applications/example --name "Example"
```

By default the scaffold includes `api/data.js`. Add `--no-api` for a static-only integration, or `--force` to overwrite existing scaffold files. The aliases `init` and `create` behave the same as `scaffold`.

Validate an integration:

```sh
npx paperlesspaper-openintegration check ./applications/example/config.json
```

Use `--json` when another script needs machine-readable validation output.

Run the local paperlesspaper host simulator:

```sh
npx paperlesspaper-openintegration dev ./applications/example/config.json
```

The preview opens at `http://127.0.0.1:4300/__paperless/preview` by default. It serves the integration folder, sends the `INIT` payload, renders manifest settings, supports live reload, and includes local render buttons. Useful options are `--host`, `--port`, `--settings '{"title":"Demo"}'`, `--language`, `--orientation`, `--frame-kind`, `--color`, and `--no-watch`.

Render a PNG through local Chrome/Puppeteer and the production-like `epdoptimize` path:

```sh
npx paperlesspaper-openintegration render ./applications/example/config.json --viewport 800x480 --output /tmp/example-landscape.png
npx paperlesspaper-openintegration render ./applications/example/config.json --viewport 480x800 --output /tmp/example-portrait.png
```

`render` defaults to an `800x480` viewport and writes to `render-output/<integration-name>-<viewport>.png` when `--output` is omitted. Add `--raw` to write the unoptimized Puppeteer screenshot, or `--epd-output device` / `--epd-output both` to write device-palette output instead of, or alongside, the default dithered PNG. If Chrome is not in the default location, pass `--chrome-bin <path>` or set `CHROME_BIN` / `PUPPETEER_EXECUTABLE_PATH`.

Recommended loop for a new or changed integration:

```sh
npx paperlesspaper-openintegration check ./applications/example/config.json
npx paperlesspaper-openintegration render ./applications/example/config.json --viewport 800x480 --output /tmp/example-landscape.png
npx paperlesspaper-openintegration render ./applications/example/config.json --viewport 480x800 --output /tmp/example-portrait.png
npx paperlesspaper-openintegration dev ./applications/example/config.json
```

## Screenshots

Regenerate local variant screenshots and update `configVariants` in application manifests:

```sh
npm run screenshots
```

Useful filters while iterating:

```sh
npm run screenshots -- --config-only
npm run screenshots -- --app weather --resolution 800x480
```

Temporary render output under `output/` is ignored by git. Catalog previews in
`applications/*/screenshots/` are versioned alongside their manifests.

Regenerate the complete calendar comparison, including icons, image sources,
event-layout concepts and all seven providers' catalog previews:

```sh
node scripts/render-calendar-screenshots.mjs
node scripts/build-calendar-screenshot-gallery.mjs
```

The permanent comparison images and gallery live in
[`docs/screenshots/calendars/`](docs/screenshots/calendars/README.md), outside the
ignored temporary output directory. See that README for fixture and validation details.

## Docker

Build and run the container directly:

```sh
npm run docker:build
npm run docker:run
```

Or use Docker Compose:

```sh
docker compose up --build
```

## Hosting

When hosting this provider for real devices, expose it over HTTPS and make sure paperlesspaper can fetch each integration manifest from the browser. The public install URL on the production deployment looks like:

```txt
https://integrations.paperlesspaper.de/<slug>/config.json
```

Some integrations call upstream APIs from `api/data.js`. Keep credentials in environment variables
or user-provided settings, never in committed files or screenshot variants. Prefer same-origin JSON
`POST` for user-provided secrets and capability links, use HTTPS, and avoid request-body logging.
`.env`, `node_modules`, generated output, and local workspace files are intentionally ignored.

## Adding An Integration

1. Create `applications/<slug>/`.
2. Add a `config.json` manifest with `name`, `version`, `description`, `renderPage`, `icon`, and any settings schema.
3. Add a square transparent PNG icon at `assets/icon.png` and reference it as `"./assets/icon.png"`.
4. Add `render.html` and make it deterministic at the target viewport size.
5. Add `settings.html` only when the built-in schema fields are not enough.
6. Add `api/data.js` only when data should be fetched server-side.
7. Run `npm run screenshots -- --app <slug>` to refresh variants.

Use the smallest provider that works: plain manifest settings first, a custom settings page when the user experience needs it, and server routes only when browser-side rendering cannot call the upstream service directly.

## Connected dashboards

The [connected integration guide](docs/connected-integrations.md) covers 18 additional integrations: Bring!, plant care, EVCC, TeslaMate, Notion, Microsoft To Do, Trello, GitHub Reviews & CI, GitHub Activity, UniFi, tides, snow reports, aurora forecasts, eBird, station accessibility, WooCommerce, Shopify and YouTube Analytics. Each folder includes setup instructions, German/English copy, an icon and display variants. WooCommerce and Shopify share the commerce adapter basis.

Run `npm run check:connected` to validate adapters and render all themes/sizes, including processed Spectra 6 previews. The gallery is written to `output/connected-integrations/index.html`.
