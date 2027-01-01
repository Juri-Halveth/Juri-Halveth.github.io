'use strict';

// Each input represents one channel. Identical values can share a source.
function compareReports(values) {
  const present = values.filter(Boolean);
  if (new Set(present).size > 1) return 'conflict';
  if (present.length < values.length) return 'open';
  return 'agree';
}

if (typeof document !== 'undefined') {
  const panel = document.getElementById('gegenprobe');
  if (panel) {
    const controls = Array.from(panel.querySelectorAll('select'));
    const output = panel.querySelector('output');
    const update = () => {
      const result = compareReports(controls.map(control => control.value));
      output.textContent = output.dataset[result];
      output.dataset.state = result;
    };
    controls.forEach(control => { control.disabled = false; });
    panel.querySelector('.review-hint').hidden = false;
    panel.addEventListener('change', update);
    update();
  }
}
