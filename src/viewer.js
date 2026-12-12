import * as T from './three.module.js'
import {icon} from './icons.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const material=(color,metalness=.22,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness})
function obj(group,geo,mat,x=0,y=0,z=0){
 const o=new T.Mesh(geo,mat);o.position.set(x,y,z);group.add(o);return o
}
function scene(canvas,run){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
 renderer.outputColorSpace=T.SRGBColorSpace
 const root=new T.Scene(), cell=new T.Group(), zoomed=new T.Group()
 root.add(cell,zoomed,new T.HemisphereLight(0xe2f0ff,0x7193c6,1.8))
 for(const [x,y,z,c,i] of [[-3,6,5,0xffffff,2.65],[5,2,-4,0x7ebcff,3],[-5,0,-4,0xffc691,2.1]]){
   const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);root.add(l)
 }
 const cam=new T.OrthographicCamera(-5,5,3,-3,.01,70)
 const ball=new T.SphereGeometry(1,26,20)
 function orb(g,x,y,z,r,mat){const a=obj(g,ball,mat,x,y,z);a.scale.setScalar(r);return a}
 const copper=material(0xec8843,.58,.27),al=material(0xcbd8e8,.55,.23),poly=material(0xe8f2ff,.04,.5)
 const neg=[0x43546e,0x2e4059,0x697c94].map(c=>material(c,.38)),pos=[0x2064df,0x124bcc,0x377df4].map(c=>material(c))
 function box(g,mat,x,y,z,w,h,d){return obj(g,new T.BoxGeometry(w,h,d),mat,x,y,z)}
 // The foil planes are perpendicular to the through-cell axis.
 for(const side of [-1,1]){
   box(cell,side<0?copper:al,side*4.08,0,0,.12,2.58,1.76)
   const mats=side<0?neg:pos
   for(let a=0;a<6;a++)for(let b=0;b<4;b++)for(let h=0;h<3;h++){
     const n=a*102+b*37+h*21+side
     const x=side*(.67+.545*a+.045*Math.cos(n))
     const y=(b-1.5)*.598+.035*Math.sin(n)
     const z=(h-1)*.54+.04*Math.cos(n*1.32)
     const o=orb(cell,x,y,z,.247+.028*Math.sin(n*5.7),mats[(a+b+h)%3])
     o.scale.y*=.94+.08*Math.cos(n)
   }
 }
 const mesh=new T.Shape()
 mesh.moveTo(-.89,-1.29);mesh.lineTo(.89,-1.29);mesh.lineTo(.89,1.29);mesh.lineTo(-.89,1.29);mesh.closePath()
 for(let z=-3;z<=3;z++)for(let j=-5;j<=5;j++){
   const hole=new T.Path();hole.absarc(z*.232,j*.2,.065,0,Math.PI*2,true);mesh.holes.push(hole)
 }
 const film=obj(cell,new T.ExtrudeGeometry(mesh,{bevelEnabled:false,depth:.13,curveSegments:7}),poly,-.065)
 film.rotation.y=Math.PI/2
 const mint=material(0x1ffcca,.12,.2),amber=material(0xffb534,.24,.2)
 mint.emissive.setHex(0x05b998);amber.emissive.setHex(0xdc6705)
 const paths=[]
 function path(g,pts,e,count,radius){
   const line=new T.CatmullRomCurve3(pts)
   const mat=e?material(0x9bacc4,.44,.24):new T.MeshBasicMaterial({color:0x39e5d3,transparent:true,opacity:.45})
   const route=obj(g,new T.TubeGeometry(line,96,e?.031:.012,9),mat)
   const points=Array.from({length:count},()=>orb(g,0,0,0,radius,e?amber:mint))
   paths.push({line,route,points,e})
 }
 path(cell,[V(-4.08,1.28),V(-4.08,1.93),V(-3.92,2.09),V(-3.7,2.09),V(0,2.09),V(3.7,2.09),V(3.92,2.09),V(4.08,1.93),V(4.08,1.28)],true,7,.078)
 box(cell,material(0xffb643,.62),0,2.09,0,.62,.32,.36)
 for(let l=-1;l<=1;l++){
   const y=l*.6,z=l===0?.696:.232
   path(cell,[V(-3.55,y,z),V(-2,y,z+.14),V(-.6,y,z+.09),V(0,y,z),V(.6,y,z+.09),V(2,y,z+.13),V(3.55,y,z)],false,6,.052)
 }
 // Two independent radial sections, sampled at mid-electrode depth.
 const parts=[]
 for(const side of [-1,1]){
   const g=new T.Group();zoomed.add(g);g.position.x=side*1.84
   const shell=obj(g,new T.SphereGeometry(1.34,72,40,Math.PI,Math.PI),side<0?neg[0]:pos[1])
   shell.material.side=T.DoubleSide
   const rings=Array.from({length:56},(_,i)=>obj(g,new T.RingGeometry(i*1.34/56,(i+1)*1.34/56,96),new T.MeshBasicMaterial({side:T.DoubleSide})))
   obj(g,new T.TorusGeometry(1.34,.026,12,90),side<0?neg[2]:pos[2],0,0,.01)
   for(let i=0;i<100;i++){
     const c=(i+.5)/100,r=1.34*Math.sqrt(1-c*c),a=2.4*i
     orb(g,r*Math.cos(a),r*Math.sin(a),-1.34*c,.049+.028*Math.sin(i*5),(side<0?neg:pos)[i%3])
   }
   const arrows=Array.from({length:5},(_,i)=>{
      const v=V(Math.cos(i*Math.PI*.4),Math.sin(i*Math.PI*.4),0)
      const a=new T.ArrowHelper(v,V(),.65,0xffffff,.15,.09);g.add(a)
      return {v,a,dot:orb(g,0,0,0,.055,mint)}
   })
   parts.push({tag:side<0?'n':'p',rings,arrows})
 }
 path(zoomed,[V(-.49,0),V(0,.15),V(.49,0)],false,3,.055)
 let lastW,lastH
 function draw(ch,idx,settings){
   const {width:w,height:h}=canvas.getBoundingClientRect()
   if(!w||!h)return
   if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h}
   const close=ch===2
   zoomed.visible=close;cell.visible=!close
   let h2=Math.max(close?1.88:ch===0?1.84:2.36,(close?3.68:4.95)*h/w)*settings.zoom
   Object.assign(cam,{left:-h2*w/h,right:h2*w/h,top:h2,bottom:-h2})
   const target=V(0,ch===1?.38:0,0)
   cam.position.setFromSphericalCoords(15,Math.PI/2-settings.pitch,settings.yaw).add(target)
   cam.lookAt(target);cam.updateProjectionMatrix()
   const phase=idx/(run.time.length-1)
   const dis=run.config.mode==='discharge'
   paths.forEach(({route,line,points,e})=>{
     const show=(e?settings.electron:settings.li)&&ch!==0
     route.visible=e?ch!==0:show
     points.forEach((o,i)=>{
       o.visible=show
       const f=(phase*3+i/points.length)%1
       o.position.copy(line.getPointAt(dis?f:1-f))
     })
   })
   cell.children.forEach(o=>{if(o.material?.color?.getHex()===0xffb643)o.visible=ch!==0})
   if(close)for(const {tag,rings,arrows} of parts){
      const values=run['particle'+tag][idx][10],nodes=run['r'+tag],limit=run['max'+tag]
      rings.forEach((o,i)=>{
        const r=(i+.5)/rings.length
        const j=nodes.findIndex(x=>x>=r)
        const c=j<1?values[0]:T.MathUtils.lerp(values[j-1],values[j],(r-nodes[j-1])/(nodes[j]-nodes[j-1]))
        o.material.color.setHSL(.655-.555*c/limit,.68,.51,T.SRGBColorSpace)
      })
      const dir=Math.sign(values[0]-values.at(-1))
      arrows.forEach(({a,v,dot},i)=>{
        a.visible=dot.visible=dir!==0&&settings.li
        a.position.copy(v).multiplyScalar(dir>0?.37:1.02);a.position.z=.07
        a.setDirection(v.clone().multiplyScalar(dir))
        dot.position.copy(a.position).addScaledVector(v,dir*.63*((phase*7+i*.21)%1))
      })
   }
   renderer.render(root,cam)
 }
 return {draw,dispose(){root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});renderer.dispose();renderer.forceContextLoss()}}
}
export function viewer(data,start,seek){
 const el=document.querySelector('#viewer'),dis=data.config.mode==='discharge'
 const $=s=>el.querySelector(s)
 let frame=start,ch=0,timer,view,drag=null
 const s={li:true,electron:true}
 const chapters=['电芯剖面','离子与电子输运','界面与扩散']
 const dir=dis?'负极到正极':'正极到负极'
 const msg=[
   '沿厚度方向依次为铜箔、石墨基负极、多孔隔膜、'+(data.config.cell==='Chen2020'?'NMC811':'磷酸铁锂')+'正极和铝箔。拖动旋转，滚轮缩放。',
   '绿色锂离子经电解液孔道由'+dir+'迁移，金色电子通过外电路。液相还存在扩散，盐浓度变化取决于净通量。',
   '负极在左，正极在右。切面按各自最大浓度归一化，色相表示电极中部颗粒的嵌锂分数。白箭头指示由内外浓度差推断的扩散方向。']
 el.innerHTML=`<div class="cardtitle"><h2>${icon('box',21)}三维电芯 · ${dis?'放电':'充电'}</h2><button id="vclose" class="icon" aria-label="关闭三维视图">${icon('close')}</button></div>
 <div class="segment">${chapters.map((text,i)=>`<button data-ch="${i}">${text}</button>`).join('')}</div>
 <div class="vcanvas"><canvas></canvas><img hidden alt="电芯结构示意" src="./assets/cell.webp"><div class="vbuttons"><button aria-label="放大">＋</button><button aria-label="缩小">−</button><button aria-label="复位">${icon('reset')}</button></div>
 <div class="vlegend"><label><input type="checkbox" id="ions" checked> 锂离子</label><label><input type="checkbox" id="e" checked> 电子</label><span>贫锂 <i></i> 富锂</span></div></div>
 <div class="transport"><button id="vPlay">${icon('play',17)}播放</button><output></output><input id="vTime" aria-label="三维动画时间" type="range" min="0" max="${data.time.length-1}"><strong></strong></div><div class="vnotes"><div id="grainDetail"></div><p></p><small>三维路径、数量与速度为示意，电压和径向采样值来自本次 DFN 求解。</small><div id="jump"></div></div>`
 el.showModal()
 const canvas=$('canvas')
 try{if(canvas.getContext('webgl2'))view=scene(canvas,data)}catch{}
 if(!view){canvas.hidden=true;$('img').hidden=false;$('.vbuttons').hidden=true;$('.vlegend').hidden=true;$('.vnotes small').textContent='当前设备显示静态剖面，时间轴仍可查看求解电压。'}
 function draw(){
   view?.draw(ch,frame,s)
   $('#grainDetail').hidden=ch!==2
   if(ch===2)$('#grainDetail').textContent='内层 → 表面（嵌锂分数）　'+['n','p'].map(tag=>{
     const row=data['particle'+tag][frame][10],mx=data['max'+tag]
     return (tag==='n'?'负极 ':'正极 ')+(row[0]/mx).toFixed(3)+' → '+(row.at(-1)/mx).toFixed(3)
   }).join('　')
   $('#vTime').value=frame;$('#vTime').style.setProperty('--fill',100*frame/(data.time.length-1)+'%')
   $('output').textContent=+data.time[frame].toFixed(1)+' s';$('strong').textContent=data.voltage[frame].toFixed(3)+' V'
 }
 function reset(){Object.assign(s,{yaw:ch===2?.39:.32,pitch:ch===2?.12:.23,zoom:1});draw()}
 function chapter(i){
   ch=i
   el.querySelectorAll('[data-ch]').forEach((b,j)=>b.classList.toggle('active',i===j))
   $('.vnotes p').textContent=msg[ch]
   $('.vlegend').hidden=ch===0||!view
   $('.vlegend span').hidden=ch!==2
   $('#e').parentElement.hidden=ch===2
   $('#jump').innerHTML=[['solid','liquid'],['salt','liquid'],['particle','bv']][ch].map((id,k)=>`<a href="#${id}">${[['固相电荷','液相电荷'],['电解液扩散','液相电荷'],['颗粒扩散','界面反应']][ch][k]}实验 ${icon('right',14)}</a>`).join('')
   reset()
 }
 $('#jump').onclick=()=>el.close()
 el.querySelectorAll('[data-ch]').forEach((b,i)=>b.onclick=()=>chapter(i))
 $('#ions').onchange=e=>{s.li=e.target.checked;draw()};$('#e').onchange=e=>{s.electron=e.target.checked;draw()}
 function pause(){clearInterval(timer);timer=null;$('#vPlay').innerHTML=icon('play',17)+'播放'}
 $('#vPlay').onclick=()=>{
  if(timer){pause();return}
  if(frame===data.time.length-1)frame=0
  $('#vPlay').innerHTML=icon('pause',15)+'暂停'
  timer=setInterval(()=>{frame++;draw();if(frame>=data.time.length-1)pause()},85)
 }
 $('#vTime').oninput=e=>{pause();frame=+e.target.value;draw()}
 $('#vclose').onclick=()=>el.close()
 const scale=f=>{s.zoom=T.MathUtils.clamp(s.zoom*f,.34,2);draw()}
 el.querySelectorAll('.vbuttons button').forEach((b,i)=>b.onclick=()=>i===2?reset():scale(i?1.15:.86))
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=()=>drag=null
 canvas.onpointermove=e=>{
  if(!drag)return
  s.yaw-=(e.clientX-drag[0])*.009;s.pitch=T.MathUtils.clamp(s.pitch+(e.clientY-drag[1])*.009,-1.3,1.3)
  drag=[e.clientX,e.clientY];draw()
 }
 canvas.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?1.08:.925)}
 chapter(0)
 const resize=new ResizeObserver(draw)
 resize.observe(canvas)
 el.onclose=()=>{pause();resize.disconnect();view?.dispose();seek(frame)}
}
