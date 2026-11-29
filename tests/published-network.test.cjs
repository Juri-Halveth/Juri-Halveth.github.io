'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {makeManifest, parseManifest, verifyPublished, fadenAssets, makeReceipt} = require('../tools/verify-published-network.cjs');

const root = path.resolve(__dirname, '..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function served(t, transform = (_, bytes) => bytes) {
  const manifest = makeManifest(root);
  const byRoute = new Map(manifest.files.map(item => [new URL(item.route, 'http://127.0.0.1/').pathname, item.file]));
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
  assert.equal(result.files, 10);
  assert.equal(result.urls, 20);
  assert.equal(result.views, 2);
  assert.ok(result.queries >= 18);
  assert.equal(manifest.inventoryObservedAt, JSON.parse(fs.readFileSync(path.join(root, 'universum/api/network.json'))).observedAt);
  for (const item of manifest.files) {
    const canonical = new URL(item.route, url);
    const canonicalRoute = `${canonical.pathname}${canonical.search}`;
    assert.ok(requested.includes(canonicalRoute));
    assert.ok(requested.some(route => route.startsWith(`${canonicalRoute}${canonical.search ? '&' : '?'}network_check=`)));
  }
  assert.equal(optionsSeen.filter(item => item.target.includes('network_check=') && item.cache === 'no-store').length, 10);
  assert.equal(optionsSeen.filter(item => !item.target.includes('network_check=') && item.cache === undefined).length, 10);
  assert.equal(result.relations, JSON.parse(fs.readFileSync(path.join(root, 'universum/api/network.json'))).counts.relations);
  const receipt = makeReceipt(manifest, url, result, null,
    {runId: '123', runAttempt: '2', sourceCommit: 'a'.repeat(40), event: 'schedule'});
  assert.equal(receipt.readback.status, 'PASSED');
  assert.equal(receipt.testedManifest.files.length, 10);
  assert.equal(receipt.run.id, '123');
  assert.equal(receipt.inventoryObservedAt, manifest.inventoryObservedAt);
});

test('Fadennetz direct assets follow the actual versioned HTML URLs and reject unreviewed additions', () => {
  const html = fs.readFileSync(path.join(root, 'universum/faden/index.html'), 'utf8');
  assert.deepEqual(fadenAssets(html), [
    ['universum/faden/style.css', 'universum/faden/style.css?v=20261127-2'],
    ['universum/relation-model.js', 'universum/relation-model.js?v=20261127-1'],
    ['universum/faden/app.js', 'universum/faden/app.js?v=20261128-2']
  ]);
  assert.match(fadenAssets(html.replace('app.js?v=20261128-2', 'app.js?v=NEXT'))[2][1], /v=NEXT$/);
  assert.throws(() => fadenAssets(html.replace('</head>', '<script src="extra.js?v=1"></script></head>')),
    /Unreviewed or duplicate Fadennetz dependency/);
  assert.throws(() => fadenAssets(html.replace('</head>', "<link rel='stylesheet' href='extra.css?v=1'></head>")),
    /Unreviewed or duplicate Fadennetz dependency/);
});

test('failed readback receipt keeps the tested inputs and a failed status', () => {
  const manifest = makeManifest(root);
  const receipt = makeReceipt(manifest, 'https://example.test/', null, Error('published file differs'),
    {runId: '9', sourceCommit: 'b'.repeat(40)});
  assert.equal(receipt.readback.status, 'FAILED');
  assert.match(receipt.readback.error, /differs/);
  assert.equal(receipt.testedManifest.files.length, 10);
  assert.equal(receipt.run.sourceCommit, 'b'.repeat(40));
});

test('the CLI writes a failed per-run receipt even when its build manifest cannot be parsed', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'halveth-pages-receipt-'));
  const out = path.join(dir, 'receipt.json');
  t.after(() => { fs.unlinkSync(out); fs.rmdirSync(dir); });
  const run = spawnSync(process.execPath,
    [path.join(root, 'tools/verify-published-network.cjs'), 'verify', '--receipt', out],
    {cwd: root, encoding: 'utf8', env: {...process.env,
      HALVETH_PAGES_URL: 'https://example.test/', HALVETH_NETWORK_MANIFEST: 'invalid',
      GITHUB_RUN_ID: '57', GITHUB_RUN_ATTEMPT: '2', GITHUB_SHA: 'a'.repeat(40), GITHUB_EVENT_NAME: 'schedule'}});
  assert.equal(run.status, 1);
  const receipt = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(receipt.readback.status, 'FAILED');
  assert.equal(receipt.run.id, '57');
  assert.equal(receipt.testedManifest, null);
});

test('published inventory time must match the bound build manifest', async t => {
  const {manifest, url} = await served(t);
  manifest.inventoryObservedAt = '2000-01-01T00:00:00.000Z';
  await assert.rejects(verifyPublished(manifest, url, {attempts: 1}), /inventory time differs/);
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
