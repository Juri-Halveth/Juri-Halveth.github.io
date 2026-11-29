// Human-readable finite result table for the separate synthetic 3x3 experiment.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function decision(bin) {
  if (bin.count === 0) return { bit: '—', errors: 0 };
  // A tie has the same error count either way; choose zero deterministically.
  return bin.target0 >= bin.target1
    ? { bit: 0, errors: bin.target1 }
    : { bit: 1, errors: bin.target0 };
}

function markdown(result, binding) {
  const total = result.candidateInitialStates.length;
  if (total === 0 || !result.uniformPrior || result.completion !== 'EXHAUSTIVE_512') {
    throw new Error('The primary finite task must have a nonempty exhaustive candidate set');
  }
  const lines = [
    '# LUCINETA T− / T+ · vollständige Probetabelle',
    '',
    `Modell: \`${result.model.id}\`; synthetische 3×3-Welt, B3/S23, dauerhaft toter Außenraum.`,
    `Aufgabe: Beobachtungen \`t0[4]=0\`, \`t1[3]=1\`; Ziel \`q=t2[1]\`. Vollständige Suche: ${result.effort.enumeratedInitialStates} Anfangszustände.`,
    `Kompatible Zustände: ${total}; Zielwert 0: ${result.targetCounts.zero}, Zielwert 1: ${result.targetCounts.one}. Jeder kompatible Anfangszustand trägt im ausdrücklich synthetischen Gleichverteilungsmodell Gewicht \`1/${total}\`.`,
    '',
    '## Alle angebotenen t0-Zellen',
    '',
    `Vor der Auswahl sind nur die deklarierten Beobachtungen, Regel, Ziel und das Probenmenü verfügbar. Die t0-Archivzelle wird erst nach der Auswahl bei t1 einmal gelesen. Die Tabelle verwendet **keinen** tatsächlichen Archivwert.`,
    '',
    '| Zelle | Verfügbar | Antwort | Kandidaten | q=0 | q=1 | Gruppengewicht | Entscheidung | Fehler |',
    '| ---: | :--- | ---: | ---: | ---: | ---: | :--- | ---: | ---: |'
  ];
  for (const probe of result.probes) {
    if (probe.availability === 'ALREADY_OBSERVED') {
      lines.push(`| ${probe.index} | bereits beobachtet | — | — | — | — | — | — | — |`);
      continue;
    }
    for (const bin of probe.bins) {
      const chosen = decision(bin);
      lines.push(`| ${probe.index} | ja | ${bin.value} | ${bin.count} | ${bin.target0} | ${bin.target1} | ${bin.count}/${total} | ${chosen.bit} | ${chosen.errors} |`);
    }
  }
  const selected = result.probes[result.selectedProbeIndex];
  const baseline = result.probes[result.candidateSplitBaseline.selectedProbeIndex];
  const noProbe = Math.min(result.targetCounts.zero, result.targetCounts.one);
  lines.push('', '## Entscheidungsregel und Aufwand', '',
    `Für jede Antwort wird der häufigere Zielwert gewählt; bei Gleichstand deterministisch 0. Ein leeres Antwortfach hat keine Entscheidung. Unter der deklarierten Gleichverteilung ist die Summe der Minderheitszahlen die erwartete Fehlerzahl mal ${total}.`,
    `Ohne weitere Ablesung: ${noProbe}/${total} Fehler. Die zielbezogene Wahl ist Zelle ${selected.index} mit ${selected.uniformMajorityErrors}/${total}; Gleichstände zwischen Proben werden erst nach weniger ungelösten Gegenpaaren und dann nach kleinerer Zellnummer aufgelöst. Die reine Kandidatenbalance wählt Zelle ${baseline.index} mit ${baseline.uniformMajorityErrors}/${total}.`,
    `Rechenarbeit dieses Laufs: ${result.effort.forwardTransitions} Zustandsübergänge, ${result.effort.observationChecks} Beobachtungsprüfungen, ${result.effort.candidateTargetEvaluations} Zielauswertungen und ${result.effort.probeTargetEvaluations} Probe-Ziel-Auswertungen. Vorberechnung ist enthalten.`,
    `Speicher in logischen Einträgen: ${result.t1PreimageCount} Übergangsdatensätze für die t1-Vorfilterung, ${total} Referenzen auf kompatible Datensätze, ${result.probes.length} Probenzeilen und ${total} ausgegebene Kandidaten-IDs. Das sind Algorithmuszähler, keine Byte- oder Laufzeitmessung.`,
    `Ablesekosten: 1 t0-Zelle für die gewählte Probe, höchstens 1 Ablesung. Die hier berechneten Gewichte sind keine empirischen Wahrscheinlichkeiten.`,
    '',
    '## Reproduzierbarkeit', '',
    `Quellstand: \`${binding.commit}\`; Modelldatei SHA-256: \`${binding.sha256}\`; Git-Dateistatus: \`${binding.status}\`.`,
    'Die ausführliche JSON-Ausgabe erzeugt `node tools/run-lucineta-tminus-tplus.cjs`; die Gegenprobe führt `node --test tests/lucineta-tminus-tplus.test.cjs` aus.',
    'Die Zahlen gelten nur für diesen vollständig enumerierten endlichen Modellraum und die genannte Zielzelle.',
    '');
  return lines.join('\n');
}

async function main() {
  if (process.argv.length !== 2 &&
      (process.argv.length !== 4 || process.argv[2] !== '--out')) {
    throw new Error('Usage: node tools/render-lucineta-table.cjs [--out table.md]');
  }
  const root = path.resolve(__dirname, '..');
  const moduleFile = path.join(root, 'universum', 'lucineta', 'tminus-tplus.mjs');
  const { analyzeTrace, PRIMARY_TASK } = await import('../universum/lucineta/tminus-tplus.mjs');
  const result = analyzeTrace(PRIMARY_TASK);
  const binding = {
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    sha256: crypto.createHash('sha256').update(fs.readFileSync(moduleFile)).digest('hex'),
    status: execFileSync('git', ['status', '--porcelain', '--', 'universum/lucineta/tminus-tplus.mjs'],
      { cwd: root, encoding: 'utf8' }).trim() || 'CLEAN'
  };
  const output = markdown(result, binding);
  if (process.argv.length === 4) fs.writeFileSync(path.resolve(process.argv[3]), output, { flag: 'wx' });
  else process.stdout.write(output);
}

if (require.main === module) {
  main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}

module.exports = { markdown, decision };
