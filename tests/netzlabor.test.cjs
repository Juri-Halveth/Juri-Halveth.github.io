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
  const {snapshot,budget,owner}=w.eval(load('befunde.js')+'\n'+load('labor.js')+'\n;({snapshot,budget,owner})')
  const rows=load('download/zeit.csv').trim().split('\n').slice(1)
  assert.equal(rows.length,301)
  for(const line of rows){
   const [t,a,b,q,g,f]=line.split(',').map(Number)
   const parts=budget(t,a,b)
   assert.equal(parts.join(),[q,g,f].join())
   const counts=[0,0,0]
   for(let i=0;i<200;i++)counts[owner(i,parts)]+=.5
   assert.equal(counts.join(),parts.join())
  }
  assert.equal(budget(100,100,100).join(),'50,50,0')
  assert.equal(budget(65,100,100).join(),'32.5,32.5,35')
  assert.equal(budget(100,12,95).join(),'12,12,76')
  assert.equal(budget(100,0,95).join(),'0,0,100')
  assert.equal(budget(100,100,0,0).join(),'100,0,0')
  assert.equal(budget(100,0,100,1).join(),'0,100,0')
  assert.throws(()=>budget(101,50,50))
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
