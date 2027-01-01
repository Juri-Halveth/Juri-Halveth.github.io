'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const {validateSiteCatalog,validateCatalogMembership,renderDirectory}=require('../tools/site-catalog.cjs');
const {refresh}=require('../tools/refresh-public-heads.cjs');
const root=path.resolve(__dirname,'..');
const catalog=require('../data/site-catalog.json');
const read=route=>new JSDOM(fs.readFileSync(path.join(root,route,'index.html'),'utf8')).window.document;

test('localized profiles and CV lead to a three-input comparison',()=>{
 const script=fs.readFileSync(path.join(root,'gegenprobe.js'),'utf8');
 for(const prefix of ['','en/','ru/']){
  const url='https://juri-halveth.github.io/'+prefix;
  const href=read(prefix+'profil/').querySelector('#vergleich a').getAttribute('href');
  assert.equal(new URL(href,url+'profil/').href,url+'arbeiten/#gegenprobe');
  const dom=new JSDOM(read(prefix+'arbeiten/').documentElement.outerHTML,{runScripts:'outside-only'});
  const w=dom.window, panel=w.document.querySelector('#gegenprobe');
  const src=w.document.querySelector('script[src$="/gegenprobe.js"]').getAttribute('src');
  assert.equal(new URL(src,url+'arbeiten/').href,'https://juri-halveth.github.io/gegenprobe.js');
  const fields=[...panel.querySelectorAll('select')], status=panel.querySelector('output');
  assert.equal(fields.length,3);
  assert.equal(status.textContent,status.dataset.conflict);
  w.eval(script);
  assert.ok(fields.every(field=>!field.disabled));
  for(let n=0;n<27;n++){
   fields.forEach((field,i)=>field.selectedIndex=Math.floor(n/3**i)%3);
   fields[0].dispatchEvent(new w.Event('change',{bubbles:true}));
   const ids=fields.map(f=>f.selectedIndex);
   const expected=ids.includes(0)&&ids.includes(1)?'conflict':ids.includes(2)?'open':'agree';
   assert.equal(status.dataset.state,expected);
   assert.equal(status.textContent,status.dataset[expected]);
  }
  w.close();
 }
 assert.ok(fs.readFileSync(path.join(root,'profil/CV-Juri-Halveth.md'),'utf8').includes('/arbeiten/#gegenprobe'));
});

test('one public source binds 17 repository entries, 15 projects and the 13 active portfolio cards',()=>{
 assert.equal(validateSiteCatalog(catalog),catalog);
 const projects=catalog.projects.filter(p=>p.site.entry_type==='PROJECT');
 assert.equal(projects.length,15);
 assert.equal(catalog.projects.filter(p=>p.site.entry_type==='META').length,2);
 assert.deepEqual(projects.filter(p=>p.site.editorial_state==='WITHDRAWN_FROM_PORTFOLIO').map(p=>p.id).sort(),['halveth-morrowind-genesis','halveth-unreal']);
 const lab=fs.readFileSync(path.join(root,'universum/data/catalog.js'),'utf8');
 assert.equal(lab,'window.HALVETH_CATALOG =\n'+JSON.stringify(catalog,null,2)+';\n');
 for(const lang of ['','en/','ru/']){
  const doc=read(lang+'arbeiten/');
  assert.equal(doc.querySelectorAll('#repositories').length,1);
  const cards=[...doc.querySelectorAll('.directory-project')];
  assert.equal(cards.length,13);
  assert.equal(new Set(cards.map(c=>c.dataset.project)).size,13);
  assert.equal(doc.querySelectorAll('.directory-meta li').length,2);
  assert.ok(doc.querySelector('.category-toggle summary'));
  for(const card of cards){
   const p=catalog.projects.find(row=>row.id===card.dataset.project);
   assert.equal(p.site.editorial_state,'CURRENT');
   const values=Array.from(card.querySelectorAll('.visitor-guide dd'),node=>node.textContent);
   const guide=p.site.visitor_guide[lang.slice(0,2)||'de'];
   assert.deepEqual(values,[guide.audience,guide.start,guide.scope]);
   const expected=p.id==='lernstudio'?'https://gratis-lernen.de/#home':
    p.id==='halveth-scarlet'&&lang?`${p.url}?lang=${lang.slice(0,2)}`:p.url;
   assert.equal(card.querySelector('.directory-actions .button').getAttribute('href'),expected);
   const source=card.querySelector('.directory-actions [data-pinned-source]');
   assert.equal(source.getAttribute('href'),p.source_url);
   if(p.site.revision){assert.ok(source.textContent.includes(p.site.revision.slice(0,7)));assert.ok(source.textContent.includes(p.site.revision_observed_at));}
   else assert.ok(source.textContent.length>12);
   if(!lang&&p.site.status==='BROWSER_ENTRY')assert.equal(card.querySelector('.work-kind').textContent,'Im Browser verfügbar');
  }
 }
});

test('a synthetic public HEAD refresh can build against the unchanged older site snapshot',()=>{
 const selected=require('../data/projects.json'),snapshot=require('../data/public-repositories.json');
 const metadata=Object.fromEntries([...new Set([...selected.projects.map(p=>p.id),...snapshot.repositories.map(p=>p.name)])].map(id=>[id,{private:false,visibility:'public',sha:'a'.repeat(40)}]));
 const before=JSON.stringify(catalog);
 const next=refresh(selected,snapshot,metadata,'2026-11-02T12:00:00Z');
 assert.equal(next.projects.sourceDate,'2026-11-02');
 assert.notEqual(next.projects.projects[0].revision,catalog.projects.find(p=>p.id===next.projects.projects[0].id).site.revision);
 assert.equal(validateCatalogMembership(catalog,next.projects,next.repos),true);
 assert.equal(JSON.stringify(catalog),before);
 const missing=structuredClone(next.projects);missing.projects[0].id='missing-public-id';
 assert.throws(()=>validateCatalogMembership(catalog,missing,next.repos),/identity missing/);
});

test('SCARLET direct actions preserve the requested language in the directory',()=>{
 for(const [route,lang] of [['arbeiten/','de'],['en/arbeiten/','en'],['ru/arbeiten/','ru']]){
  const doc=read(route);
  const url=new URL(doc.querySelector('[data-project="halveth-scarlet"] .directory-actions .button').getAttribute('href'));
  assert.equal(url.pathname,'/halveth-scarlet/');
  assert.equal(url.searchParams.get('lang'),lang==='de'?null:lang);
 }
});

test('SCARLET exposes its two distinct 68-entity rooms without a duplicate project card',()=>{
 const scarlet=catalog.projects.find(p=>p.id==='halveth-scarlet');
 assert.deepEqual(scarlet.site.subspaces.map(row=>row.id),['entity-space-1001','entity-wave']);
 for(const [route,lang] of [['arbeiten/','de'],['en/arbeiten/','en'],['ru/arbeiten/','ru']]){
  const doc=read(route);
  assert.equal(doc.querySelectorAll('[data-project="halveth-scarlet"]').length,1);
  const links=[...doc.querySelectorAll('[data-project="halveth-scarlet"] .directory-subspaces a')];
  assert.equal(links.length,2);
  for(const [index,link] of links.entries()){
   const url=new URL(link.href);
   const source=scarlet.site.subspaces[index];
   assert.equal(url.pathname,'/halveth-scarlet/entities/');
   assert.equal(url.searchParams.get('lang'),lang==='de'?null:lang);
   assert.equal(url.searchParams.get('view'),index===1?'chain':null);
   assert.equal(url.hash,index===1?'#scarlet':'');
   assert.ok(link.textContent.includes(source.label[lang]));
  }
 }
});

test('published Forschungslabor 1001 doors opens from its own project without changing the catalog count',()=>{
 const research=catalog.projects.find(p=>p.id==='halveth-forschungslabor');
 const doors=research.site.subspaces[0];
 assert.equal(doors.id,'number-doors-1001');
 assert.equal(doors.availability,'PUBLISHED');
 assert.equal(doors.published_at,'2026-11-03');
 assert.equal(doors.url,'https://juri-halveth.github.io/halveth-forschungslabor/branches/1001-doors/');
 assert.equal(doors.source_revision,'459f292df235550717d03c275a573a28abd269bb');
 for(const route of ['arbeiten/','en/arbeiten/','ru/arbeiten/']){
  const doc=read(route);
  assert.equal(doc.querySelectorAll(`[data-project="${research.id}"]`).length,1);
  assert.equal(doc.querySelector(`[data-project="${research.id}"] .directory-subspaces a`).href,doors.url);
 }
 const held=structuredClone(catalog);
 const candidate=held.projects.find(p=>p.id===research.id).site.subspaces[0];
 candidate.availability='PENDING_PUBLICATION';delete candidate.published_at;
 assert.equal(validateSiteCatalog(held),held);
 for(const lang of ['de','en','ru']){
  const page=new JSDOM(renderDirectory(held,lang)).window.document;
  assert.equal(page.querySelector(`[data-project="${research.id}"] .directory-subspaces`),null);
 }
});

test('Seedspace opens as a separate capsule scene while LUCINET retains its local guide action',()=>{
 const nova=catalog.projects.find(p=>p.id==='lucinet-seedspace');
 const scene=nova.site.subspaces[0];
 assert.equal(nova.site.status,'SOURCE_AND_GUIDE');
 assert.equal(nova.url,'https://github.com/Juri-Halveth/lucinet-seedspace');
 assert.equal(scene.id,'seedspace-capsules');
 assert.equal(scene.url,'https://juri-halveth.github.io/lucinet-seedspace/');
 assert.equal(scene.source_revision,'66e13a7b6bc7976963ec5d26ad055232fa57ab3a');
 assert.equal(scene.observed_at,'2026-11-03');
 assert.equal(scene.availability,'PUBLISHED');
 for(const [route,lang] of [['arbeiten/','de'],['en/arbeiten/','en'],['ru/arbeiten/','ru']]){
  const doc=read(route);
  const cards=doc.querySelectorAll('[data-project="lucinet-seedspace"]');
  assert.equal(cards.length,1);
  assert.equal(cards[0].querySelector('.directory-actions .button').href,nova.url);
  const links=cards[0].querySelectorAll('.directory-subspaces a');
  assert.equal(links.length,1);
  assert.equal(links[0].href,scene.url);
  assert.ok(links[0].textContent.includes(scene.label[lang]));
 }
});

test('catalog rejects duplicate identity, wrong source revision, URL origin and withdrawn reentry',()=>{
 const bad=change=>{const copy=structuredClone(catalog);change(copy);assert.throws(()=>validateSiteCatalog(copy));};
 bad(x=>x.projects[1].id=x.projects[0].id);
 bad(x=>x.projects[0].source_url='https://github.com/Juri-Halveth/halveth-scarlet/tree/main');
 bad(x=>x.projects[0].url='javascript:alert(1)');
 bad(x=>x.projects[0].site.status='SOURCE_AND_GUIDE');
 bad(x=>x.source_date='2026-02-30');
 bad(x=>x.inventory_observed_at='2026-02-30');
 bad(x=>x.inventory_counts.owner_repositories=28);
 bad(x=>x.inventory_counts.public_pages=19);
 bad(x=>x.projects[0].site.revision_observed_at='2026-02-30');
 bad(x=>x.projects.find(p=>p.id==='halveth-tresor').site.release_tag='v2.0.0');
 bad(x=>x.projects.find(p=>p.id==='halveth-tron-security-lab').site.pr_number=2);
 bad(x=>x.projects.find(p=>p.id==='halveth-unreal').site.editorial_state='CURRENT');
 bad(x=>x.projects[0].site.subspaces[0].url='https://example.com/halveth-scarlet/entities/');
 bad(x=>x.projects[0].site.subspaces[0].source_revision='a'.repeat(40));
 bad(x=>x.projects[0].site.subspaces[0].label.en='');
 bad(x=>x.projects.find(p=>p.id==='halveth-forschungslabor').site.subspaces[0].url='https://example.com/1001-doors/');
 bad(x=>x.projects.find(p=>p.id==='halveth-forschungslabor').site.subspaces[0].source_url='https://github.com/Juri-Halveth/halveth-forschungslabor/blob/main/branches/1001-doors/index.html');
 bad(x=>{delete x.projects.find(p=>p.id==='halveth-forschungslabor').site.subspaces[0].published_at;});
 bad(x=>x.projects.find(p=>p.id==='lucinet-seedspace').site.subspaces[0].url='https://example.com/lucinet-seedspace/');
 bad(x=>x.projects.find(p=>p.id==='lucinet-seedspace').site.subspaces[0].source_url='https://github.com/Juri-Halveth/lucinet-seedspace/blob/main/index.html');
});

test('release, research PR and browser vault actions lead to their stated destinations',()=>{
 const tresor=catalog.projects.find(p=>p.id==='halveth-tresor');
 const tron=catalog.projects.find(p=>p.id==='halveth-tron-security-lab');
 const wallet=catalog.projects.find(p=>p.id==='leviathan-wallet-portal');
 assert.equal(tresor.site.status,'RELEASE_ENTRY');
 assert.equal(tresor.url,'https://github.com/Juri-Halveth/halveth-tresor/releases/tag/v1.8.0');
 assert.match(tresor.site.summary.de,/nicht code-signiert/);
 assert.equal(tron.site.status,'PR_ENTRY');
 assert.equal(tron.url,'https://github.com/Juri-Halveth/halveth-tron-security-lab/pull/1');
 assert.equal(wallet.site.status,'BROWSER_ENTRY');
 assert.equal(wallet.url,'https://juri-halveth.github.io/leviathan-wallet-portal/');
 assert.match(wallet.site.summary.de,/Wallet-Freigabe.*Netzwerkgebühren/);
 for(const lang of ['','en/','ru/']){
  const doc=read(lang+'arbeiten/');
  for(const [id,project] of [['halveth-tresor',tresor],['halveth-tron-security-lab',tron],['leviathan-wallet-portal',wallet]]){
   const card=doc.querySelector(`[data-project="${id}"]`);
   assert.equal(card.querySelector('.directory-actions .button').getAttribute('href'),project.url);
   assert.ok(card.textContent.includes(project.site.summary[lang?lang.slice(0,2):'de']));
   assert.ok(card.querySelector('.work-kind').textContent.trim());
  }
  assert.ok(doc.querySelector('[data-project="halveth-tresor"] .work-kind').textContent.includes('v1.8.0'));
  assert.ok(doc.querySelector('[data-project="halveth-tron-security-lab"] .work-kind').textContent.includes('#1'));
 }
});

test('home has one hero, four distinct direct cards and five primary navigation links in each language',()=>{
 for(const lang of ['','en/','ru/']){
  const doc=read(lang);
  assert.equal(doc.querySelectorAll('main .service-hero').length,1);
  assert.equal(doc.querySelectorAll('main h1').length,1);
  assert.equal(doc.querySelectorAll('main .universe-gateway,main .scene-hero,main .scene-demo-band,main .map-teaser').length,0);
  assert.equal(doc.querySelectorAll('header .primary-nav a').length,5);
  const cards=[...doc.querySelectorAll('[data-featured-project]')];
  assert.equal(cards.length,4);
  assert.equal(new Set(cards.map(c=>c.dataset.featuredProject)).size,4);
  for(const card of cards)assert.ok(card.querySelector('.service-card-actions a.button[href^="https://"]'));
 }
});

test('legacy routes retain distinct destinations and learning cards come from the canonical catalog',()=>{
 const destinations=['audits/','handbuch/','pulsar/','zertifikate/','werkzertifikate/'];
 for(const lang of ['','en/','ru/']){
  const headings=[];
  for(const route of destinations){
   const doc=read(lang+route);
   assert.equal(doc.querySelectorAll('main h1').length,1);
   assert.equal(doc.querySelectorAll('.legacy-destination').length,1);
   assert.ok(doc.querySelector('.legacy-destination a.button'));
   headings.push(doc.querySelector('main h1').textContent);
  }
  assert.equal(new Set(headings).size,destinations.length);
  const learning=read(lang+'lernen/');
  const cards=[...learning.querySelectorAll('.directory-project')];
  assert.equal(cards.length,2);
  assert.deepEqual(cards.map(c=>c.dataset.project).sort(),catalog.projects.filter(p=>p.site.primary_category==='learning'&&p.site.editorial_state==='CURRENT').map(p=>p.id).sort());
  assert.equal(learning.querySelector('.project-finder'),null);
 }
});

test('handbook command retains a bounded horizontal scroll container',()=>{
 const css=fs.readFileSync(path.join(root,'portfolio.css'),'utf8');
 assert.match(css,/\.legacy-destination pre\{[^}]*max-width:100%;overflow-x:auto/);
 assert.match(css,/\.legacy-destination pre code\{[^}]*max-width:100%;overflow-x:auto/);
 assert.match(css,/\.legacy-destination h1\{[^}]*overflow-wrap:anywhere/);
 for(const lang of ['','en/','ru/']){
  const doc=read(lang+'handbuch/');
  assert.ok(doc.querySelector('.legacy-destination pre code'));
 }
});

test('project control inventory retains revision metadata only',()=>{
 const row=require('../data/network-inventory.json').repositories.find(r=>r.name==='halveth-project0-keeper');
 assert.equal(row.description,'');
 assert.equal(row.readme.excerptOmitted,true);
 assert.equal(row.readme.excerpt,'[omitted]');
 assert.deepEqual(row.readme.aliases,[]);
 assert.equal(row.readme.revision,row.head.revision);
});
