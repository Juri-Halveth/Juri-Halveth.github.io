'use strict';

const research = 'https://juri-halveth.github.io/halveth-forschungslabor/wissen/';
const campus = 'https://gratis-lernen.de/#home';
const station = 'https://lucineta.de/quantus/';

const areas = [
  {id: 'lernen', url: campus, icon: '<path d="M5 11h18q7 0 7 6v36q0-6-7-6H5zM55 11H37q-7 0-7 6v36q0-6 7-6h18zM13 21h9M13 29h9M38 21h9M38 29h9"/>',
    de: ['Lernen', 'Digitale Grundlagen üben und den ersten eigenen Befehl ausführen.', 'Lernpfade öffnen', 'Bash · Git · Mathematik'],
    en: ['Learning', 'Practise digital skills and run your first command.', 'Open the learning paths', 'Bash · Git · Mathematics'],
    ru: ['Обучение', 'Освойте цифровые навыки и выполните свою первую команду.', 'Открыть учебные маршруты', 'Bash · Git · Математика']},
  {id: 'forschung', url: research, icon: '<circle cx="30" cy="30" r="18"/><ellipse cx="30" cy="30" rx="25" ry="8" transform="rotate(-35 30 30)"/><circle cx="50" cy="17" r="3"/>',
    de: ['Forschung', 'Ändere eine Regel im Modell. Vergleiche, wie sich das Ergebnis bei gleichem Start verändert.', 'Werkzeugkatalog öffnen', 'JavaScript · Python'],
    en: ['Research', 'Change one rule in a model. Compare the results from the same starting point.', 'Open the research tools', 'JavaScript · Python'],
    ru: ['Исследования', 'Измените одно правило модели. Сравните результаты при одинаковых начальных условиях.', 'Открыть каталог инструментов', 'JavaScript · Python']},
  {id: 'werkzeuge', icon: '<rect x="5" y="10" width="50" height="40" rx="5"/><path d="m14 23 9 7-9 7M31 38h14"/>',
    de: ['Werkzeuge', 'Quellen auf deinem Rechner ordnen und Programmläufe nachvollziehen.', 'Werkzeuge ansehen', 'Python · Bash'],
    en: ['Tools', 'Organise sources on your computer and trace how a program ran.', 'Explore the tools', 'Python · Bash'],
    ru: ['Инструменты', 'Упорядочивайте источники на компьютере и прослеживайте работу программ.', 'Посмотреть инструменты', 'Python · Bash']},
  {id: 'betrieb', url: station, icon: '<path d="m30 4 22 13v26L30 56 8 43V17zM8 17l22 13 22-13M30 30v26M30 4v13l22 13M8 30l22-13"/>',
    de: ['Betrieb', 'Quantus-Blöcke erkunden und den gemeldeten Stand der Station ablesen.', 'Station öffnen', 'Linux · ARM64 · Quantus'],
    en: ['Operations', 'Explore Quantus blocks and read the status reported by the station.', 'Open the station', 'Linux · ARM64 · Quantus'],
    ru: ['Эксплуатация', 'Изучите блоки Quantus и посмотрите, какой статус сообщает станция.', 'Открыть станцию', 'Linux · ARM64 · Quantus']}
];

const labels = {
  de: ['Code. Modelle. Wissen.', 'Werkzeuge ausprobieren, Modelle nachrechnen und Neues lernen.', 'Vier Einstiege', 'Quellen und Projekte', 'Weitere Projekte zum Ausprobieren'],
  en: ['Code. Models. Knowledge.', 'Try a tool, check a model’s results or learn a new skill.', 'Four starting points', 'Sources and projects', 'More projects to try'],
  ru: ['Код. Модели. Знания.', 'Попробуйте инструмент, проверьте расчёт модели или освойте новый навык.', 'Четыре направления', 'Источники и проекты', 'Другие проекты']
};

function renderWindows(lang, prefix) {
  return areas.map(area => {
    const [title, description, action, tech] = area[lang];
    const href = area.url || prefix + 'arbeiten/#group-software';
    return `<a class="halveth-window" id="${area.id}" href="${href}">
      <div class="window-bar"><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><span>${tech}</span></div>
      <svg class="window-symbol" viewBox="0 0 60 60" aria-hidden="true" focusable="false">${area.icon}</svg>
      <h2>${title}</h2><p>${description}</p><span class="window-action">${action} <span aria-hidden="true">↗</span></span></a>`;
  }).join('\n');
}

module.exports = {campus, research, labels, renderWindows};
