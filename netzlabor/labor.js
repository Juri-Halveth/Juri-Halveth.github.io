'use strict'
// HALVETH Field Difference Lab, Apache-2.0. Adapted projections, see NOTICE.txt.
const $=s=>document.getElementById(s), cv=$('model'), ctx=cv.getContext('2d')
const colors=['#76efce','#ffad75','#647f91'],names=['QBQ','GNR','Frei']
const views=['eye','vortex','corridor','thrust']
let mode=0,net=2,yaw=-.48,tilt=.48,select=0,coords=[],down=null
// Each model point is exactly half a percentage point. No ordering in time.
function budget(total,q,g,m=2){
  if(![0,1,2].includes(m)||![total,q,g].every(x=>Number.isInteger(x)&&x>=0&&x<=100))throw RangeError('Ungültiges Limit')
  const share=Math.min(total/2,q,g)
  const a=m===0?Math.min(total,q):m===2?share:0
  const b=m===1?Math.min(total,g):m===2?share:0
  return [a,b,100-a-b]
}
function read(){return budget(+$('dial').value,+$('qmax').value,+$('gmax').value,net)}
function fmt(x){return x.toLocaleString('de-DE')+' %'}
function owner(i,parts){
  const rank=(i%40)*5+Math.floor(i/40)
  return rank<parts[0]*2?0:rank<(parts[0]+parts[1])*2?1:2
}
function point(i,parts){
  const ring=Math.floor(i/40), phi=(i%40)*Math.PI/20+yaw
  const x=.81*Math.cos(phi),y=.245*(2-ring),z=.81*Math.sin(phi)
  const a=Math.cos(tilt)*y-Math.sin(tilt)*z, b=Math.cos(tilt)*z+Math.sin(tilt)*y
  const roll=.35
  return {id:i,x:x*Math.cos(roll)-a*Math.sin(roll),y:x*Math.sin(roll)+a*Math.cos(roll),z:b,brightness:owner(i,parts)===2?.52:1}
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
  const parts=read(),source=Array.from({length:200},(_,i)=>point(i,parts))
  return {contract:'halveth-perspective-corridor/0.1.0',evidenceKind:'USER_SUPPLIED_SIMULATED',source,observations:Object.fromEntries(views.map((v,i)=>[v,source.map(p=>observation(p,i))]))}
}
function draw(){
  const width=cv.clientWidth,height=cv.clientHeight,ratio=Math.min(devicePixelRatio||1,2)
  if(cv.width!==Math.round(width*ratio)||cv.height!==Math.round(height*ratio)){
    cv.width=Math.round(width*ratio);cv.height=Math.round(height*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height)
  const p=read(), obs=snapshot().observations[views[mode]]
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
  $('sel').textContent='Anteil '+(select+1)+' / '+names[owner(select,p)]+' · Ring '+(1+Math.floor(select/40))
}
function run(){
  const [q,g,f]=read()
  $('split').innerHTML='<span class=a>QBQ '+fmt(q)+'</span> + <span class=b>GNR '+fmt(g)+'</span> = '+fmt(q+g)
  for(const [i,t] of ['q','g','f'].entries())$(t).textContent=fmt([q,g,f][i])
  $('active').textContent=fmt(q+g)
  for(const id of ['dial','qmax','gmax']){
    $(id+'val').textContent=fmt(+$(id).value)
    $(id).disabled=(id==='qmax'&&net===1)||(id==='gmax'&&net===0)
    $(id).closest('.lim').classList.toggle('inactive',$(id).disabled)
  }
  const total=+$('dial').value
  let reason
  if(net===2){
    reason=q*2===total?'Das Gesamtlimit wird gleich geteilt.':(+$('qmax').value===+$('gmax').value?'Beide Einzellimits begrenzen':(+$('qmax').value<+$('gmax').value?'QBQ begrenzt':'GNR begrenzt'))+' beide Anteile. Vom Gesamtlimit bleiben '+fmt(total-q-g)+' ungenutzt.'
  }else reason='Im Einzelbetrieb zählt die kleinere Grenze aus Gesamtlimit und '+names[net]+'-Limit.'
  $('result').textContent=reason+'  '+fmt(q)+' + '+fmt(g)+' = '+fmt(q+g)+'.'
  for(const [group,k] of [['views',mode],['modes',[2,0,1].indexOf(net)]]){
    Array.from($(group).children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===k)))
  }
  $('viewname').textContent='0'+(mode+1)+' / '+$('views').children[mode].textContent
  draw()
}
for(const id of ['dial','qmax','gmax'])$(id).oninput=run
$('reset').onclick=()=>{yaw=-.48;tilt=.48;mode=0;select=0;net=2;for(const id of ['dial','qmax','gmax'])$(id).value=100;run()}
Array.from($('views').children).forEach((b,i)=>b.onclick=()=>{mode=i;run()})
Array.from($('modes').children).forEach((b,i)=>b.onclick=()=>{net=[2,0,1][i];run()})
function pick(e){
  const box=cv.getBoundingClientRect()
  let d=21
  coords.forEach(([x,y],i)=>{const a=Math.hypot(e.clientX-box.left-x,e.clientY-box.top-y);if(a<d){select=i;d=a}})
}
cv.onpointerdown=e=>{down=[e.clientX,e.clientY,yaw,tilt];cv.setPointerCapture(e.pointerId);pick(e);draw()}
cv.onpointermove=e=>{
  if(down){yaw=down[2]+(e.clientX-down[0])*.009;tilt=down[3]+(e.clientY-down[1])*.009}
  else {const old=select;pick(e);if(old===select)return}
  draw()
}
cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=()=>down=null
cv.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();select=(select+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)+200)%200;draw()}}
const refs=keys=>keys.split(' ').map(k=>sources.find(s=>s[0]===k)).map(([k,name,url])=>'<a class="ref" target="_blank" rel="noopener noreferrer" href="'+url+'">'+k+' · '+name.split(' · ')[1]+' ↗</a>').join(' ')
$('rows').innerHTML=facts.map(([h,a,b,test,qa,gb])=>'<article class="row"><h3>'+h+'</h3><div><b class="a">QUBIQOIN</b><p>'+a+'</p>'+refs(qa)+'</div><div><b class="b">Genoryn</b><p>'+b+'</p>'+refs(gb)+'</div><div class="test"><b>Gegenprobe</b> &nbsp; '+test+'</div></article>').join('')
window.addEventListener('resize',draw)
run()
