// Local synthetic run only. The archived initial state is held by this harness,
// never passed to the T−/T+ analyzer before it has selected one cell to read.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

async function main() {
  if (process.argv.length !== 2 &&
      (process.argv.length !== 4 || process.argv[2] !== '--out')) {
    throw new Error('Usage: node tools/run-lucineta-tminus-tplus.cjs [--out result.json]');
  }
  const started = process.hrtime.bigint();
  const root = path.resolve(__dirname, '..');
  const modulePath = path.join(root, 'universum', 'lucineta', 'tminus-tplus.mjs');
  const sourceSha256 = crypto.createHash('sha256').update(fs.readFileSync(modulePath)).digest('hex');
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const sourceFileGitStatus = execFileSync('git', ['status', '--porcelain', '--', 'universum/lucineta/tminus-tplus.mjs'],
    { cwd: root, encoding: 'utf8' }).trim() || 'CLEAN';
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK, MODEL_ID } = await import('../universum/lucineta/tminus-tplus.mjs');

  // This synthetic t0 snapshot is fixed before the procedure sees the t1 trace.
  // The caller may inspect the harness; the procedure API itself cannot read it.
  const recordedT0 = (() => {
    const cells = Object.freeze(Array.from({ length: 9 }, (_, index) => (11 >>> index) & 1));
    let reads = 0;
    return Object.freeze({
      get readCount() { return reads; },
      readSelected(index) {
        if (reads !== 0) throw new Error('Archive permits one selected-cell read');
        reads++;
        return { kind: 'RECORDED_T0_CELL_READ', index, value: cells[index],
          recordedAt: 0, availableAt: 1, readAt: 1, cost: 1 };
      }
    });
  })();

  const prior = analyzeTrace(PRIMARY_TASK);
  if (recordedT0.readCount !== 0 || prior.selectedProbeIndex === null) {
    throw new Error('Selection must precede the single archive read');
  }
  const read = recordedT0.readSelected(prior.selectedProbeIndex);
  const posterior = applyRecordedCellRead(prior, read);
  const completed = process.hrtime.bigint();
  const result = {
    schema: 'halveth.lucineta.tminus-tplus.synthetic-result.v1',
    sourceBinding: {
      repository: 'Juri-Halveth/Juri-Halveth.github.io',
      sourceCommit, sourceFileGitStatus, modelId: MODEL_ID, sourceSha256,
      inspectedAtUtc: new Date().toISOString(),
      externalWebsiteState: 'NOT_QUERIED_BY_THIS_LOCAL_RUN'
    },
    timing: { clock: 'PROCESS_HRTIME_MONOTONIC',
      included: 'SOURCE_READ_HASH_GIT_STATE_IMPORT_MODEL_PREPROCESS_ANALYSIS_PROBE_READ_POSTERIOR',
      elapsedMs: Number(completed - started) / 1e6,
      outputSerializationAndWriteIncluded: false,
      benchmarkClaim: false },
    archiveReceipt: { mode: 'FIXED_SYNTHETIC_HIDDEN_T0_SNAPSHOT',
      recordedAtLogicalTime: 0, availableAtLogicalTime: 1,
      readAtLogicalTime: 1, readCount: recordedT0.readCount,
      disclosedBeforeSelection: false, selectedCell: read.index, observedValue: read.value,
      cost: read.cost },
    prior, posterior
  };
  const json = `${JSON.stringify(result, null, 2)}\n`;
  if (process.argv.length === 4) fs.writeFileSync(path.resolve(process.argv[3]), json, { flag: 'wx' });
  else process.stdout.write(json);
}

main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
