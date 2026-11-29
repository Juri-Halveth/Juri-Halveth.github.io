'use strict';

// Compare the public Pages bytes with the files tested and staged by this run.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {pathToFileURL} = require('node:url');
const {JSDOM} = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const SCHEMA = 'halveth.published-network-check.v1';
const STATIC_FILES = [
  ['universum/api/network.json', 'universum/api/network.json'],
  ['universum/api/search.json', 'universum/api/search.json'],
  ['universum/api/search.mjs', 'universum/api/search.mjs'],
  ['network-search.mjs', 'network-search.mjs'],
  ['network-search-ui.mjs', 'network-search-ui.mjs'],
  ['suche/index.html', 'suche/'],
  ['universum/faden/index.html', 'universum/faden/']
];
const IDS = [
  'module:website:fadennetz',
  'module:website:netzsuche',
  'module:halveth-forschungslabor:next-action-navigator',
  'module:halveth-forschungslabor:prediction-audit',
  'module:halveth-forschungslabor:preimage-audit'
];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// Read the URLs actually used by the Fadennetz page, including their version
// queries. A newly added direct script or stylesheet must be reviewed here.
const FADEN_ASSETS = [
  'universum/faden/style.css',
  'universum/relation-model.js',
  'universum/faden/app.js'
];

function fadenAssets(html) {
  const base = new URL('https://site.invalid/universum/faden/');
  const found = [];
  const document = new JSDOM(html, {url: base.href}).window.document;
  const dependencies = document.querySelectorAll('link[rel~="stylesheet"], script[src]');
  for (const element of dependencies) {
    const raw = element.getAttribute(element.localName === 'link' ? 'href' : 'src');
    if (!raw) throw Error('Fadennetz has a stylesheet or script without a local URL');
    const url = new URL(raw, base);
    if (url.origin !== base.origin || url.hash || url.searchParams.getAll('v').length !== 1 ||
        !url.searchParams.get('v')) throw Error('Fadennetz dependency must use one local versioned URL');
    const file = url.pathname.slice(1);
    if (!FADEN_ASSETS.includes(file) || found.some(item => item[0] === file)) {
      throw Error(`Unreviewed or duplicate Fadennetz dependency: ${file}`);
    }
    found.push([file, `${file}${url.search}`]);
  }
  if (found.length !== FADEN_ASSETS.length || FADEN_ASSETS.some(file => !found.some(item => item[0] === file))) {
    throw Error('Fadennetz dependency set differs from the reviewed three files');
  }
  return FADEN_ASSETS.map(file => found.find(item => item[0] === file));
}

function fileRoutes(root) {
  const html = fs.readFileSync(path.join(root, 'universum/faden/index.html'), 'utf8');
  return [...STATIC_FILES, ...fadenAssets(html)];
}

function makeManifest(root = ROOT) {
  const entries = JSON.parse(fs.readFileSync(path.join(root, 'data/network-entries.json'), 'utf8')).documents;
  const inventoryObservedAt = JSON.parse(fs.readFileSync(path.join(root, 'universum/api/network.json'), 'utf8')).observedAt;
  const views = IDS.map(id => {
    const entry = entries.find(item => item.id === id);
    if (!entry || !Array.isArray(entry.aliases) || entry.aliases.length === 0) throw Error(`Missing public network view: ${id}`);
    const url = new URL(entry.url);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error(`Invalid public view URL: ${id}`);
    if (typeof entry.repositoryId !== 'string' || !entry.repositoryId.startsWith('repo:')) throw Error(`Missing source repository for ${id}`);
    return {id, url: url.href, repositoryId: entry.repositoryId,
      names: [...new Set([...Object.values(entry.title), ...entry.aliases])]};
  });
  return {
    schema: SCHEMA,
    inventoryObservedAt,
    files: fileRoutes(root).map(([file, route]) => ({file, route, sha256: sha256(fs.readFileSync(path.join(root, file)))})),
    views
  };
}

function parseManifest(encoded) {
  if (typeof encoded !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Error('Missing or invalid build manifest');
  const value = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  const expectedFiles = fileRoutes(ROOT);
  if (value.schema !== SCHEMA || typeof value.inventoryObservedAt !== 'string' ||
      !Number.isFinite(Date.parse(value.inventoryObservedAt)) || !Array.isArray(value.files) ||
      value.files.length !== expectedFiles.length || !Array.isArray(value.views) || value.views.length !== IDS.length) throw Error('Build manifest shape mismatch');
  for (let i = 0; i < expectedFiles.length; i++) {
    const item = value.files[i];
    if (item.file !== expectedFiles[i][0] || item.route !== expectedFiles[i][1] || !/^[a-f0-9]{64}$/.test(item.sha256)) throw Error(`Build manifest file mismatch: ${i}`);
  }
  for (let i = 0; i < IDS.length; i++) {
    const item = value.views[i];
    if (item.id !== IDS[i] || typeof item.url !== 'string' || typeof item.repositoryId !== 'string' ||
        !item.repositoryId.startsWith('repo:') || !Array.isArray(item.names) || item.names.length === 0 ||
        item.names.some(name => typeof name !== 'string' || !name.trim())) throw Error(`Build manifest view mismatch: ${i}`);
  }
  return value;
}

async function boundedBytes(response, limit = 5_000_000) {
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > limit) throw Error('Published file exceeds read limit');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks, length);
}

async function fetchOne(base, item, fetchImpl, attempt, cacheBusted) {
  const url = new URL(item.route, base);
  if (cacheBusted) url.searchParams.set('network_check', `${item.sha256.slice(0, 12)}-${attempt}`);
  const options = {redirect: 'manual', signal: AbortSignal.timeout(15_000)};
  if (cacheBusted) options.cache = 'no-store';
  const response = await fetchImpl(url, options);
  if (!response.ok) throw Error(`${item.file}: HTTP ${response.status}`);
  if (new URL(response.url).origin !== base.origin) throw Error(`${item.file}: redirected outside Pages origin`);
  return boundedBytes(response);
}

async function verifyPublished(manifest, siteUrl, {fetchImpl = fetch, attempts = 8, delayMs = 5_000, sleep = ms => new Promise(resolve => setTimeout(resolve, ms))} = {}) {
  const base = new URL(siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`);
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password) throw Error('Invalid Pages URL');
  if (!Number.isSafeInteger(attempts) || attempts < 1 || attempts > 12) throw Error('Invalid attempt count');
  const localSearch = path.join(ROOT, 'network-search.mjs');
  const expectedSearch = manifest.files.find(item => item.file === 'network-search.mjs' && item.route === 'network-search.mjs');
  if (!expectedSearch || sha256(fs.readFileSync(localSearch)) !== expectedSearch.sha256) throw Error('Local search core differs from tested build manifest');
  const {searchNetwork} = await import(pathToFileURL(localSearch).href);
  let files;
  let lastMismatch;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      files = new Map();
      const mismatches = [];
      for (const item of manifest.files) {
        // Both the visitor URL and a cache-busted URL must serve the tested bytes.
        for (const cacheBusted of [false, true]) {
          const bytes = await fetchOne(base, item, fetchImpl, attempt, cacheBusted);
          if (sha256(bytes) !== item.sha256) mismatches.push(`${item.file} (${cacheBusted ? 'cache-busted' : 'canonical'})`);
          if (!cacheBusted) files.set(item.file, bytes);
        }
      }
      if (mismatches.length) throw Error(`Published bytes differ from tested artifact: ${mismatches.join(', ')}`);
      lastMismatch = null;
      break;
    } catch (error) {
      lastMismatch = error;
      if (attempt === attempts) throw Error(`Pages verification failed after ${attempts} attempts: ${error.message}`);
      await sleep(delayMs);
    }
  }
  if (lastMismatch) throw lastMismatch;

  const index = JSON.parse(files.get('universum/api/search.json').toString('utf8'));
  const network = JSON.parse(files.get('universum/api/network.json').toString('utf8'));
  if (network.observedAt !== manifest.inventoryObservedAt) throw Error('Published inventory time differs from tested build manifest');
  for (const view of manifest.views) {
    for (const query of view.names) for (const includeArchive of [false, true]) {
      const result = searchNetwork(index, query, {includeArchive})[0];
      if (result?.id !== view.id || result.url !== view.url) throw Error(`Published search target mismatch for ${JSON.stringify(query)}`);
    }
    if (!network.entries.some(entry => entry.id === view.id && entry.url === view.url && entry.repositoryId === view.repositoryId)) throw Error(`Published graph entry missing: ${view.id}`);
    if (!network.relations.some(relation => relation.from === view.repositoryId && relation.to === view.id && relation.type === 'PUBLIC_ENTRY_OF_REPOSITORY')) throw Error(`Published graph relation missing: ${view.id}`);
  }
  if (network.coverage?.runtimeVerified !== false) throw Error('Unexpected runtime coverage claim');
  return {files: manifest.files.length, urls: manifest.files.length * 2, views: manifest.views.length, queries: manifest.views.reduce((sum, view) => sum + view.names.length * 2, 0), repositories: network.counts.repositories, relations: network.counts.relations};
}

function makeReceipt(manifest, siteUrl, result, error, metadata = {}) {
  return {
    schema: 'halveth.published-network-receipt.v1',
    recordedAtUtc: new Date().toISOString(),
    run: {
      id: metadata.runId ?? null,
      attempt: metadata.runAttempt ?? null,
      sourceCommit: metadata.sourceCommit ?? null,
      event: metadata.event ?? null
    },
    siteUrl: siteUrl ?? null,
    inventoryObservedAt: manifest?.inventoryObservedAt ?? null,
    testedManifest: manifest ?? null,
    readback: error ? {status: 'FAILED', error: error.message} : {status: 'PASSED', summary: result}
  };
}

async function main() {
  if (process.argv[2] === 'manifest') {
    process.stdout.write(`network_manifest=${Buffer.from(JSON.stringify(makeManifest())).toString('base64')}\n`);
    return;
  }
  if (process.argv[2] === 'verify') {
    if (process.argv.length !== 3 && (process.argv.length !== 5 || process.argv[3] !== '--receipt')) {
      throw Error('Usage: node tools/verify-published-network.cjs verify [--receipt path]');
    }
    let manifest = null, result = null, error = null;
    try {
      if (!process.env.HALVETH_PAGES_URL?.startsWith('https://')) throw Error('HTTPS Pages URL required');
      manifest = parseManifest(process.env.HALVETH_NETWORK_MANIFEST);
      result = await verifyPublished(manifest, process.env.HALVETH_PAGES_URL);
    } catch (caught) { error = caught; }
    if (process.argv[3] === '--receipt') {
      const receipt = makeReceipt(manifest, process.env.HALVETH_PAGES_URL, result, error, {
        runId: process.env.GITHUB_RUN_ID,
        runAttempt: process.env.GITHUB_RUN_ATTEMPT,
        sourceCommit: process.env.GITHUB_SHA,
        event: process.env.GITHUB_EVENT_NAME
      });
      fs.writeFileSync(path.resolve(process.argv[4]), `${JSON.stringify(receipt, null, 2)}\n`, {flag: 'wx'});
    }
    if (error) throw error;
    process.stdout.write(`Published network matches tested artifact: ${JSON.stringify(result)}\n`);
    return;
  }
  throw Error('Usage: node tools/verify-published-network.cjs manifest|verify');
}

if (require.main === module) main().catch(error => {console.error(error.message); process.exitCode = 1;});
module.exports = {makeManifest, parseManifest, verifyPublished, boundedBytes, fadenAssets, makeReceipt};
