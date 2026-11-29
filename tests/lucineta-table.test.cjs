const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { decision } = require('../tools/render-lucineta-table.cjs');

test('finite table prints every possible answer with the model counts and costs', async () => {
  const root = path.resolve(__dirname, '..');
  const { analyzeTrace, PRIMARY_TASK } = await import('../universum/lucineta/tminus-tplus.mjs');
  const prior = analyzeTrace(PRIMARY_TASK);
  const output = execFileSync(process.execPath, ['tools/render-lucineta-table.cjs'],
    { cwd: root, encoding: 'utf8' });
  const rows = output.split('\n').filter(line => /^\| [0-8] \|/.test(line));
  assert.equal(rows.length, 17);
  for (const probe of prior.probes) {
    if (probe.availability === 'ALREADY_OBSERVED') {
      assert.ok(rows.some(row => row.startsWith(`| ${probe.index} | bereits beobachtet |`)));
      continue;
    }
    for (const bin of probe.bins) {
      const choice = decision(bin);
      const expected = `| ${probe.index} | ja | ${bin.value} | ${bin.count} | ${bin.target0} | ${bin.target1} | ${bin.count}/112 | ${choice.bit} | ${choice.errors} |`;
      assert.ok(rows.includes(expected), expected);
    }
  }
  assert.match(output, /Ohne weitere Ablesung: 52\/112 Fehler/);
  assert.match(output, /zielbezogene Wahl ist Zelle 1 mit 36\/112/);
  assert.match(output, /Kandidatenbalance wählt Zelle 2 mit 48\/112/);
  assert.match(output, /1024 Zustandsübergänge, 752 Beobachtungsprüfungen/);
  assert.match(output, /240 Übergangsdatensätze.*112 Referenzen/);
  assert.match(output, /Die Tabelle verwendet \*\*keinen\*\* tatsächlichen Archivwert/);
});

test('decision reports a deterministic zero for ties and no decision for an empty bin', () => {
  assert.deepEqual(decision({ count: 40, target0: 20, target1: 20 }), { bit: 0, errors: 20 });
  assert.deepEqual(decision({ count: 0, target0: 0, target1: 0 }), { bit: '—', errors: 0 });
});
