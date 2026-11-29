'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {createHash} = require('node:crypto');
const {makeManifest, parseManifest, verifyPublished} = require('../tools/verify-published-network.cjs');

const root = path.resolve(__dirname, '..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function served(t, transform = (_, bytes) => bytes) {
  const manifest = makeManifest(root);
  const byRoute = new Map(manifest.files.map(item => ['/' + item.route, item.file]));
  const server = http.createServer((request, response) => {
    const route = new URL(request.url, 'http://127.0.0.1').pathname;
    const file = byRoute.get(route);
    if (!file) { response.writeHead(404).end(); return; }
    const bytes = transform(file, fs.readFileSync(path.join(root, file)), request);
    response.writeHead(200, {'content-type': file.endsWith('.json') ? 'application/json' : 'text/plain'}).end(bytes);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return {manifest, url: `http://127.0.0.1:${server.address().port}/`};
}

test('published readback binds exact files and all known network-view names to their targets', async t => {
  const requested = [];
  const optionsSeen = [];
  const {manifest, url} = await served(t, (_, bytes, request) => { requested.push(request.url); return bytes; });
  const encoded = Buffer.from(JSON.stringify(manifest)).toString('base64');
  const result = await verifyPublished(parseManifest(encoded), url, {attempts: 1, fetchImpl: (target, options) => {
    optionsSeen.push({target: target.href, cache: options.cache});
    return fetch(target, options);
  }});
  assert.equal(result.files, 7);
  assert.equal(result.urls, 14);
  assert.equal(result.views, 2);
  assert.ok(result.queries >= 18);
  for (const item of manifest.files) {
    assert.ok(requested.includes('/' + item.route));
    assert.ok(requested.some(route => route.startsWith('/' + item.route + '?network_check=')));
  }
  assert.equal(optionsSeen.filter(item => item.target.includes('?network_check=') && item.cache === 'no-store').length, 7);
  assert.equal(optionsSeen.filter(item => !item.target.includes('?') && item.cache === undefined).length, 7);
  assert.equal(result.relations, JSON.parse(fs.readFileSync(path.join(root, 'universum/api/network.json'))).counts.relations);
});

test('readback retries an older Pages byte state and accepts the exact tested state', async t => {
  let searchReads = 0;
  const {manifest, url} = await served(t, (file, bytes) => {
    if (file === 'universum/api/search.json' && ++searchReads === 1) return Buffer.from('older index');
    return bytes;
  });
  const result = await verifyPublished(manifest, url, {attempts: 2, delayMs: 0, sleep: async () => {}});
  assert.equal(searchReads, 4);
  assert.equal(result.views, 2);
});

test('each retry escapes a URL-bound stale Pages cache', async t => {
  const cache = new Map();
  const searchUrls = [];
  const {manifest, url} = await served(t, (file, bytes, request) => {
    if (file !== 'universum/api/search.json' || !request.url.includes('?network_check=')) return bytes;
    searchUrls.push(request.url);
    if (!cache.has(request.url)) cache.set(request.url, cache.size === 0 ? Buffer.from('older index') : bytes);
    return cache.get(request.url);
  });
  const result = await verifyPublished(manifest, url, {attempts: 2, delayMs: 0, sleep: async () => {}});
  assert.equal(result.views, 2);
  assert.equal(searchUrls.length, 2);
  assert.notEqual(searchUrls[0], searchUrls[1]);
  assert.match(searchUrls[0], /network_check=[a-f0-9]{12}-1/);
  assert.match(searchUrls[1], /network_check=[a-f0-9]{12}-2/);
});

test('a fresh cache-busted URL cannot hide stale bytes at the normal visitor URL', async t => {
  let freshReads = 0;
  let canonicalReads = 0;
  const {manifest, url} = await served(t, (file, bytes, request) => {
    if (file !== 'universum/api/search.json') return bytes;
    if (request.url.includes('?network_check=')) { freshReads++; return bytes; }
    canonicalReads++;
    return Buffer.from('older index');
  });
  await assert.rejects(verifyPublished(manifest, url, {attempts: 2, delayMs: 0, sleep: async () => {}}), /Published bytes differ.*search\.json \(canonical\)/);
  assert.equal(freshReads, 2);
  assert.equal(canonicalReads, 2);
});

test('search queries reject a local search core outside the tested build manifest', async t => {
  const {manifest, url} = await served(t);
  manifest.files.find(item => item.file === 'network-search.mjs').sha256 = '0'.repeat(64);
  await assert.rejects(verifyPublished(manifest, url, {attempts: 1}), /Local search core differs from tested build manifest/);
});

test('readback rejects different published bytes after a bounded retry window', async t => {
  const {manifest, url} = await served(t, (file, bytes) => file === 'universum/api/network.json' ? Buffer.from('different network') : bytes);
  await assert.rejects(verifyPublished(manifest, url, {attempts: 2, delayMs: 0, sleep: async () => {}}), /Published bytes differ.*network\.json/);
});

test('matching bytes cannot hide a wrong search destination', async t => {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'universum/api/search.json'), 'utf8'));
  index.documents.find(doc => doc.id === 'module:website:fadennetz').url = 'https://example.org/wrong/';
  const wrongBytes = Buffer.from(JSON.stringify(index));
  const {manifest, url} = await served(t, (file, bytes) => file === 'universum/api/search.json' ? wrongBytes : bytes);
  manifest.files.find(item => item.file === 'universum/api/search.json').sha256 = hash(wrongBytes);
  await assert.rejects(verifyPublished(manifest, url, {attempts: 1}), /Published search target mismatch/);
});
