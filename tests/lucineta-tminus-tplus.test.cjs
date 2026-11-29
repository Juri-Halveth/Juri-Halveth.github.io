const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../universum/lucineta/tminus-tplus.mjs');
const cell = (state, index) => (state >>> index) & 1;

// Independent reference: boolean 2D grid, with permanently dead exterior.
function referenceStep(state) {
  const grid = Array.from({ length: 3 }, (_, y) =>
    Array.from({ length: 3 }, (_, x) => Boolean(state & (1 << (3 * y + x)))));
  const out = Array.from({ length: 3 }, () => Array(3).fill(false));
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      let n = 0;
      for (let yy = y - 1; yy <= y + 1; yy++) {
        for (let xx = x - 1; xx <= x + 1; xx++) {
          if (yy >= 0 && yy < 3 && xx >= 0 && xx < 3 && (yy !== y || xx !== x)) {
            n += Number(grid[yy][xx]);
          }
        }
      }
      out[y][x] = n === 3 || (grid[y][x] && n === 2);
    }
  }
  return out.flat().reduce((bits, alive, index) => bits | (Number(alive) << index), 0);
}

function referenceCandidates(task) {
  const result = [];
  for (let state0 = 0; state0 < 512; state0++) {
    const state1 = referenceStep(state0), state2 = referenceStep(state1);
    const states = [state0, state1];
    if (task.observations.every(o => cell(states[o.time], o.index) === o.value)) {
      result.push({ state0, state1, state2, q: cell(state2, task.target.index) });
    }
  }
  return result;
}

function referenceProbe(records, index) {
  const bins = [0, 1].map(value => {
    const subset = records.filter(record => cell(record.state0, index) === value);
    return { value, count: subset.length,
      target0: subset.filter(record => record.q === 0).length,
      target1: subset.filter(record => record.q === 1).length,
      qStatus: subset.length === 0 ? 'INCONSISTENT' :
        subset.every(record => record.q === subset[0].q) ? 'MODEL_UNIQUE' : 'AMBIGUOUS' };
  });
  return { bins,
    errors: bins.reduce((n, bin) => n + Math.min(bin.target0, bin.target1), 0),
    opposingPairs: bins.reduce((n, bin) => n + bin.target0 * bin.target1, 0) };
}

test('3×3 B3/S23 transition matches an independent grid oracle for all 512 states', async () => {
  const { step3x3 } = await load();
  for (let state = 0; state < 512; state++) {
    assert.equal(step3x3(state), referenceStep(state), `initial state ${state}`);
  }
  // A lone live cell dies; three in a row produce a blinker inside the fixed box.
  assert.equal(step3x3(1), 0);
  assert.equal(step3x3(0b000111000), 0b010010010);
});

test('T− candidates, T+ q and goal-based archived-read choice match the independent oracle', async () => {
  const { analyzeTrace, PRIMARY_TASK } = await load();
  const reference = referenceCandidates(PRIMARY_TASK);
  const result = analyzeTrace(PRIMARY_TASK);
  assert.equal(result.completion, 'EXHAUSTIVE_512');
  assert.equal(result.model.outsideAtEveryUpdate, true);
  assert.deepEqual(result.candidateInitialStates, reference.map(r => r.state0));
  assert.equal(reference.length, 112);
  assert.deepEqual(result.targetCounts, { zero: 60, one: 52 });
  assert.equal(result.status, 'AMBIGUOUS');
  assert.equal(result.structuralAmbiguity.opposingPairs, 3120);
  assert.equal(result.uniformPrior.initialOptimalErrors, 52);
  assert.equal(result.uniformPrior.denominator, 112);
  assert.equal(result.uniformPrior.status, 'SYNTHETIC_DECISION_PRIOR_NOT_EMPIRICAL_PROBABILITY');
  assert.equal(result.informationPath.procedureInputBeforeSelection,
    'DECLARED_OBSERVATIONS_RULE_TARGET_AND_PROBE_MENU_ONLY');
  assert.equal(result.informationPath.probe.availableAt, 1);
  assert.equal(result.informationPath.readStatus, 'NOT_READ');
  assert.equal(result.effort.enumeratedInitialStates, 512);
  assert.equal(result.effort.forwardTransitions, 1024);
  assert.equal(result.effort.preprocessingIncluded, true);
  assert.equal(result.probes.length, 9);
  assert.equal(result.probes[4].availability, 'ALREADY_OBSERVED');

  for (const probe of result.probes.filter(p => p.availability === 'RECORDED_T0_CELL_READ')) {
    const expected = referenceProbe(reference, probe.index);
    assert.deepEqual(probe.bins, expected.bins, `probe ${probe.index}`);
    assert.equal(probe.uniformMajorityErrors, expected.errors);
    assert.equal(probe.unresolvedOpposingPairs, expected.opposingPairs);
  }
  assert.deepEqual(result.probes[0].candidateSplit, [40, 72]);
  assert.deepEqual(result.probes[1].candidateSplit, [40, 72]);
  assert.equal(result.probes[0].uniformMajorityErrors, 52);
  assert.equal(result.probes[1].uniformMajorityErrors, 36);
  assert.equal(result.probes[0].unresolvedOpposingPairs, 1688);
  assert.equal(result.probes[1].unresolvedOpposingPairs, 1488);
  assert.equal(result.selectedProbeIndex, 1);
  assert.equal(result.candidateSplitBaseline.selectedProbeIndex, 2);
  assert.equal(result.candidateSplitBaseline.selectedUniformMajorityErrors, 48);
  assert.equal(result.candidateSplitBaseline.selectedLargestBin, 56);
  assert.ok(result.probes.every(p => p.index === 4 || p.uniformMajorityErrors >= 36));

  const [zero, one] = result.counterpair;
  assert.equal(zero.targetValue, 0);
  assert.equal(one.targetValue, 1);
  for (const witness of [zero, one]) {
    assert.ok(reference.some(r => r.state0 === witness.state0 && r.state1 === witness.state1 &&
      r.state2 === witness.state2 && r.q === witness.targetValue));
  }
});

test('one fixed hidden t0 archive is read only after selection, and the result remains ambiguous', async () => {
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK } = await load();
  const archive = (() => {
    const capturedCells = Object.freeze(Array.from({ length: 9 }, (_, i) => cell(11, i)));
    let reads = 0;
    return { count: () => reads, readSelected(index) {
      assert.equal(reads, 0, 'the archive permits one read');
      reads++;
      return { kind: 'RECORDED_T0_CELL_READ', index, value: capturedCells[index],
        recordedAt: 0, availableAt: 1, readAt: 1, cost: 1 };
    } };
  })();
  const prior = analyzeTrace(PRIMARY_TASK); // No archive handle or hidden state enters this function.
  assert.equal(archive.count(), 0);
  assert.equal(prior.selectedProbeIndex, 1);
  const read = archive.readSelected(prior.selectedProbeIndex);
  assert.throws(() => applyRecordedCellRead(prior, { ...read, index: 0 }), /selected archived/);
  const posterior = applyRecordedCellRead(prior, read);
  assert.equal(archive.count(), 1);
  assert.equal(read.value, 1);
  assert.equal(posterior.status, 'AMBIGUOUS');
  assert.equal(posterior.candidateInitialStates.length, 72);
  assert.deepEqual(posterior.targetCounts, { zero: 28, one: 44 });
  assert.equal(posterior.structuralAmbiguity.opposingPairs, 1232);
  assert.equal(posterior.uniformPrior.optimalErrors, 28);
  assert.ok(posterior.candidateInitialStates.includes(11));
  assert.throws(() => applyRecordedCellRead(prior, read), /already read/);
});

test('q can be unique while the initial state remains unknown; contradiction has its own result', async () => {
  const { analyzeTrace } = await load();
  const uniqueTask = { observations: Array.from({ length: 8 }, (_, offset) =>
    ({ time: 0, index: offset + 1, value: 0 })), target: { time: 2, index: 4 } };
  const unique = analyzeTrace(uniqueTask);
  assert.deepEqual(unique.candidateInitialStates, [0, 1]);
  assert.equal(unique.status, 'MODEL_UNIQUE');
  assert.equal(unique.modelUniqueValue, 0);
  assert.equal(unique.counterpair, null);
  const inconsistent = analyzeTrace({ observations: [
    { time: 0, index: 4, value: 0 }, { time: 0, index: 4, value: 1 }
  ], target: { time: 2, index: 1 } });
  assert.equal(inconsistent.status, 'INCONSISTENT');
  assert.deepEqual(inconsistent.candidateInitialStates, []);
  assert.equal(inconsistent.modelUniqueValue, null);
  assert.equal(inconsistent.uniformPrior, null);
});

test('unsupported times, hidden-state inputs and malformed measurements are rejected', async () => {
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK } = await load();
  assert.throws(() => analyzeTrace({ ...PRIMARY_TASK, hiddenState: 11 }), /unsupported field/);
  assert.throws(() => analyzeTrace({ observations: [{ time: 2, index: 4, value: 0 }],
    target: { time: 2, index: 1 } }), /Observation time/);
  assert.throws(() => analyzeTrace({ observations: [{ time: 0, index: 9, value: 0 }],
    target: { time: 2, index: 1 } }), /Cell index/);
  assert.throws(() => analyzeTrace({ observations: Array.from({ length: 19 }, () =>
    ({ time: 0, index: 4, value: 0 })), target: { time: 2, index: 1 } }), /1 to 18/);
  const prior = analyzeTrace(PRIMARY_TASK);
  assert.throws(() => applyRecordedCellRead(prior, { kind: 'RECORDED_T0_CELL_READ',
    index: 1, value: 1, recordedAt: 0, availableAt: 0, readAt: 1, cost: 1 }), /selected archived/);
  assert.throws(() => applyRecordedCellRead(prior, { kind: 'RECORDED_T0_CELL_READ',
    index: 1, value: 1, recordedAt: 0, availableAt: 1, readAt: 1, cost: 1,
    secret: 'must not enter a result' }), /unsupported field/);
});

test('caller proxies cannot switch the validated target, observation or selected archive cell', async () => {
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK } = await load();
  const baseline = analyzeTrace(PRIMARY_TASK);
  let targetReads = 0, observationReads = 0;
  const target = new Proxy({ time: 2, index: 1 }, {
    get(object, key, receiver) {
      if (key === 'index') return ++targetReads === 1 ? 1 : 9;
      return Reflect.get(object, key, receiver);
    }
  });
  const observation = new Proxy({ time: 0, index: 4, value: 0 }, {
    get(object, key, receiver) {
      if (key === 'index') return ++observationReads === 1 ? 4 : 9;
      return Reflect.get(object, key, receiver);
    }
  });
  const prior = analyzeTrace({ observations: [observation, PRIMARY_TASK.observations[1]], target });
  assert.deepEqual(prior.task, baseline.task);
  assert.deepEqual(prior.targetCounts, baseline.targetCounts);
  assert.equal(prior.selectedProbeIndex, baseline.selectedProbeIndex);

  const selected = prior.selectedProbeIndex;
  let indexReads = 0;
  const read = new Proxy({ kind: 'RECORDED_T0_CELL_READ', index: selected, value: 0,
    recordedAt: 0, availableAt: 1, readAt: 1, cost: 1 }, {
    get(object, key, receiver) {
      if (key === 'index') return ++indexReads === 1 ? selected : 2;
      return Reflect.get(object, key, receiver);
    }
  });
  const posterior = applyRecordedCellRead(prior, read);
  assert.equal(posterior.measurement.index, selected);
  assert.equal(posterior.candidateInitialStates.length, prior.probes[selected].bins[0].count);
  assert.deepEqual(posterior.targetCounts,
    { zero: prior.probes[selected].bins[0].target0, one: prior.probes[selected].bins[0].target1 });
});

test('accessor input is rejected before the one archive read is consumed', async () => {
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK } = await load();
  const target = { time: 2 };
  Object.defineProperty(target, 'index', { enumerable: true, get: () => 1 });
  assert.throws(() => analyzeTrace({ observations: PRIMARY_TASK.observations, target }), /accessors are unsupported/);

  const prior = analyzeTrace(PRIMARY_TASK);
  const read = { kind: 'RECORDED_T0_CELL_READ', index: prior.selectedProbeIndex, value: 0,
    recordedAt: 0, availableAt: 1, readAt: 1, cost: 1 };
  Object.defineProperty(read, 'value', { enumerable: true, get: () => 0 });
  assert.throws(() => applyRecordedCellRead(prior, read), /accessors are unsupported/);
  assert.equal(applyRecordedCellRead(prior, { ...read, value: 0 }).measurement.index,
    prior.selectedProbeIndex);
});

test('descriptor-trap reentry cannot consume a selected archive cell twice', async () => {
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK } = await load();
  const prior = analyzeTrace(PRIMARY_TASK);
  const read = { kind: 'RECORDED_T0_CELL_READ', index: prior.selectedProbeIndex, value: 0,
    recordedAt: 0, availableAt: 1, readAt: 1, cost: 1 };
  let nested = null;
  const proxy = new Proxy(read, {
    ownKeys(target) {
      nested = applyRecordedCellRead(prior, read);
      return Reflect.ownKeys(target);
    }
  });
  assert.throws(() => applyRecordedCellRead(prior, proxy), /already read/);
  assert.equal(nested.candidateInitialStates.length, prior.probes[read.index].bins[read.value].count);
  assert.throws(() => applyRecordedCellRead(prior, read), /already read/);
});

test('post-read proof uses private original candidates, not a forged or mutated report', async () => {
  const { analyzeTrace, applyRecordedCellRead, PRIMARY_TASK } = await load();
  const prior = analyzeTrace(PRIMARY_TASK);
  const read = { kind: 'RECORDED_T0_CELL_READ', index: 1, value: 1,
    recordedAt: 0, availableAt: 1, readAt: 1, cost: 1 };
  assert.throws(() => applyRecordedCellRead({ ...prior }, read), /live complete/);
  prior.candidateInitialStates = [0];
  prior.selectedProbeIndex = 0;
  prior.task.target.index = 0;
  const posterior = applyRecordedCellRead(prior, read);
  assert.equal(posterior.status, 'AMBIGUOUS');
  assert.equal(posterior.candidateInitialStates.length, 72);
  assert.deepEqual(posterior.targetCounts, { zero: 28, one: 44 });
});
