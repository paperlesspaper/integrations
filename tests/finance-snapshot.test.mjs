import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import handler from '../applications/finance-snapshot/api/data.js';

// Trimmed Yahoo Finance chart answer for XNO-USD (shape and meta as served on 2026-12-25).
const xnoChart = {
  chart: {
    result: [{
      meta: {
        currency: 'USD',
        symbol: 'XNO-USD',
        exchangeName: 'CCC',
        instrumentType: 'CRYPTOCURRENCY',
        regularMarketPrice: 0.21784157,
        chartPreviousClose: 0.217992,
        regularMarketTime: 1798181285,
        shortName: 'Nano USD',
      },
      timestamp: [1797984000, 1798070400, 1798156800],
      indicators: { quote: [{ close: [0.21941299736499786, null, 0.21784156560897827] }] },
    }],
  },
};

test('XNO-USD quote from Yahoo is grouped with the other crypto assets', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.match(String(url), /\/v8\/finance\/chart\/XNO-USD\?/);
    return new Response(JSON.stringify(xnoChart), { status: 200 });
  });
  const data = await handler({ query: { preset: 'custom', symbols: 'XNO-USD' } });
  assert.equal(data.sample, false);
  assert.equal(data.quotes.length, 1);
  const [quote] = data.quotes;
  assert.equal(quote.symbol, 'XNO-USD');
  assert.equal(quote.category, 'crypto');
  assert.equal(quote.price, 0.21784157);
  assert.equal(quote.trend, 'down');
});

test('XNO-USD sample quote, used when Yahoo cannot be reached, is named Nano', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  const data = await handler({ query: { preset: 'custom', symbols: 'XNO-USD' } });
  assert.equal(data.sample, true);
  const [quote] = data.quotes;
  assert.deepEqual(
    { symbol: quote.symbol, name: quote.name, category: quote.category, unit: quote.unit },
    { symbol: 'XNO-USD', name: 'Nano', category: 'crypto', unit: 'USD' },
  );
});

test('Nano is selectable once, including in an existing custom symbol list', async (t) => {
  const manifest = JSON.parse(await readFile(new URL('../applications/finance-snapshot/config.json', import.meta.url)));
  const symbols = manifest.formSchema.properties.symbols.items.enum;
  assert.equal(symbols.filter(symbol => symbol === 'XNO-USD').length, 1);
  assert.ok(!manifest.nativeSettings.symbols.includes('XNO-USD'));
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(new URL(url));
    return Response.json(xnoChart);
  });
  const result = await handler({ query: { preset: 'custom', symbols: ['XNO-USD'], customSymbols: 'xno-usd, XNO-USD' } });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].origin, 'https://query1.finance.yahoo.com');
  assert.equal(calls[0].pathname, '/v8/finance/chart/XNO-USD');
  assert.deepEqual(result.settings.symbols, ['XNO-USD']);
});

test('missing quotes do not introduce a zero low or replace a legitimate zero price', async (t) => {
  const data = structuredClone(xnoChart);
  const row = data.chart.result[0];
  row.meta.regularMarketPrice = null;
  row.meta.chartPreviousClose = null;
  t.mock.method(globalThis, 'fetch', async () => Response.json(data));
  const query = { preset: 'custom', customSymbols: 'XNO-USD' };
  const { quotes: [quote] } = await handler({ query });
  assert.equal(quote.history.length, 2);
  assert.equal(quote.low, 0.21784156560897827);
  assert.equal(quote.price, quote.low);
  assert.equal(quote.previous, quote.high);
  row.indicators.quote[0].close[2] = 0;
  assert.equal((await handler({ query })).quotes[0].price, 0);
});

test('the crypto preset remains stable and failed quotes do not get mixed with sample data', async (t) => {
  t.mock.method(globalThis, 'fetch', async url => url.includes('XNO-USD')
    ? Response.json(xnoChart) : new Response(null, { status: 503 }));
  const crypto = await handler({ query: { preset: 'crypto' } });
  assert.deepEqual(crypto.quotes.map(quote => quote.symbol), [
    'BTC-USD', 'ETH-USD', 'SOL-USD', 'BNB-USD', 'XRP-USD', 'ADA-USD', 'DOGE-USD', 'AVAX-USD',
  ]);
  assert.equal(crypto.sample, true);
  const mixed = await handler({ query: { preset: 'custom', symbols: ['BTC-USD', 'XNO-USD'] } });
  assert.equal(mixed.sample, false);
  assert.deepEqual(mixed.quotes.map(quote => quote.symbol), ['XNO-USD']);
  assert.equal(mixed.errors.length, 1);
});
