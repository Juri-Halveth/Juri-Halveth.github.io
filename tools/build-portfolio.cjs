// Source-available under LICENSES.md. Deterministic static portfolio builder.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {validateProjects,validateRepositorySnapshot}=require('./validate-projects.cjs');
const root=path.resolve(__dirname,'..'),data=validateProjects(JSON.parse(fs.readFileSync(path.join(root,'data/projects.json'),'utf8')));
const {validateMap,renderTechnicalMap,renderMapTeaser,mapCopy}=require('./render-technical-map.cjs');
const {renderSceneShowcase,validateSceneCatalog}=require('./render-showcase.cjs');
const {validateSiteCatalog,validateCatalogMembership,renderHome,renderDirectory,renderProfile,renderLearning,webWork,copy:siteWords}=require('./site-catalog.cjs');
const {renderLegacyDestination,legacyTitle}=require('./render-legacy-destinations.cjs');
const {renderNetworkSearch,renderNetworkBridge,renderNetworkTeaser,networkWords}=require('./render-network-search.cjs');
const sceneCatalog=validateSceneCatalog(JSON.parse(fs.readFileSync(path.join(root,'data/scene-stage.json'),'utf8')),root);
const publicRepositories=validateRepositorySnapshot(JSON.parse(fs.readFileSync(path.join(root,'data/public-repositories.json'),'utf8')));
const siteCatalog=validateSiteCatalog(JSON.parse(fs.readFileSync(path.join(root,'data/site-catalog.json'),'utf8')));
const {renderMotion}=require('./render-motion-page.cjs');
const {renderWorkSamples,evidenceWords}=require('./render-work-samples.cjs');
const {validateResearchIndex,renderResearchOS}=require('./render-research-os.cjs');
const workSamples=JSON.parse(fs.readFileSync(path.join(root,'data/work-samples.json'),'utf8'));
const researchIndex=validateResearchIndex(JSON.parse(fs.readFileSync(path.join(root,'data/research-index.json'),'utf8')));
// A cache address for equivalent LF-normalized CSS, not a raw-file provenance hash.
const showcaseVersion=createHash('sha256').update(fs.readFileSync(path.join(root,'showcase.css'),'utf8').replace(/\r\n/g,'\n')).digest('hex');
// HTML parsing normalizes line endings before the browser checks an inline-style hash.
const researchCss=['portal.css','portfolio.css','showcase.css','research-os.css'].map(name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n?/g,'\n')).join('\n');
if(researchCss.includes('</style'))throw new Error('Inline CSS contains an HTML closing tag');
const researchCssHash=createHash('sha256').update(researchCss).digest('base64');
const mapBytes=fs.readFileSync(path.join(root,'data/technical-map.json'));
const technicalMap=JSON.parse(mapBytes.toString('utf8'));
const {validatePortfolioSelection}=require('./validate-portfolio-selection.cjs');
validatePortfolioSelection([data,sceneCatalog,publicRepositories,workSamples,technicalMap,researchIndex]);
validateCatalogMembership(siteCatalog,data,publicRepositories);
const mapSource=JSON.parse(fs.readFileSync(path.join(root,'data/technical-map-source.json'),'utf8'));
validateMap(technicalMap,mapSource,mapBytes);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy={
 de:{researchNav:'Projekte & Quellen',nav:'Projekte',proof:'Arbeitsproben',contact:'Kontakt',security:'Sicherheitsproblem melden',intro:'Ich baue lokale Software, nachvollziehbare Forschungswerkzeuge und interaktive Lernangebote.',lead:'Hier findest du ausgewählte Anwendungen, Prototypen und technische Modelle — mit Einstieg, Quellcode und erkennbarem Entwicklungsstand.',hero:'Systeme verstehen.<br><em>Welten erschaffen.</em>',eyebrow:'HALVETH · SOFTWARE / INTERAKTION / FORSCHUNG',go:'Arbeit erleben',code:'Quellcode',source:'Quellcode dieser Version',demo:'Anwendung öffnen',groups:{learning:'Lernen, das zugänglich bleibt.',software:'Werkzeuge mit einem klaren Zweck.',games:'Grafik und räumliche Anwendungen.',research:'Modelle zum Prüfen und Weiterbauen.'},label:'AUSGEWÄHLTE TECHNISCHE ARBEITEN',work:'Eine Arbeitsprobe muss etwas zeigen.',workText:'Eine Oberfläche, eine konkrete Funktion oder ein nachvollziehbarer Test ist der Einstieg. Die Projektseiten nennen ihren jeweiligen Umfang. Entwicklung mit KI-Unterstützung gehört zum Arbeitsprozess.',labTitle:'10 Module. Ein lokaler Prüfweg.',labText:'Das Forschungslabor bündelt JavaScript- und Python-Module mit ihren Tests. Bildvergleich, Quellenpakete, Lichtbrechung und explizite Zustandsmodelle sind einzeln zugänglich.',method:'Die Prüfungen beziehen sich auf die implementierten Modelle und mitgelieferten Gegenbeispiele. Ein lokaler Test ersetzt keine externe Produktprüfung.',offer:'Lass uns etwas Brauchbares bauen.',offerText:'Für Softwareentwicklung, technische Prototypen, verständliche Oberflächen oder Lernangebote: Beschreibe Aufgabe, Zielgruppe und gewünschten Umfang.',footer:'Entwicklung mit KI-Unterstützung',scope:'Jede Arbeitsprobe führt zum jeweiligen Quellcode und nennt ihren Entwicklungsstand.',profile:'Arbeitsprofil',motion:'Bewegungsstudie',back:'Zur Übersicht',rights:'Lizenzen & Herkunft'},
 en:{researchNav:'Projects & sources',nav:'Projects',proof:'Work samples',contact:'Contact',security:'Report a security issue',intro:'I build local software, traceable research tools and interactive learning applications.',lead:'Explore selected applications, prototypes and technical models — with entry points, source code and a clear development state.',hero:'Understand systems.<br><em>Build worlds.</em>',eyebrow:'HALVETH · SOFTWARE / INTERACTION / RESEARCH',go:'Experience the work',code:'Source code',source:'Source for this version',demo:'Open application',groups:{learning:'Learning that stays accessible.',software:'Tools with a clear purpose.',games:'Graphics and spatial applications.',research:'Models to test and build on.'},label:'SELECTED TECHNICAL WORK',work:'A work sample should show something.',workText:'Start with an interface, a concrete function or a reproducible test. Each project identifies its scope. AI-assisted development is part of the process.',labTitle:'10 modules. One local test path.',labText:'The research lab brings together JavaScript and Python modules with their tests. Image comparison, source packets, refraction and explicit state models can be inspected separately.',method:'Checks cover implemented models and supplied counterexamples. A local test is not an external product assessment.',offer:'Let’s build something useful.',offerText:'For software development, technical prototypes, understandable interfaces or learning tools: describe the task, audience and desired scope.',footer:'Developed with AI assistance',scope:'Each work sample links to its source code and identifies its development state.',profile:'Professional profile',motion:'Motion study',back:'Overview',rights:'Licences & provenance'},
 ru:{researchNav:'Проекты и источники',nav:'Проекты',proof:'Примеры работы',contact:'Контакты',security:'Сообщить о проблеме безопасности',intro:'Я создаю локальные программы, проверяемые исследовательские инструменты и интерактивные учебные приложения.',lead:'Избранные приложения, прототипы и технические модели — с понятным входом, исходниками и состоянием разработки.',hero:'Понимать системы.<br><em>Создавать миры.</em>',eyebrow:'HALVETH · ПРОГРАММЫ / ИНТЕРАКТИВНОСТЬ / ИССЛЕДОВАНИЯ',go:'Попробовать работы',code:'Исходный код',source:'Исходники этой версии',demo:'Открыть приложение',groups:{learning:'Доступное обучение.',software:'Инструменты с понятной задачей.',games:'Графика и пространственные приложения.',research:'Модели для проверки и развития.'},label:'ИЗБРАННЫЕ ТЕХНИЧЕСКИЕ РАБОТЫ',work:'Пример работы должен что-то показывать.',workText:'Начните с интерфейса, конкретной функции или воспроизводимого теста. Каждый проект описывает свой охват. Разработка с помощью ИИ является частью процесса.',labTitle:'10 модулей. Локальная проверка.',labText:'Лаборатория объединяет модули JavaScript и Python с тестами: сравнение изображений, пакеты источников, преломление света и модели состояний.',method:'Проверки относятся к реализованным моделям и примерам. Локальный тест не заменяет внешнюю проверку продукта.',offer:'Создадим что-то полезное.',offerText:'Для разработки программ, прототипов, понятных интерфейсов или учебных инструментов: опишите задачу, аудиторию и желаемый объём.',footer:'Разработка с поддержкой ИИ',scope:'Каждый пример работы ведёт к исходникам и описывает состояние разработки.',profile:'Профиль',motion:'Исследование движения',back:'Обзор',rights:'Лицензии и происхождение'}
};
const korridotPublicOverlay=JSON.parse(fs.readFileSync(path.join(root,'data/korridot-public-overlay.json'),'utf8'));
// Some system fonts render the north-east arrow as a missing glyph.
// Limit the substitution to decorative link suffixes in rendered HTML.
const linkArrow='<svg class="link-arrow" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 13 13 3M3 3h10v10"/></svg>';
function put(name,text){
 const overlay=korridotPublicOverlay[name];
 if(overlay){
  if(typeof overlay.anchor!=='string'||typeof overlay.fragment!=='string'||!overlay.fragment||text.split(overlay.anchor).length!==2)
   throw Error('KORRIDOT public overlay anchor missing or ambiguous: '+name);
  text=text.replace(overlay.anchor,overlay.fragment+overlay.anchor);
 }
 if(name.endsWith('.html'))text=text.replaceAll('<span aria-hidden="true">↗</span></span></a>',linkArrow+'</span></a>').replaceAll(' ↗</a>',' '+linkArrow+'</a>');
 const p=path.join(root,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,text);
}
// Bind the additive preview's shared runtime bytes without importing private build files.
const materialPreviewDir=path.join(root,'modelle/material-20261117');
if(fs.existsSync(materialPreviewDir)){
 const names=['material-engine.js','material-model.js','material-view.js','narrative-channels.js','models.js','reference-physics.js','doppelacht.js','doppelacht-view.js','doppelacht-source.js'];
 const d8hash=createHash('sha256').update(fs.readFileSync(path.join(materialPreviewDir,'assets/doppelacht.js'))).digest('hex');
 put('modelle/material-20261117/assets/doppelacht-source.js','globalThis.HALVETH_D8_SOURCE = '+JSON.stringify(d8hash)+';\n');
 const bindings=names.map(name=>{const bytes=fs.readFileSync(path.join(materialPreviewDir,'assets',name));return{path:'assets/'+name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};});
 put('modelle/material-20261117/SHARED_SOURCES.json',JSON.stringify({schema:'halveth.public-material-preview-sources.v1',edition:'2026-11-17',claimCeiling:'BYTE_BINDING_NOT_SCIENTIFIC_OR_RUNTIME_PROOF',files:bindings},null,2)+'\n');
 const buildFile=path.join(materialPreviewDir,'assets/build-info.js'),source=fs.readFileSync(buildFile,'utf8');
 const build=JSON.parse(source.slice(source.indexOf('Object.freeze(')+'Object.freeze('.length,source.lastIndexOf(');')));
 for(const name of new Set([...Object.keys(build.sources),'doppelacht.js','doppelacht-view.js','doppelacht-source.js']))build.sources[name]=createHash('sha256').update(fs.readFileSync(path.join(materialPreviewDir,'assets',name))).digest('hex');
 put('modelle/material-20261117/assets/build-info.js','globalThis.HALVETH_BUILD=Object.freeze('+JSON.stringify(build)+');\n');
}
put('universum/data/catalog.js','window.HALVETH_CATALOG =\n'+JSON.stringify(siteCatalog,null,2)+';\n');
const {buildAgentSpace}=require('./build-agent-space.cjs');
buildAgentSpace(root,siteCatalog);
// Keep the project catalog, identities and entry URLs bound to the exact file bytes served by Pages.
const starshipIndex='universum/index.html';
let starshipHtml=fs.readFileSync(path.join(root,starshipIndex),'utf8');
for(const asset of ['data/catalog.js','data/briefs.js','flight-model.js','teaser-manifest.js','app.js']){
 const currentDigest=createHash('sha256').update(fs.readFileSync(path.join(root,'universum',asset))).digest('hex').slice(0,12);
 const prefix='src="'+asset+'?v=';
 const chunks=starshipHtml.split(prefix);
 if(chunks.length!==2||!/^[0-9a-f]{12}"/.test(chunks[1]))throw Error('Expected one versioned Starship script: '+asset);
 starshipHtml=chunks[0]+prefix+currentDigest+chunks[1].slice(12);
}
put(starshipIndex,starshipHtml);
const {search:networkSearch}=require('./build-network-index.cjs').buildNetworkIndex(root);
const routes=['','suche/','profil/','arbeiten/','koennen/','belege/','forschung/','modelle/','audits/','lernen/','motion/','handbuch/','pulsar/','zertifikate/','werkzertifikate/'];
for(const lang of Object.keys(copy)){
 const t=copy[lang],prefix=lang==='de'?'/':`/${lang}/`;
 for(const route of routes){
  const languages = {...Object.fromEntries(Object.keys(copy).map(code => [code, code === 'de' ? '/' : `/${code}/`])), 'x-default': '/'};
  const alternateLinks = Object.entries(languages).map(([code, base]) => `<link rel="alternate" hreflang="${code}" href="https://juri-halveth.github.io${base}${route}">`).join('');
  const legal = {de:['Impressum','Datenschutz'],en:['Legal notice','Privacy'],ru:['Сведения об издателе','Конфиденциальность']}[lang];
  let content='';
  if(!route)content+=renderHome(siteCatalog,lang,networkSearch);
  if(route==='suche/')content+=renderNetworkSearch(networkSearch,lang);
  if(route==='profil/')content+=renderProfile(lang);
  if(route==='arbeiten/'){
   content+=renderDirectory(siteCatalog,lang);
   const anchor='<section class="directory-group shell section"';
   const at=content.indexOf(anchor);if(at<0)throw Error('Directory search insertion anchor missing');
   content=content.slice(0,at)+renderNetworkBridge(lang)+content.slice(at);
  }
  if(route==='modelle/')content+=`<section class="shell section work-intro"><p class="eyebrow">${t.proof}</p><h1>${t.labTitle}</h1><p class="lead">${t.method}</p></section>`+renderSceneShowcase(sceneCatalog,lang)+renderMapTeaser(technicalMap,lang);
  if(route==='modelle/'){
   const material={de:{title:'Material und Kommunikation · Vorschau',text:'Bewegliche Materialelemente, Maßstabsansichten und ein eigener Kommunikationsverlauf. Die bisherigen Laboransichten bleiben erhalten; Modell und Darstellung sind getrennt.',open:'Berechnete Szene öffnen',source:'Quellstand, Grenzen und Lizenzen'},en:{title:'Material and communication · preview',text:'Moving material elements, scale views and a separate communication history. Existing laboratory views remain available; models and rendering are kept separate.',open:'Open the calculated scene',source:'Sources, boundaries and licences'},ru:{title:'Материал и коммуникация · предпросмотр',text:'Подвижные элементы материала, масштабные виды и отдельная история коммуникации. Прежние лаборатории сохранены; модель и отображение разделены.',open:'Открыть расчётную сцену',source:'Источники, границы и лицензии'}}[lang];
   content+=`<section class="shell section work-intro" data-material-preview><p class="eyebrow">HALVETH · 2026.11.17</p><h2>${escape(material.title)}</h2><p class="lead">${escape(material.text)}</p><div class="service-actions"><a class="button" href="/modelle/material-20261117/forschung.html?modell=doppelacht">${escape(material.open)} ↗</a><a class="text-link" href="/modelle/material-20261117/README.md">${escape(material.source)}</a></div></section>`;
  }
  if(route==='koennen/')content+=renderTechnicalMap(technicalMap,lang,mapSource);
  if(route==='belege/')content+=renderWorkSamples(workSamples,lang);
  if(route==='forschung/'){
   const [label,archive]={de:['Werkzeuge im Wissensregister öffnen','Datierte Quellenkarte'],en:['Open the research tool index','Dated source map'],ru:['Открыть каталог инструментов','Карта источников на указанную дату']}[lang];
   content+=`<nav class="shell research-entry-links" aria-label="${t.researchNav}"><a href="https://juri-halveth.github.io/halveth-forschungslabor/wissen/">${label}</a><a href="#source-map">${archive}</a></nav><div id="source-map">${renderResearchOS(researchIndex,lang)}</div>`;
  }
  if(['audits/','handbuch/','pulsar/','zertifikate/','werkzertifikate/'].includes(route))content+=renderLegacyDestination(route,lang,data.projects.find(p=>p.id==='halveth-forschungslabor').revision);
  if(route==='lernen/')content+=renderLearning(siteCatalog,lang);
  if(route==='motion/')content+=renderMotion(lang);
  content+=`<section class="shell project-contact" id="contact" aria-labelledby="contact-title"><h2 id="contact-title">${t.contact}</h2><a href="mailto:info@halveth.de">info@halveth.de</a><a href="https://github.com/Juri-Halveth/Juri-Halveth.github.io/blob/main/SECURITY.md">${t.security}</a></section>`;
  const langs=Object.keys(copy).map(l=>`<a href="${l==='de'?'/':`/${l}/`}${route}" lang="${l}" ${l===lang?'aria-current="page"':''}>${l.toUpperCase()}</a>`).join(' · ');
  const pageTitle=route==='suche/'?networkWords[lang].nav:legacyTitle(route,lang)||(route==='belege/'?evidenceWords[lang].nav:route==='koennen/'?mapCopy[lang].nav:route==='forschung/'?t.researchNav:route==='profil/'?t.profile:route==='modelle/'?siteWords[lang].models:route==='lernen/'?siteWords[lang].group.learning:route==='motion/'?t.motion:route==='arbeiten/'?siteWords[lang].directory:siteWords[lang].headline);
  const html=`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${escape(t.intro)}"><meta name="theme-color" content="#f2f1e9"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"><title>Halveth · ${escape(pageTitle)}</title><link rel="canonical" href="https://juri-halveth.github.io${prefix}${route}">${alternateLinks}<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/portal.css"><link rel="stylesheet" href="/portfolio.css"><link rel="stylesheet" href="/showcase.css">${route==='forschung/'?'<link rel="stylesheet" href="/research-os.css">':''}${['suche/','arbeiten/'].includes(route)?'<link rel="stylesheet" href="/network-search.css"><script type="module" src="/network-search-ui.mjs"></script>':!route?'<link rel="stylesheet" href="/network-search.css">':''}${route==='motion/'?'<link rel="stylesheet" href="/motion.css">':''}${route==='arbeiten/'?'<script type="module" src="/project-finder.mjs"></script><link rel="stylesheet" href="/project-finder.css"><link rel="stylesheet" href="/visitor-corridor.css">':''}${route==='motion/'?'<script src="/motion-core.js" defer></script><script src="/motion-player.js" defer></script>':''}${route==='modelle/'?'<script type="module" src="/scene-stage.mjs"></script>':''}</head><body><a class="skip-link" href="#main">${t.nav}</a><header class="site-header shell"><a class="brand" href="${prefix}"><span class="brand-mark" aria-hidden="true">H</span><span>Halveth</span></a><nav class="primary-nav" aria-label="${lang==='de'?'Hauptnavigation':lang==='en'?'Main navigation':'Главная навигация'}"><a href="${prefix}arbeiten/">${t.nav}</a><a href="https://juri-halveth.github.io/halveth-forschungslabor/wissen/">${{de:"Forschung",en:"Research",ru:"Исследования"}[lang]}</a><a href="https://gratis-lernen.de/#home">${siteWords[lang].group.learning}</a><a href="${prefix}profil/">${t.profile}</a><a href="#contact">${t.contact}</a></nav><span class="language-switch" aria-label="Languages">${langs}</span></header><main id="main">${content}</main><footer class="site-footer shell"><div><strong>Halveth</strong><p>${t.footer}</p><p><time data-project-source-date datetime="${escape(siteCatalog.source_date)}">${escape(siteCatalog.source_date)}</time> · ${lang==='de'?'Stand der kuratierten Auswahl':lang==='en'?'Curated selection snapshot':'Дата редакционной подборки'}</p><p><a href="${prefix}suche/">${networkWords[lang].nav}</a> · <time datetime="${escape(networkSearch.observedAt)}">${escape(networkSearch.observedAt.slice(0,10))}</time></p></div><nav><a href="${prefix}belege/">${evidenceWords[lang].nav}</a><a href="/universum/">Starship Lab</a><a href="https://github.com/Juri-Halveth">GitHub ↗</a><a href="/LICENSES.md">${t.rights}</a><a href="https://halveth.de/impressum.html">${legal[0]}</a><a href="https://halveth.de/datenschutz.html">${legal[1]}</a><a href="${prefix}">${t.back} ↑</a></nav></footer></body></html>\n`;
  // Keep all local resources relative to the generated route.
  const relativeRoot='../'.repeat((lang==='de'?0:1)+(route?1:0))||'./';
  let portableHtml=html.replace(/\b(href|src)="\/([^"]*)"/g,(_,attribute,target)=>`${attribute}="${relativeRoot}${target}"`);
  portableHtml=portableHtml.replace('</head>',`<link rel="alternate" type="application/json" title="HALVETH agent space" href="${relativeRoot}universum/api/space.json"></head>`);
  if(route==='forschung/'){
   const links=['portal.css','portfolio.css','showcase.css','research-os.css'].map(name=>`<link rel="stylesheet" href="${relativeRoot}${name}">`).join('');
   if(!portableHtml.includes(links))throw new Error('Research stylesheet links missing');
   portableHtml=portableHtml.replace(links,`<style>${researchCss}</style>`)
    .replace("style-src 'self';",`style-src 'self' 'sha256-${researchCssHash}';`)
    .replace(`<script src="${relativeRoot}motion-core.js" defer></script><script src="${relativeRoot}landing-motion.js" defer></script>`,'');
  }
  if(route!=='forschung/'){
   const stylesheet=`href="${relativeRoot}showcase.css"`;
   if(!portableHtml.includes(stylesheet))throw new Error('Scene stylesheet link missing');
   portableHtml=portableHtml.replace(stylesheet,`href="${relativeRoot}showcase.css?v=${showcaseVersion}"`);
  }
  put((lang==='de'?'':lang+'/')+route+'index.html',portableHtml);
 }
}
const notFound={
 de:{title:'Seite nicht gefunden',description:'Unter dieser Adresse ist keine Seite veröffentlicht. Die aktuellen Projekte und Arbeitsproben findest du hier.',projects:'Aktuelle Projekte',evidence:'Arbeitsproben'},
 en:{title:'Page not found',description:'No page is published at this address. Explore the current projects and work samples here.',projects:'Current projects',evidence:'Work samples'},
 ru:{title:'Страница не найдена',description:'По этому адресу нет опубликованной страницы. Здесь доступны актуальные проекты и примеры работы.',projects:'Актуальные проекты',evidence:'Примеры работы'}
};
// The fallback is served at arbitrary missing paths, so its recovery links and assets use origin-root URLs.
put('404.html',`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><meta name="theme-color" content="#f2f1e9"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'none'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"><title>404 · Seite nicht gefunden · Halveth</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/portal.css"><link rel="stylesheet" href="/portfolio.css"></head><body><a class="skip-link" href="#main">Zum Inhalt</a><header class="site-header shell"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true">H</span><span>Halveth</span></a><nav aria-label="Languages"><a href="#de" lang="de">Deutsch</a><a href="#en" lang="en">English</a><a href="#ru" lang="ru">Русский</a></nav></header><main id="main" class="shell subpage"><p class="eyebrow">404</p>${Object.entries(notFound).map(([lang,t],i)=>{const prefix=lang==='de'?'/':`/${lang}/`,heading=i?'h2':'h1';return `<section id="${lang}" lang="${lang}"${i?' class="directory-section"':''}><${heading}>${t.title}</${heading}><p class="lead">${t.description}</p><div class="service-actions"><a class="button" href="${prefix}arbeiten/">${t.projects} ↗</a><a class="text-link" href="${prefix}belege/">${t.evidence} ↗</a></div></section>`;}).join('')}</main></body></html>\n`);
put('robots.txt',fs.readFileSync(path.join(root,'data/robots.txt'),'utf8'));
put('llms.txt',[
 '# HALVETH',
 '',
 'Human project entrance: https://juri-halveth.github.io/',
 'Interactive Starship Lab: https://juri-halveth.github.io/universum/',
 'Machine-readable project overview: https://juri-halveth.github.io/universum/api/space.json',
 'Read only the relevant hashed context listed in projects[].path after the overview.',
 'Scope and claim limits: https://juri-halveth.github.io/universum/AGENT_SPACE.md',
 'Static source descriptions do not prove runtime behavior or grant an agent authority.',
 ''
].join('\n'));
put('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(copy).flatMap(l=>routes.filter(r=>!['pulsar/','zertifikate/','werkzertifikate/'].includes(r)).map(r=>'<url><loc>https://juri-halveth.github.io/'+(l==='de'?'':l+'/')+r+'</loc></url>')).join('')+'<url><loc>https://juri-halveth.github.io/universum/</loc></url><url><loc>https://juri-halveth.github.io/universum/lucineta/</loc></url></urlset>\n');
put('profil/CV-Juri-Halveth.md','# Juri\n\nSoftwareentwicklung · interaktive Grafik · Lernangebote\n\nEntwicklung mit KI-Unterstützung.\n\n## Web & Social Media\n\n'+webWork.de.credit+' [Arbeitsprobe VERACHEL](https://juri-halveth.github.io/arbeiten/#verachel) · [Website](https://verachel.de/)\n\n[Projekte und Arbeitsproben](https://juri-halveth.github.io/profil/)\n\n[info@halveth.de](mailto:info@halveth.de)\n');
console.log(`Built ${routes.length*3+1} public pages with 13 curated projects from ${siteCatalog.projects.length} public source entries.`);
