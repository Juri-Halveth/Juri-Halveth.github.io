'use strict';

const webWork = {
  de: {
    category: 'HALVETH · Gegenprobe',
    title: 'Reichen zwei gleiche Meldungen?',
    credit: 'Ich habe ein Modell für drei Meldungen gebaut. Eine einzige Abweichung bleibt auch dann sichtbar, wenn zwei Quellen übereinstimmen.',
    sample: 'Gegenprobe öffnen',
    hint: 'Ändere einen Messwert oder lass ihn weg. Beobachte, wie der Vergleich darauf reagiert.',
    channel: 'Messung', missing: 'Fehlt',
    conflict: 'Widerspruch · Mindestens zwei Werte unterscheiden sich. Die Mehrheit entscheidet hier nichts.',
    open: 'Offen · Mindestens eine Messung fehlt. Die vorliegenden Werte widersprechen sich bisher nicht.',
    agree: 'Übereinstimmung · Alle drei Werte sind gleich. Auch drei Kopien derselben Messung würden so aussehen.',
    note: 'Das Modell vergleicht Werte. Ob die Quellen unabhängig sind, bleibt eine eigene Frage.'
  },
  en: {
    category: 'HALVETH · Cross-check',
    title: 'Are two matching reports enough?',
    credit: 'I built a model that compares three reports. One discrepancy stays visible even when two sources agree.',
    sample: 'Try the cross-check',
    hint: 'Change a reading or leave it out. Watch what happens to the comparison.',
    channel: 'Reading', missing: 'Missing',
    conflict: 'Conflict · At least two values differ. A majority cannot resolve this.',
    open: 'Open · At least one reading is missing. No available readings contradict each other yet.',
    agree: 'Agreement · All three values match. Three copies of the same reading would look identical.',
    note: 'The model compares values. Whether the sources are independent is a separate question.'
  },
  ru: {
    category: 'HALVETH · Сверка',
    title: 'Достаточно ли двух совпадений?',
    credit: 'Я разработал модель для сравнения трёх сообщений. Даже если два источника согласны, расхождение с третьим остаётся видимым.',
    sample: 'Попробовать сверку',
    hint: 'Измените одно показание или уберите его и сравните результат.',
    channel: 'Замер', missing: 'Нет данных',
    conflict: 'Противоречие · Как минимум два значения различаются. Большинство не устраняет расхождение.',
    open: 'Открытый вопрос · Данных недостаточно. Доступные показания пока согласуются.',
    agree: 'Совпадение · Все три значения одинаковы. Три копии одного замера выглядели бы так же.',
    note: 'Модель сравнивает значения. Независимость источников следует проверять отдельно.'
  }
};

function renderReview(lang) {
  const t = webWork[lang];
  const controls = ['12', '12', '15'].map((value, i) =>
    `<label>${t.channel} ${i+1}<select id="report-${i}" disabled>${['12','15',''].map(n =>
      `<option value="${n}"${n === value ? ' selected' : ''}>${n || t.missing}</option>`).join('')}</select></label>`
  ).join('');
  return `<section class="shell section" id="gegenprobe" aria-labelledby="review-title">
    <p class="work-kind">${t.category}</p><h2 id="review-title">${t.title}</h2>
    <p class="review-hint" hidden>${t.hint}</p>
    <div class="readings">${controls}</div>
    <output for="report-0 report-1 report-2" aria-live="polite" data-state="conflict" data-open="${t.open}" data-conflict="${t.conflict}" data-agree="${t.agree}">${t.conflict}</output>
    <p>${t.note}</p></section>
    <script defer src="/gegenprobe.js"></script>`;
}

module.exports = {webWork, renderReview};
