'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const {JSDOM}=require('jsdom')
const dir=join(__dirname,'..','netzlabor')
const load=f=>readFileSync(join(dir,f),'utf8')
test('Netzlabor | all four downloads agree with the digest list',()=>{
 const rows=load('download/SHA256SUMS.txt').trim().split('\n')
 const names=['lucineta-linux-x64','lucineta.rs','Netzlabor.xlsx','zeit.csv']
 assert.equal(rows.length,names.length)
 for(const [i,name] of names.entries()){
   const path='download/'+name
   const sum=createHash('sha256').update(readFileSync(join(dir,path))).digest('hex')
   assert.equal(rows[i],sum+'  '+name)
   assert.ok(load('index.html').includes('href="'+path+'"'))
 }
})
test('Netzlabor | time model vs Rust and stable IDs in four views',()=>{
 const dom=new JSDOM(load('index.html'),{runScripts:'outside-only'})
 try{
  const {window:w}=dom
  w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}})
  const {snapshot,count}=w.eval(load('befunde.js')+'\n'+load('labor.js')+'\n;({snapshot,count})')
  const rows=load('download/zeit.csv').trim().split('\n').slice(1)
  assert.equal(rows.length,101)
  for(const [i,line] of rows.entries()){
   const n=Math.min(90,i)
   assert.equal(line,[i,...count(i,200)].join(','))
   assert.equal(line,[i,n,n,200-2*n].join(','))
  }
  assert.equal(count(7,20).join(','),'2,0,18')
  assert.equal(count(7,40).join(','),'2,2,36')
  const {source,observations}=snapshot()
  assert.equal(new Set(source.map(s=>s.id)).size,200)
  assert.equal(Object.keys(observations).length,4)
  for(const v of Object.values(observations)){
   assert.equal(v.length,200)
   v.forEach(({id,x,y,depth},i)=>{
    assert.equal(id,source[i].id)
    assert.ok([x,y,depth].every(Number.isFinite))
   })
  }
 }finally{dom.window.close()}
})
