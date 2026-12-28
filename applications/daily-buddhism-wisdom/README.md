# Daily Buddhism Wisdom

English cards use [Buddha API](https://buddha-api.com/) when available. German cards, offline fallback and cards prepared in advance for the next UTC day use a local three-entry rotation. The day number follows UTC.

## Links

- [Demo](https://integrations.paperlesspaper.de/daily-buddhism-wisdom/run)
- [config.json](./config.json)

## Screenshots

| Landscape | Portrait |
| --- | --- |
| <img src="./screenshots/daily-buddhism-wisdom-daily-800x480-landscape.png" alt="Daily Buddhism Wisdom landscape screenshot: Daily" width="360"> | <img src="./screenshots/daily-buddhism-wisdom-daily-480x800-portrait.png" alt="Daily Buddhism Wisdom portrait screenshot: Daily" width="216"> |

## Settings

- `showPage`: show or hide the daily wisdom text.
- `fontSize`: choose the text size from `xx-small` through `xx-large`.
- `fontWeight`: choose a CSS font weight.
- `textAlign`: align the reflection text.
- `lineHeight`: adjust line spacing.
- `showAttribution`: show or hide the author and source line.
- `showDay`: show or hide the current day-of-year number.
- `author` filters quotes from the remote API only.

## Local URLs

```txt
http://localhost:3000/daily-buddhism-wisdom/
http://localhost:3000/daily-buddhism-wisdom/config.json
```
