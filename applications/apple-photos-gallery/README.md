---
slug: apple-photos-gallery
name: Apple Photos Gallery
version: 0.3.0
description: Shows a random, numbered or daily photo from a public Apple Photos shared album.
renderPage: ./render.html
configUrl: /apple-photos-gallery/config.json
apiUrl: /apple-photos-gallery/api/data
offline: false
screenshots:
  - ./screenshots/apple-photos-gallery-first-cover-800x480-landscape.png
  - ./screenshots/apple-photos-gallery-first-cover-480x800-portrait.png
  - ./screenshots/apple-photos-gallery-first-metadata-800x480-landscape.png
  - ./screenshots/apple-photos-gallery-first-metadata-480x800-portrait.png
---

# Apple Photos Gallery

OpenIntegration screen for showing a photo from a public iCloud shared album. It can pick a random image, a fixed 1-based photo number or a daily photo, then render it as a full-screen cover or contained image.

## Links

- [Demo](https://integrations.paperlesspaper.de/apple-photos-gallery/run)
- [config.json](./config.json)

## Screenshots

| Landscape | Portrait |
| --- | --- |
| <img src="./screenshots/apple-photos-gallery-first-cover-800x480-landscape.png" alt="Apple Photos Gallery landscape screenshot: First Cover" width="360"> | <img src="./screenshots/apple-photos-gallery-first-cover-480x800-portrait.png" alt="Apple Photos Gallery portrait screenshot: First Cover" width="216"> |
| <img src="./screenshots/apple-photos-gallery-first-metadata-800x480-landscape.png" alt="Apple Photos Gallery landscape screenshot: First Metadata" width="360"> | <img src="./screenshots/apple-photos-gallery-first-metadata-480x800-portrait.png" alt="Apple Photos Gallery portrait screenshot: First Metadata" width="216"> |

## Common URLs

- `/apple-photos-gallery/`
- `/apple-photos-gallery/config.json`
- `/apple-photos-gallery/api/data`

## Sharing an album

Paste the complete link from Photos. No Apple account or password is needed.

- For newer albums, allow anyone with the link to view the album without approval. Use **Copy Album Link** (`https://photos.icloud.com/shared/album/<key>/`).
- For older albums, enable **Public Website** and copy the URL including its fragment (`https://www.icloud.com/sharedalbum/#<token>`). Links with a locale such as `/sharedalbum/de-de/#<token>` also work.

Check the link in a private browser window while signed out of iCloud. Treat it as sensitive because anyone with the link can see the album. See [Apple’s sharing instructions](https://support.apple.com/en-us/108314).

The integration uses Apple's web endpoints for CloudKit and legacy SharedStreams. Newer albums are numbered by capture date, newest first. Hidden, deleted and video items are skipped. The frame prefers a JPEG rendition so HEIC images can be displayed. Older albums retain their existing order.

The renderer posts the album link to `./api/data` as JSON. For direct API requests, send `albumUrl` or `token`. If you use GET, encode the entire album URL including the `#` as a query parameter. An empty setting uses the optional server variable `APPLE_PHOTOS_SHARED_ALBUM_URL`.

## Settings

- `albumUrl`: public iCloud shared album URL, or the token from the share URL
- `selection`: `random` (default), `number` or `daily`
- `photoNumber`: 1-based photo position when `selection` is `number`
- `fit`: `cover` or `contain`
- `showMetadata`: show album metadata
- `showCaptureDate`: show capture date when available

## One photo per day

Choose `daily` to show the oldest photo first, with undated photos last. A stable photo ID breaks ties. This order applies only to the daily sequence. The hosted preview skips local settings storage, including the album link.

The first refresh after local midnight selects the next position. Refreshing several times on one date keeps the same photo if the album is unchanged. The display follows its normal sync schedule. Skipped dates advance the sequence and the last photo wraps to the first. Adding, removing or reordering photos can change the selected position.

For a continuous sequence set `sequenceStart` to the date of the first photo, such as `2027-03-27`. Earlier dates wrap backwards. A blank date restarts at the first photo every January 1. The default `timeZone` is `Europe/Berlin`. When deploying a single integration, include `applications/_shared/photo-sequence.js` alongside its directory for this mode.

## Language Support

This integration declares `language: ["en", "de", "fr", "es", "it"]` in `config.json` and loads localized fixed UI copy from `languages/<code>.json` using the host-selected `payload.meta.language`.
