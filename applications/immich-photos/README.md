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

Use the settings form to enter your server URL and API key. For the repository server (`npm start`), you can also set `IMMICH_SERVER_URL` and `IMMICH_API_KEY` together in the root `.env`. The saved key is used only for that server. Enter the final URL directly because authenticated requests do not follow redirects.

## Search compatibility

The adapter checks `GET /server/version`. Immich 3.2 and later use [structured filters](https://github.com/immich-app/immich/blob/v3.2.0/server/src/dtos/search.dto.ts) with trash excluded, any of the selected albums, and cursor pagination. Older servers and servers without a version endpoint use flat fields and numbered pages. On legacy servers that reject the default timeline filter, the integration retries once without that field and checks visibility on returned photos. It never removes an explicit archive or hidden filter.

Random selection normally uses `POST /search/random`. On older servers, random album selection uses `POST /search/metadata` to include photos added by other contributors when supported by the server. Versions before 3.0 can still limit the results to the user's own photos and timeline partners.

Daily sequences and legacy random albums scan up to 20 pages of 1,000 matches. If more pages remain, narrow the date range or choose a smaller album. Duplicate asset IDs count once. Only the selected image is downloaded. The renderer sends settings in a same-origin JSON POST and displays the returned image as a data URL.

Run `node --test tests/immich-photos-*.test.mjs` to check the search and sequence logic with local fixtures.

## Language Support

This integration declares `language: ["en", "de", "fr", "es", "it"]` in `config.json` and loads localized fixed UI copy from `languages/<code>.json` using the host-selected `payload.meta.language`.

The language JSON files localize dashboard labels, empty states, update text, and error titles only. Integration settings such as `locale`, `language`, or external API language codes remain separate.
