# Immich Photos

Shows a random photo, the newest or oldest photo, or a daily sequence from an Immich server.

## Links

- [Demo](https://integrations.paperlesspaper.de/immich-photos/run)
- [config.json](./config.json)

## Screenshots

| Landscape | Portrait |
| --- | --- |
| <img src="./screenshots/immich-photos-favorites-metadata-800x480-landscape.png" alt="Immich Photos landscape screenshot: Favorites Metadata" width="360"> | <img src="./screenshots/immich-photos-favorites-metadata-480x800-portrait.png" alt="Immich Photos portrait screenshot: Favorites Metadata" width="216"> |
| <img src="./screenshots/immich-photos-newest-cover-800x480-landscape.png" alt="Immich Photos landscape screenshot: Newest Cover" width="360"> | <img src="./screenshots/immich-photos-newest-cover-480x800-portrait.png" alt="Immich Photos portrait screenshot: Newest Cover" width="216"> |

## Settings

- `serverUrl`: Immich server base URL, with or without `/api`.
- `apiKey`: Immich personal API key. Use a key that can read and view assets. `original` and some `fullsize` images may require download permission.
- `selection` can be `random`, `newest`, `oldest`, or `daily`. Daily mode cycles through the matching photos in a fixed order. With an unchanged set of photos, repeated refreshes on the same local day show the same image.
- `sequenceStart` sets the day of the first photo, for example `2027-01-01`. Leave it blank to restart every January 1. Set a date to continue across years. Dates before the start wrap around the same cycle.
- `sortBy` orders a daily sequence by capture date (`takenAt`) or filename (`fileName`).
- `timeZone` sets the local midnight for daily sequences. It defaults to `Europe/Berlin`.
- `albumId`: optional Immich album UUID. Comma-separated IDs are accepted by the API adapter, although the generated form is a single text field.
- `onlyFavorites`: limits results to favorite assets.
- `visibility`: `timeline`, `archive`, `hidden`, or `all`.
- `takenAfter` and `takenBefore`: optional date filters, for example `2024-01-01`.
- `imagesFromDays` restricts the selection to the last N × 24 hours. Zero disables it. An explicit `takenAfter` takes precedence. A rolling window or changes to the album can shift the daily sequence.
- `imageSize`: `preview`, `thumbnail`, `fullsize`, or `original`. `preview` is the best default for ePaper rendering.
- `fit`: `cover` fills the frame; `contain` shows the complete image.
- `preferEdited`: asks Immich for the edited version when available.
- `showMetadata`, `showDate`, `showLocation`, and `showAlbumName`: control the bottom overlay.
- `locale`: BCP 47 locale used for date formatting, for example `en-US` or `de-DE`.

## Local preview

```sh
npx paperless dev applications/immich-photos/config.json
```

Enter the server URL and personal API key in the settings form. For a shared key on a private deployment (`npm start`), set `IMMICH_API_KEY` in the root `.env` and authorize its destination in one of two ways.

- Set `IMMICH_SERVER_URL` in the same file. This takes precedence.
- If only the key is in `.env`, set `nativeSettings.serverUrl` in the deployed Immich `config.json`. This file is public. Never put the key there.

The form URL can be blank or match the configured API base, with or without the trailing `/api`. An untrusted URL cannot authorize itself. Anyone with access to the integration API can request photos using the configured key, so restrict access to that deployment.

The renderer sends a same-origin JSON POST. A 404, 405 or 501 triggers a GET with the personal key in the `X-Immich-Api-Key` header. GET-only proxies must forward that header. The renderer never puts the key in the request URL or follows redirects to the integration API. Requests from the adapter to Immich follow up to five redirects within the same scheme, host, port and API path. A redirect that would convert a search POST to a GET is rejected.

## Search compatibility

The adapter checks `GET /server/version`. Immich 3.2 and later use [structured filters](https://github.com/immich-app/immich/blob/v3.2.0/server/src/dtos/search.dto.ts) with trash excluded, any of the selected albums, and cursor pagination. Older servers and servers whose version check fails or times out after three seconds use flat fields and numbered pages. Search authentication errors still stop the request. On legacy servers that reject the default timeline filter, the integration retries once without that field and checks visibility on returned photos. It never removes an explicit archive or hidden filter.

Random selection normally uses `POST /search/random`. On older servers, random album selection uses `POST /search/metadata` to include photos added by other contributors when supported by the server. Versions before 3.0 can still limit the results to the user's own photos and timeline partners.

Daily sequences and legacy random albums request up to 1,000 matches per page, with no fixed page limit. Duplicate IDs count once. Random selection keeps just the IDs and one candidate. Only the selected image is downloaded. If a scan exceeds 20 seconds, legacy random selection retries through `/search/random` with the original filters. That fallback may omit photos contributed by other members. Daily mode reports the timeout so an incomplete sequence cannot change the order.

Run `node --test tests/immich-photos-*.test.mjs` to check the search and sequence logic with local fixtures.

## Language Support

This integration declares `language: ["en", "de", "fr", "es", "it"]` in `config.json` and loads localized fixed UI copy from `languages/<code>.json` using the host-selected `payload.meta.language`.

The language JSON files localize dashboard labels, empty states, update text, and error titles only. Integration settings such as `locale`, `language`, or external API language codes remain separate.
