'use strict';

const research = 'https://juri-halveth.github.io/halveth-forschungslabor/wissen/';
const campus = 'https://gratis-lernen.de/#home';
const station = 'https://lucineta.de/quantus/';

const areas = [
  {id: 'lernen', url: campus, icon: '<path d="M5 11h18q7 0 7 6v36q0-6-7-6H5zM55 11H37q-7 0-7 6v36q0-6 7-6h18zM13 21h9M13 29h9M38 21h9M38 29h9"/>',
    de: ['Lernstudio', 'Übe deinen ersten Bash-Befehl oder erkunde eine Satellitenbahn.', 'Übungen öffnen', 'Im Browser'],
    en: ['Lernstudio', 'Try your first Bash command or explore a satellite orbit.', 'Open the exercises', 'In your browser'],
    ru: ['Lernstudio', 'Выполните первую команду Bash или изучите орбиту спутника.', 'Открыть задания', 'В браузере']},
  {id: 'forschung', url: research, icon: '<circle cx="30" cy="30" r="18"/><ellipse cx="30" cy="30" rx="25" ry="8" transform="rotate(-35 30 30)"/><circle cx="50" cy="17" r="3"/>',
    de: ['Forschungslabor', 'Ändere eine Regel im Modell und vergleiche zwei Durchläufe.', 'Experimente ansehen', 'Modelle und Tests'],
    en: ['Research lab', 'Change a rule in a model and compare two runs.', 'Explore experiments', 'Models and tests'],
    ru: ['Лаборатория', 'Измените одно правило модели и сравните два запуска.', 'Открыть эксперименты', 'Модели и тесты']},
  {id: 'werkzeuge', icon: '<rect x="5" y="10" width="50" height="40" rx="5"/><path d="m14 23 9 7-9 7M31 38h14"/>',
    de: ['Lokale Werkzeuge', 'Finde mit LUCINET frühere Notizen und Code auf deinem Rechner wieder.', 'Werkzeuge ansehen', 'Zum Installieren'],
    en: ['Local tools', 'Find earlier notes and code on your computer with LUCINET.', 'Explore the tools', 'Local setup'],
    ru: ['Локальные программы', 'Найдите свои заметки и код на компьютере с помощью LUCINET.', 'Посмотреть программы', 'Для установки']},
  {id: 'betrieb', url: station, icon: '<path d="m30 4 22 13v26L30 56 8 43V17zM8 17l22 13 22-13M30 30v26M30 4v13l22 13M8 30l22-13"/>',
    de: ['LUCINETA', 'Sieh dir in der Quantus-Station einzelne Blöcke und den gemeldeten Netzwerkstand an.', 'Station öffnen', 'Datenansicht'],
    en: ['LUCINETA', 'Explore individual blocks and the network status reported by the Quantus station.', 'Open the station', 'Data viewer'],
    ru: ['LUCINETA', 'Посмотрите отдельные блоки Quantus и состояние сети по данным станции.', 'Открыть станцию', 'Просмотр данных']}
];

const labels = {
  de: ['Software zum Ausprobieren', 'Ich bin Juri. Unter dem Namen HALVETH entwickle ich Lernangebote, interaktive Modelle und Werkzeuge für den eigenen Rechner.', 'Vier Einstiege', 'Quellen und Projekte', 'Weitere Projekte zum Ausprobieren'],
  en: ['Software you can try', 'I’m Juri. I use the name HALVETH for my learning projects, interactive models and tools that run on your computer.', 'Four starting points', 'Sources and projects', 'More projects to try'],
  ru: ['Попробуйте мои проекты', 'Я Юри. Под именем HALVETH я создаю учебные материалы, интерактивные модели и программы для компьютера.', 'Четыре направления', 'Источники и проекты', 'Другие проекты']
};

function renderWindows(lang, prefix) {
  return areas.map(area => {
    const [title, description, action, context] = area[lang];
    const href = area.url || prefix + 'arbeiten/#group-software';
    return `<a class="halveth-window" id="${area.id}" href="${href}">
      <div class="window-bar"><span>${context}</span></div>
      <svg class="window-symbol" viewBox="0 0 60 60" aria-hidden="true" focusable="false">${area.icon}</svg>
      <h2>${title}</h2><p>${description}</p><span class="window-action">${action} <span aria-hidden="true">↗</span></span></a>`;
  }).join('\n');
}

module.exports = {campus, research, labels, renderWindows};
