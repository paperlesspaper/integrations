import { test } from 'node:test';
import assert from 'node:assert/strict';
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
