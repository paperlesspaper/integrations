# Nextcloud Photos

Shows one image from a private album in the Nextcloud Photos app. Photos can rotate daily, randomly, by modification date, or by a fixed album position.

## Setup

1. Open Nextcloud and create or choose an album in the Photos app.
2. In **Personal settings → Security → Devices & sessions**, create a dedicated app password.
3. Set the Nextcloud base URL, username, app password, and the exact album name.
4. If the Nextcloud user ID differs from the login username, set **User ID** as well.

The integration uses Nextcloud's authenticated WebDAV API. The configured provider handles the credentials server-side, but settings are submitted to that provider, so use a trusted HTTPS deployment.

When every connection field is blank, a built-in preview album is shown. A partially filled connection shows a setup error instead of silently using sample data.

## Settings

- `serverUrl`: Nextcloud base URL, including a subdirectory when applicable.
- `username`: Nextcloud login username.
- `userId`: optional DAV user ID; defaults to `username`.
- `appPassword`: dedicated Nextcloud app password.
- `albumName`: exact private Photos album name.
- `selection`: `daily` (default, UTC shuffle), `sequence`, `random`, `newest`, `oldest` or `number`.
- `photoNumber`: one-based position used with `number`.
- `fit`: crop with `cover` or preserve the whole image with `contain`.
- `showAlbumName`, `showFilename`, `showCaptureDate`, `showPhotoCount`: metadata controls.
- `locale`: locale used to format the photo date.

Images larger than 25 MB are rejected to keep rendering predictable. The date shown is the album item's WebDAV modification date.

## One photo per day

Choose `sequence` to walk through the album by file name in numeric order (e.g. photo2 before photo10). The existing `daily` option still picks a repeatable random position per UTC day and can repeat a photo on consecutive days.

The first refresh after local midnight selects the next position. Refreshing several times on one date keeps the same photo if the album is unchanged. The display follows its normal sync schedule. Skipped dates advance the sequence and the last photo wraps to the first. Adding, removing or reordering photos can change the selected position.

For a continuous sequence set `sequenceStart` to the date of the first photo, such as `2027-03-27`. Earlier dates wrap backwards. A blank date restarts at the first photo every January 1. The default `timeZone` is `Europe/Berlin`. When deploying a single integration, include `applications/_shared/photo-sequence.js` alongside its directory for this mode.

## Credential handling

The renderer sends the connection settings in a same-origin JSON POST. A GET-only proxy must forward `X-Nextcloud-App-Password` for the fallback after a 404, 405 or 501 response. The API still supports old clients. Avoid logging request bodies, headers or URLs containing credentials. When a saved password is present, change connection details in the host settings. Preview query parameters cannot override them. The hosted preview skips local settings storage. The host and the preview JSON editor still have access to the settings.

## Environment variables

This integration intentionally keeps credentials in integration settings rather than reading shared environment variables, because multiple displays may use different Nextcloud accounts.

## Sources

- [Nextcloud WebDAV API](https://docs.nextcloud.com/server/stable/developer_manual/client_apis/WebDAV/basic.html)
- [Nextcloud WebDAV and app-password setup](https://docs.nextcloud.com/server/stable/user_manual/en/files/access_webdav.html)
