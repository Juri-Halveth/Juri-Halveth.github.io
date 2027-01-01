'use strict'
// HALVETH Field Difference Lab, Apache-2.0. Adapted projections, see NOTICE.txt.
const $=s=>document.getElementById(s), cv=$('model'), ctx=cv.getContext('2d')
const colors=['#76efce','#ffad75','#647f91'],names=['QBQ','GNR','Frei']
const views=['eye','vortex','corridor','thrust']
let mode=0,n=200,yaw=-.48,tilt=.48,select=0,coords=[],down=null
function owner(t,p){
  const k=Math.min(90,p), ring=Math.floor(t/40)
  const on=Math.floor(k/5)+Number((2*ring)%5<k%5)
  return t%20<on?Math.floor(t/20)%2:2
}
function count(p,span){
  const totals=[0,0,0]
  for(let i=0;i<span;i++) totals[owner(i,p)]++
  return totals
}
function point(i){
  const ring=Math.floor(i/40), phi=(i%40)*Math.PI/20+yaw
  const x=.81*Math.cos(phi),y=.245*(2-ring),z=.81*Math.sin(phi)
  const a=Math.cos(tilt)*y-Math.sin(tilt)*z, b=Math.cos(tilt)*z+Math.sin(tilt)*y
  const roll=.35
  return {id:i,x:x*Math.cos(roll)-a*Math.sin(roll),y:x*Math.sin(roll)+a*Math.cos(roll),z:b,brightness:i>=n?.14:owner(i,+$('dial').value)===2?.52:1}
}
function project([x,y,z], view, yaw = 0, pitch = 0) {
  switch (view) {
    case 'eye': return [x,y,z];
    case 'vortex': return [.82*x+.57*z,.32*x-.46*z+.83*y,-.47*x+.69*z+.55*y];
    case 'corridor': return [x*1.2/(2.6-z),y*1.2/(2.6-z),z];
    case 'thrust': return [z,y,x];
    case 'top': return [x,-z,y];
    case 'bottom': return [x,z,-y];
    case 'orbit': {
      const a = x*Math.cos(yaw)+z*Math.sin(yaw), b = -x*Math.sin(yaw)+z*Math.cos(yaw);
      return [a,y*Math.cos(pitch)-b*Math.sin(pitch),y*Math.sin(pitch)+b*Math.cos(pitch)];
    }
    default: throw Error('Unbekannte Perspektive');
  }
}
function observation({id,x,y,z,brightness},v){
  const [u,w,depth]=project([x,y,z],views[v])
  return {id,x:u,y:w,depth,brightness}
}
function snapshot(){
  const source=Array.from({length:200},(_,i)=>point(i))
  return {contract:'halveth-perspective-corridor/0.1.0',evidenceKind:'USER_SUPPLIED_SIMULATED',source,observations:Object.fromEntries(views.map((v,i)=>[v,source.map(p=>observation(p,i))]))}
}
function draw(){
  const width=cv.clientWidth,height=cv.clientHeight,ratio=Math.min(devicePixelRatio||1,2)
  if(cv.width!==Math.round(width*ratio)||cv.height!==Math.round(height*ratio)){
    cv.width=Math.round(width*ratio);cv.height=Math.round(height*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height)
  const p=+$('dial').value, obs=snapshot().observations[views[mode]]
  const scale=Math.min(width,height)*(mode===2?.88:.51)
  const screen=o=>[width*.5+scale*o.x,height*.5-scale*o.y]
  ctx.lineCap='round'
  ctx.fillStyle='#849ea328'
  for(let x=width/2%24;x<width;x+=24)for(let y=height/2%24;y<height;y+=24)ctx.fillRect(x,y,1,1)
  coords=obs.map(o=>screen(o))
  function trace(x,y,c,size,alpha){
    ctx.globalAlpha=alpha;ctx.strokeStyle=c;ctx.lineWidth=size;ctx.beginPath()
    ctx.moveTo(...x);ctx.lineTo(...y);ctx.stroke()
  }
  obs.forEach(({id})=>{
    if(id<160)trace(coords[id],coords[id+40],'#c3f5ff',.7,id%5===0?.19:.065)
    trace(coords[id],coords[id%40===39?id-39:id+1],'#789aab',1,.29)
  })
  const w=Math.min(width,height)/400
  for(const {id,brightness,depth} of obs.sort((a,b)=>a.depth-b.depth)){
    const pos=coords[id], to=coords[id%40===39?id-39:id+1], last=coords[id%40===0?id+39:id-1]
    const vector=to.map((c,i)=>(c-last[i])*.16)
    const a=pos.map((c,i)=>c-vector[i]), b=pos.map((c,i)=>c+vector[i])
    const idx=owner(id,p),col=colors[idx],alpha=Math.min(1,brightness*(.94+.28*depth))
    const thick=w*(idx===2?3:6)*(.92+.26*depth)
    if(idx!==2)for(let j=4;j>0;j--)trace(a,b,col,thick*(1+j*1.12),alpha*(5-j)*.025)
    trace(a,b,col,thick,alpha)
    if(idx!==2)trace(a,b,'#ffffff',thick*.27,alpha*.67)
  }
  ctx.globalAlpha=1
  const [x,y]=coords[select];ctx.beginPath();ctx.arc(x,y,9,0,2*Math.PI);ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke()
  $('sel').textContent='Sek. '+(select+1)+' / '+names[owner(select,p)]+' · Ring '+(1+Math.floor(select/40))
}
function run(){
  const p=+$('dial').value,[q,g,f]=count(p,n)
  $('number').textContent=p+' %'
  for(const [i,t] of ['q','g','f'].entries())$(t).textContent=[q,g,f][i]+' s'
  $('result').textContent=(!p?'Das Zeitbudget ist null. Beide Netzwerke pausieren.':q!==g?'Im ersten Fenster hat nur QBQ Zeit. GNR kommt im zweiten Fenster an die Reihe.':'Beide Netzwerke erhalten je '+q+' Sekunden.')+' Der aktive Anteil beträgt '+((q+g)*100/n).toLocaleString('de-DE')+' % in diesen '+n+' Sekunden.'
  for(const [group,k] of [['views',mode],['span',[20,40,200].indexOf(n)]]){
    Array.from($(group).children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===k)))
  }
  $('viewname').textContent='0'+(mode+1)+' / '+$('views').children[mode].textContent
  draw()
}
$('dial').oninput=run;$('seven').onclick=()=>{$('dial').value=7;run()}
$('reset').onclick=()=>{yaw=-.48;tilt=.48;mode=0;select=0;n=200;$('dial').value=65;run()}
Array.from($('views').children).forEach((b,i)=>b.onclick=()=>{mode=i;run()})
Array.from($('span').children).forEach((b,i)=>b.onclick=()=>{n=[20,40,200][i];select=Math.min(select,n-1);run()})
function pick(e){
  const box=cv.getBoundingClientRect()
  let d=21
  coords.slice(0,n).forEach(([x,y],i)=>{const a=Math.hypot(e.clientX-box.left-x,e.clientY-box.top-y);if(a<d){select=i;d=a}})
}
cv.onpointerdown=e=>{down=[e.clientX,e.clientY,yaw,tilt];cv.setPointerCapture(e.pointerId);pick(e);draw()}
cv.onpointermove=e=>{
  if(down){yaw=down[2]+(e.clientX-down[0])*.009;tilt=down[3]+(e.clientY-down[1])*.009}
  else {const old=select;pick(e);if(old===select)return}
  draw()
}
cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=()=>down=null
cv.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();select=(select+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)+n)%n;draw()}}
const refs=keys=>keys.split(' ').map(k=>sources.find(s=>s[0]===k)).map(([k,name,url])=>'<a class="ref" target="_blank" rel="noopener noreferrer" href="'+url+'">'+k+' · '+name.split(' · ')[1]+' ↗</a>').join(' ')
$('rows').innerHTML=facts.map(([h,a,b,test,qa,gb])=>'<article class="row"><h3>'+h+'</h3><div><b class="a">QUBIQOIN</b><p>'+a+'</p>'+refs(qa)+'</div><div><b class="b">Genoryn</b><p>'+b+'</p>'+refs(gb)+'</div><div class="test"><b>Gegenprobe</b> &nbsp; '+test+'</div></article>').join('')
window.addEventListener('resize',draw)
run()
