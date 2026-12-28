# Finance Snapshot

Shows a compact market snapshot for commodities, crypto, currencies, energy, indices, ETFs, and stocks.

The app uses Yahoo Finance chart quote endpoints and does not require an API key. Market data may be delayed depending on the instrument and exchange.

If all selected quotes are unavailable, the header identifies the example prices as sample data. When only some requests succeed, the table shows just the available quotes. Missing daily prices are excluded from the chart and its high and low values.

## Links

- [Demo](https://integrations.paperlesspaper.de/finance-snapshot/run)
- [config.json](./config.json)

## Screenshots

| Landscape | Portrait |
| --- | --- |
| <img src="./screenshots/finance-snapshot-balanced-800x480-landscape.png" alt="Finance Snapshot landscape screenshot: Balanced" width="360"> | <img src="./screenshots/finance-snapshot-balanced-480x800-portrait.png" alt="Finance Snapshot portrait screenshot: Balanced" width="216"> |
| <img src="./screenshots/finance-snapshot-energy-800x480-landscape.png" alt="Finance Snapshot landscape screenshot: Energy" width="360"> | <img src="./screenshots/finance-snapshot-energy-480x800-portrait.png" alt="Finance Snapshot portrait screenshot: Energy" width="216"> |

## Settings

- `preset`: choose a ready-made group such as `balanced`, `metals`, `crypto`, `currencies`, `energy`, `indices`, `tech`, or `europe`.
- `symbols` lets you pick individual assets, including Nano (`XNO-USD`). Use the `custom` preset to show just your selection. Existing presets keep their previous symbols.
- `customSymbols`: comma-separated Yahoo Finance symbols for values not in the curated list.
- `currency`: display currency hint for formatting.
- `locale`: BCP 47 locale used for number and date formatting.
- `limit`: maximum number of values shown.

## Useful Symbols

- Gold: `GC=F`
- Silver: `SI=F`
- Bitcoin: `BTC-USD`
- Ether: `ETH-USD`
- Euro / US dollar: `EURUSD=X`
- US dollar / euro: `EUR=X`
- Crude oil WTI: `CL=F`
- Brent oil: `BZ=F`
- Natural gas: `NG=F`
- S&P 500: `^GSPC`
- Nasdaq 100: `^IXIC`
- DAX: `^GDAXI`
- Apple: `AAPL`
- SAP: `SAP.DE`
