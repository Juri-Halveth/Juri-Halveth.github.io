// Finite synthetic T−/T+ experiment. This does not change the 22×16 browser lab.
export const MODEL_ID = 'lucineta-3x3-b3s23-dead-v1';
export const INITIAL_STATES = 512;
const SIDE = 3;
const CELL_COUNT = SIDE * SIDE;
const analysisInternals = new WeakMap();

function bit(state, index) { return (state >>> index) & 1; }

function checkCell(index) {
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) {
    throw new RangeError('Cell index must be an integer from 0 to 8');
  }
}

function checkBit(value) {
  if (value !== 0 && value !== 1) throw new RangeError('Observed cell value must be 0 or 1');
}

// Capture caller data once from own data descriptors. A Proxy may expose one
// value through property access and another later in the calculation.
function snapshotRecord(value, allowed, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).some(key => typeof key !== 'string' || !allowed.includes(key))) {
    throw new TypeError(`${name} contains an unsupported field`);
  }
  const snapshot = {};
  for (const key of allowed) {
    const descriptor = descriptors[key];
    if (!descriptor) continue;
    if (!Object.hasOwn(descriptor, 'value')) throw new TypeError(`${name} accessors are unsupported`);
    snapshot[key] = descriptor.value;
  }
  return snapshot;
}

function snapshotObservations(value) {
  if (!Array.isArray(value)) throw new TypeError('Task requires observations and target');
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value;
  if (!Number.isInteger(length) || length < 1 || length > 18) {
    throw new RangeError('Observation count must be from 1 to 18');
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).some(key => key !== 'length' &&
      (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length))) {
    throw new TypeError('Observations contain an unsupported field');
  }
  return Array.from({ length }, (_, index) => {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
      throw new TypeError('Observation array must contain only own data entries');
    }
    return descriptor.value;
  });
}

export function step3x3(state) {
  if (!Number.isInteger(state) || state < 0 || state >= INITIAL_STATES) {
    throw new RangeError('State must be a nine-bit integer');
  }
  let next = 0;
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const index = y * SIDE + x;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((dx || dy) && nx >= 0 && nx < SIDE && ny >= 0 && ny < SIDE) {
            neighbors += bit(state, ny * SIDE + nx);
          }
        }
      }
      if (neighbors === 3 || (bit(state, index) === 1 && neighbors === 2)) next |= 1 << index;
    }
  }
  return next;
}

function validateTask(task) {
  if (!task || typeof task !== 'object' || Array.isArray(task)) {
    throw new TypeError('Task requires observations and target');
  }
  const input = snapshotRecord(task, ['observations', 'target'], 'Task');
  const target = snapshotRecord(input.target, ['time', 'index'], 'Target');
  if (target.time !== 2) throw new RangeError('Target must be at logical time 2');
  checkCell(target.index);
  const observations = snapshotObservations(input.observations).map(raw => {
    const observation = snapshotRecord(raw, ['time', 'index', 'value'], 'Observation');
    if (observation.time !== 0 && observation.time !== 1) {
      throw new RangeError('Observation time must be 0 or 1');
    }
    checkCell(observation.index);
    checkBit(observation.value);
    return { time: observation.time, index: observation.index, value: observation.value };
  });
  return { observations, target: { time: 2, index: target.index } };
}

function targetSummary(records, targetIndex) {
  const counts = [0, 0];
  let firstZero = null, firstOne = null;
  for (const { state0, state1, state2 } of records) {
    const value = bit(state2, targetIndex);
    counts[value]++;
    const witness = { state0, state1, state2, targetValue: value };
    if (value === 0 && firstZero === null) firstZero = witness;
    if (value === 1 && firstOne === null) firstOne = witness;
  }
  return { counts, firstZero, firstOne };
}

function statusFor(counts) {
  if (counts[0] + counts[1] === 0) return 'INCONSISTENT';
  if (counts[0] === 0 || counts[1] === 0) return 'MODEL_UNIQUE';
  return 'AMBIGUOUS';
}

function probeTable(records, targetIndex, observations) {
  const observedAtT0 = new Set(observations.filter(o => o.time === 0).map(o => o.index));
  const table = [];
  for (let index = 0; index < CELL_COUNT; index++) {
    if (observedAtT0.has(index)) {
      table.push({ index, availability: 'ALREADY_OBSERVED', cost: 0 });
      continue;
    }
    const bins = [{ value: 0, count: 0, target0: 0, target1: 0 },
      { value: 1, count: 0, target0: 0, target1: 0 }];
    for (const { state0, state2 } of records) {
      const value = bit(state0, index);
      const answer = bit(state2, targetIndex);
      bins[value].count++;
      if (answer === 0) bins[value].target0++;
      else bins[value].target1++;
    }
    for (const bin of bins) bin.qStatus = statusFor([bin.target0, bin.target1]);
    table.push({
      index, availability: 'RECORDED_T0_CELL_READ', cost: 1, bins,
      candidateSplit: bins.map(bin => bin.count),
      uniformMajorityErrors: bins.reduce((n, bin) => n + Math.min(bin.target0, bin.target1), 0),
      unresolvedOpposingPairs: bins.reduce((n, bin) => n + bin.target0 * bin.target1, 0)
    });
  }
  return table;
}

function chooseProbe(table) {
  const available = table.filter(probe => probe.availability === 'RECORDED_T0_CELL_READ');
  available.sort((a, b) => a.uniformMajorityErrors - b.uniformMajorityErrors ||
    a.unresolvedOpposingPairs - b.unresolvedOpposingPairs || a.index - b.index);
  return available[0] ?? null;
}

function chooseCandidateSplitBaseline(table) {
  const available = table.filter(probe => probe.availability === 'RECORDED_T0_CELL_READ');
  available.sort((a, b) => Math.max(...a.candidateSplit) - Math.max(...b.candidateSplit) || a.index - b.index);
  return available[0] ?? null;
}

export function analyzeTrace(input) {
  const task = validateTask(input);
  const atT1 = task.observations.filter(o => o.time === 1);
  const atT0 = task.observations.filter(o => o.time === 0);
  const t1Preimages = [];
  let forwardTransitions = 0, observationChecks = 0;
  // T−: enumerate every possible predecessor of the t1 observation, then
  // intersect it with t0 observations. T+: calculate the t2 target afterward.
  for (let state0 = 0; state0 < INITIAL_STATES; state0++) {
    const state1 = step3x3(state0);
    forwardTransitions++;
    const state2 = step3x3(state1);
    forwardTransitions++;
    let fits = true;
    for (const observation of atT1) {
      observationChecks++;
      if (bit(state1, observation.index) !== observation.value) { fits = false; break; }
    }
    if (fits) t1Preimages.push({ state0, state1, state2 });
  }
  const candidateRecords = [];
  for (const record of t1Preimages) {
    let fits = true;
    for (const observation of atT0) {
      observationChecks++;
      if (bit(record.state0, observation.index) !== observation.value) { fits = false; break; }
    }
    if (fits) candidateRecords.push(record);
  }
  const summary = targetSummary(candidateRecords, task.target.index);
  const table = probeTable(candidateRecords, task.target.index, task.observations);
  const status = statusFor(summary.counts);
  const selected = status === 'AMBIGUOUS' ? chooseProbe(table) : null;
  const baseline = status === 'AMBIGUOUS' ? chooseCandidateSplitBaseline(table) : null;
  const result = {
    model: { id: MODEL_ID, grid: [3, 3], rule: 'B3/S23', outside: 'DEAD',
      outsideAtEveryUpdate: true, update: 'SYNCHRONOUS', stateEncoding: 'ROW_MAJOR_LSB_INDEX_0',
      input: 'NONE', disturbance: 'NONE' },
    task, logicalAsOf: 1,
    informationPath: {
      contractStatus: 'DECLARED_SYNTHETIC_EXPERIMENT_CONTRACT',
      capture: { kind: 'HIDDEN_IMMUTABLE_T0_ARCHIVE', recordedAt: 0, cellCount: 9 },
      procedureInputBeforeSelection: 'DECLARED_OBSERVATIONS_RULE_TARGET_AND_PROBE_MENU_ONLY',
      probe: { kind: 'RECORDED_T0_CELL_READ', recordedAt: 0, availableAt: 1,
        readAt: 1, costPerCell: 1, maximumReads: 1 },
      readStatus: 'NOT_READ'
    },
    completion: 'EXHAUSTIVE_512', status,
    t1PreimageCount: t1Preimages.length,
    candidateInitialStates: candidateRecords.map(record => record.state0),
    targetCounts: { zero: summary.counts[0], one: summary.counts[1] },
    modelUniqueValue: status === 'MODEL_UNIQUE' ? Number(summary.counts[1] > 0) : null,
    counterpair: status === 'AMBIGUOUS' ? [summary.firstZero, summary.firstOne] : null,
    probes: table,
    selectionRule: 'MIN_UNIFORM_MAJORITY_ERRORS_THEN_UNRESOLVED_OPPOSING_PAIRS_THEN_INDEX',
    selectedProbeIndex: selected?.index ?? null,
    candidateSplitBaseline: {
      rule: 'MIN_LARGEST_CANDIDATE_BIN_THEN_INDEX', selectedProbeIndex: baseline?.index ?? null,
      selectedUniformMajorityErrors: baseline?.uniformMajorityErrors ?? null,
      selectedLargestBin: baseline ? Math.max(...baseline.candidateSplit) : null
    },
    uniformPrior: candidateRecords.length === 0 ? null : { assumption: 'UNIFORM_OVER_COMPATIBLE_INITIAL_STATES',
      status: 'SYNTHETIC_DECISION_PRIOR_NOT_EMPIRICAL_PROBABILITY',
      initialOptimalErrors: Math.min(...summary.counts), denominator: candidateRecords.length },
    structuralAmbiguity: { opposingPairs: summary.counts[0] * summary.counts[1],
      requiresPrior: false },
    claimCeiling: 'EXACT_FINITE_SYNTHETIC_MODEL_ONLY; READ_IS_OBSERVATION_NOT_CONTROL; NO_SPEED_OR_GENERALITY_CLAIM',
    effort: { enumeratedInitialStates: INITIAL_STATES, forwardTransitions,
      observationChecks, candidateTargetEvaluations: candidateRecords.length,
      probeTargetEvaluations: table.filter(p => p.availability === 'RECORDED_T0_CELL_READ').length * candidateRecords.length,
      transitionCache: 'LOCAL_TO_THIS_EXHAUSTIVE_RUN', preprocessingIncluded: true }
  };
  analysisInternals.set(result, {
    candidateRecords, selectedProbeIndex: selected?.index ?? null,
    targetIndex: task.target.index, readUsed: false
  });
  return result;
}

export function applyRecordedCellRead(analysis, read) {
  const internal = analysis && typeof analysis === 'object' ? analysisInternals.get(analysis) : null;
  if (!internal || internal.selectedProbeIndex === null) {
    throw new TypeError('A live complete ambiguous analysis is required');
  }
  if (internal.readUsed) throw new RangeError('The selected archive cell was already read');
  const measurement = snapshotRecord(read,
    ['kind', 'index', 'value', 'recordedAt', 'availableAt', 'readAt', 'cost'], 'Read');
  if (measurement.kind !== 'RECORDED_T0_CELL_READ' ||
      measurement.index !== internal.selectedProbeIndex || measurement.recordedAt !== 0 ||
      measurement.availableAt !== 1 || measurement.readAt !== 1 || measurement.cost !== 1) {
    throw new RangeError('Read must match the selected archived t0 cell at t1');
  }
  checkBit(measurement.value);
  // A Proxy descriptor trap may re-enter this function while the input is
  // being captured. Only one of those calls may consume the archive read.
  if (internal.readUsed) throw new RangeError('The selected archive cell was already read');
  internal.readUsed = true;
  const records = internal.candidateRecords.filter(record => bit(record.state0, measurement.index) === measurement.value);
  const candidates = records.map(record => record.state0);
  const summary = targetSummary(records, internal.targetIndex);
  return {
    modelId: MODEL_ID, logicalAsOf: 1,
    measurement: { ...measurement, provenance: 'CALLER_DECLARED_UNVERIFIED' },
    status: statusFor(summary.counts), candidateInitialStates: candidates,
    targetCounts: { zero: summary.counts[0], one: summary.counts[1] },
    structuralAmbiguity: { opposingPairs: summary.counts[0] * summary.counts[1], requiresPrior: false },
    modelUniqueValue: statusFor(summary.counts) === 'MODEL_UNIQUE' ? Number(summary.counts[1] > 0) : null,
    counterpair: statusFor(summary.counts) === 'AMBIGUOUS' ? [summary.firstZero, summary.firstOne] : null,
    completion: 'EXHAUSTIVE_FILTER_OF_PRIOR_CANDIDATES',
    claimCeiling: 'CONDITIONAL_ON_CALLER_DECLARED_MEASUREMENT',
    uniformPrior: candidates.length === 0 ? null : { assumption: 'UNIFORM_OVER_REMAINING_COMPATIBLE_INITIAL_STATES',
      status: 'SYNTHETIC_DECISION_PRIOR_NOT_EMPIRICAL_PROBABILITY',
      optimalErrors: Math.min(...summary.counts), denominator: candidates.length },
    effort: { candidateFilterChecks: internal.candidateRecords.length,
      forwardTransitions: 0, transitionCache: 'PRIVATE_PRIOR_RUN_RECORDS', preprocessingIncluded: true }
  };
}

export const PRIMARY_TASK = Object.freeze({
  observations: Object.freeze([Object.freeze({ time: 0, index: 4, value: 0 }),
    Object.freeze({ time: 1, index: 3, value: 1 })]),
  target: Object.freeze({ time: 2, index: 1 })
});
