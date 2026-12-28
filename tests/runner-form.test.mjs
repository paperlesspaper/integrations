import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createRunPage } from '../server/runPage.js';

const script = await readFile(new URL('../public/runner.js', import.meta.url), 'utf8');

for (const [slug, field, secret] of [
  ['meal-plan-calendar', 'calendarUrl', true],
  ['immich-photos', 'apiKey', true],
  ['nextcloud-photos', 'appPassword', true],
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

for (const slug of ['google-drive-slideshow', 'apple-photos-gallery', 'nextcloud-photos', 'finance-snapshot']) {
  test('hosted preview respects settings cache preference for ' + slug, async t => {
    const config = JSON.parse(await readFile(new URL('../applications/' + slug + '/config.json', import.meta.url)));
    const html = createRunPage({ config, slug, renderPath: '/' + slug + '/render.html' });
    const { window } = new JSDOM(html, { runScripts: 'outside-only', url: 'https://preview.example.test/' + slug + '/run' });
    t.after(() => window.close());
    const logs = [];
    window.console.log = (...args) => logs.push(args);
    window.eval(script);
    const editor = window.document.querySelector('#settings');
    editor.value = JSON.stringify({ customSymbols: 'example-input', serviceAccountKey: 'example-key' });
    editor.dispatchEvent(new window.Event('input'));
    window.document.querySelector('#send').click();
    assert.equal(JSON.stringify(window.localStorage).includes('example-input'), slug === 'finance-snapshot');
    assert.doesNotMatch(JSON.stringify(logs), /example-key/);
    if (slug === 'google-drive-slideshow') {
      assert.equal(window.document.querySelectorAll('#form-fields input').length, 0);
      assert.equal(window.document.querySelector('#secret-warning').hidden, false);
      assert.doesNotMatch(JSON.stringify(window.localStorage), /example-key/);
    }
  });
}
