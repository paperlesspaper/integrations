import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createRunPage } from '../server/runPage.js';

const script = await readFile(new URL('../public/runner.js', import.meta.url), 'utf8');

for (const [slug, field, secret] of [
  ['meal-plan-calendar', 'calendarUrl', true],
  ['immich-photos', 'apiKey', true],
  ['finance-snapshot', 'customSymbols', false],
]) {
  test(`hosted preview uses the correct input and warning for ${slug}.${field}`, async t => {
    const config = JSON.parse(await readFile(new URL(`../applications/${slug}/config.json`, import.meta.url)));
    const html = createRunPage({ config, slug, renderPath: `/${slug}/render.html` });
    const { window } = new JSDOM(html, { runScripts: 'outside-only', url: `https://preview.example.test/${slug}/run` });
    t.after(() => window.close());
    window.eval(script);
    const input = window.document.querySelector(`[data-setting-name="${field}"]`);
    assert.equal(input.type, secret ? 'password' : 'text');
    assert.equal(window.document.querySelector('#secret-warning').hidden, !secret);
  });
}
