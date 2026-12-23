// The calculator is shown in a folder, daike.eu/imushtestvo/, where / is another site.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as quoteTransfer from '../src/utils/quote-transfer.js';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the offer link opens the calculator\'s own folder, without ad parameters', () => {
  assert.equal(quoteTransfer.quoteUrl('abc', 'https://daike.eu/imushtestvo/?fbclid=x#y'), 'https://daike.eu/imushtestvo/#oferta=abc');
});

test('the offer link works at the root of a site too', () => {
  assert.equal(quoteTransfer.quoteUrl('abc', 'https://propcalc-dy7.pages.dev/'), 'https://propcalc-dy7.pages.dev/#oferta=abc');
});

test('the app on the phone opens the calculator\'s own folder', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.id, undefined);
  for (const icon of manifest.icons) assert.doesNotMatch(icon.src, /^\//);
});

test('Google and Facebook get the main address', () => {
  const html = read('index.html');
  assert.ok(html.includes('<link rel="canonical" href="https://daike.eu/imushtestvo/" />'));
  assert.ok(html.includes('<meta property="og:url" content="https://daike.eu/imushtestvo/" />'));
  for (const name of ['property="og:image"', 'name="twitter:image"']) {
    assert.ok(html.includes(`<meta ${name} content="https://daike.eu/imushtestvo/og-imushtestvo.jpg" />`));
  }
  assert.ok(existsSync(new URL('../public/og-imushtestvo.jpg', import.meta.url)));
});
