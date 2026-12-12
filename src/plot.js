export const colors=['#2469f5','#f59b28','#00a681','#9753ec']
export const tabs=['电压曲线','电解液浓度','固相浓度','电势分布','反应电流','颗粒扩散']
const nf=(x,d=3)=>String(+Number(x).toFixed(d))
const line=(name,x,y,color,dash=false)=>({name,x,y,color,dash})
export function chartData(d,index,frame,probe=50){
 const x=d.x,xn=x.slice(0,d.csn[0].length),xp=x.slice(-d.csp[0].length)
 const L=d.lengths, start=L[0], end=start+L[1], length=end+L[2]
 const spatial={min:0,max:length,areas:[[0,start,'负极'],[start,end,'隔膜'],[end,length,'正极']],axis:'位置 (μm)'}
 const two=(key,n='负极',p='正极')=>[line(n,xn,d[key+'n'][frame],colors[0]),line(p,xp,d[key+'p'][frame],colors[1])]
 switch(index){
 case 0:return {title:'电压 (V)',axis:'时间 (s)',unit:'V',min:0,max:d.time.at(-1),frame,series:[line('端电压',d.time,d.voltage,colors[0]),line('开路电压',d.time,d.ocv,'#92a1b9',true)]}
 case 1:return {...spatial,title:'浓度 (mol/m³)',unit:'mol/m³',series:[line('电解液',x,d.ce[frame],colors[0])]}
 case 2:return {...spatial,title:'表面浓度 (mol/m³)',unit:'mol/m³',series:two('cs')}
 case 3:return {...spatial,title:'电势 (V)',unit:'V',series:[...two('ps','负极固相','正极固相'),line('液相',x,d.pe[frame],colors[2])]}
 case 4:return {...spatial,title:'界面电流密度 (A/m²)',unit:'A/m²',series:two('j')}
 case 5:{
    const i=Math.round((xn.length-1)*probe/100)
    const k=xp.length-1-i
    return {min:0,max:1,title:'浓度 (mol/m³)',unit:'mol/m³',axis:'相对半径 r/R',probe:true,series:[
      line('负极',d.rn,d.particlen[frame][i],colors[0]),
      line('正极',d.rp,d.particlep[frame][k],colors[1])]}
 }
 }
}
function stepFor(range,n){
 const ideal=range/n,m=10**Math.floor(Math.log10(ideal))
 return [1,1.5,2,2.5,3,4,5,6,8,10].find(x=>x*m>=ideal*.999999)*m
}
function scaleY(lines,h){
 let min=Infinity,max=-Infinity
 for(const {y} of lines)for(const n of y){min=Math.min(min,n);max=Math.max(max,n)}
 if(max-min<1e-5*Math.max(1,Math.abs(max))){let pad=Math.max(1e-3,Math.abs(max)*.04);min-=pad;max+=pad}
 const step=stepFor(max-min,h>175?6:h>116?5:4)
 return [Math.floor(min/step+1e-7)*step,Math.ceil(max/step-1e-7)*step,step]
}
const tx=(x,y,s,anchor='middle',c='#74849a',font=12,w=400)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${font}" font-weight="${w}" fill="${c}">${s}</text>`
function nearest(x,v){
 if(v<x[0]||v>x.at(-1))return -1
 let a=0,b=x.length-1
 while(b-a>1){let m=(a+b)>>1;if(x[m]<v)a=m;else b=m}
 return (v-x[a]<x[b]-v)?a:b
}
export class Plot{
 constructor(el,seek){
    this.el=el
    this.seek=seek
    this.off=new Set()
    this.uid=el.id
    this.observer=new ResizeObserver(()=>this.draw())
    this.observer.observe(el)
 }
 update(spec,reset=false){
    if(reset)this.off.clear()
    this.spec=spec
    this.draw()
 }
 draw(){
    const wrap=this.el,s=this.spec
    const W=wrap.clientWidth,H=wrap.clientHeight
    if(!s||!W||!H)return
    let series=s.series.filter((item,i)=>!this.off.has(i))
    if(!series.length){series=s.series;this.off.clear()}
    const mobile=W<580,small=W<410
    const T=small?57:36,B=H-35,R=W-(mobile?13:21),height=B-T
    const [y0,y1,dy]=scaleY(series,height)
    const precision=dy>=1?1:Math.max(1,-Math.floor(Math.log10(dy))+1)
    const yLabel=y=>s.unit==='V'&&dy>=.1&&Math.abs(dy*10-Math.round(dy*10))<1e-6?y.toFixed(1):nf(y,precision)
    const L=Math.max(33,Math.max(yLabel(y0).length,yLabel(y1).length)*7.3+13),width=R-L
    const X=x=>L+width*(x-s.min)/(s.max-s.min),Y=y=>B-height*(y-y0)/(y1-y0)
    const grid=(x,y,a,b,color='#e2e9f2',dash='4 4')=>`<path d="M${x} ${y}L${a} ${b}" stroke="${color}" stroke-dasharray="${dash}" fill="none"/>`
    const area=this.uid+'Fill',bg=this.uid+'Shade'
    let out=`<defs><linearGradient id="${area}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#307bff" stop-opacity=".18"/><stop offset="100%" stop-color="#307bff" stop-opacity=".015"/></linearGradient><filter id="${bg}" x="-50%" y="-60%" width="200%" height="240%"><feDropShadow dx="0" dy="1" stdDeviation="2.2" flood-color="#145dde" flood-opacity=".25"/></filter></defs>`
    out+=tx(1,20,s.title,'start','#536780',12.5)
    if(s.areas)s.areas.forEach(([a,b,name],i)=>{
      out+=`<rect x="${X(a)}" y="${T}" width="${X(b)-X(a)}" height="${height}" fill="${['#f4f8ff','#f2f5f8','#fff9f1'][i]}"/>`
      if(i)out+=grid(X(a),T,X(a),B,'#b4c1d0')
      if(X(b)-X(a)>28)out+=tx((X(a)+X(b))/2,T+14,name,'middle','#8b99ac',11)
    })
    for(let j=0;j<=Math.round((y1-y0)/dy);j++){
      const y=y0+dy*j
      out+=grid(L,Y(y),R,Y(y),j===0?'#ced8e5':'#e0e7f1',j===0?'none':'4 4')+tx(L-11,Y(y)+4,yLabel(y),'end')
    }
    const dx=stepFor(s.max-s.min,Math.max(3,Math.min(8,Math.floor(width/83))))
    const loc=s.frame===undefined?null:series[0].x[s.frame]
    const bottom=H-11,axisWidth=s.axis.includes('半径')?86:64
    for(let j=0;j*dx<=(s.max-s.min)*1.001;j++){
      const x=s.min+j*dx,pos=X(x)
      if(!s.areas)out+=grid(pos,T,pos,B,'#edf1f6','3 5')
      if((loc===null||Math.abs(X(loc)-pos)>42)&&pos<R-axisWidth)out+=tx(pos,bottom,nf(x,4))
    }
    if(loc===null||X(loc)<R-axisWidth-36)out+=tx(W-2,bottom,s.axis,'end','#536780')
    if(s.frame!==undefined&&series[0]===s.series[0]){
      const path=series[0].x.map((x,i)=>X(x).toFixed(2)+','+Y(series[0].y[i]).toFixed(2)).join(' ')
      out+=`<polygon points="${L},${B} ${path} ${R},${B}" fill="url(#${area})"/>`
    }
    for(const data of [...series].reverse()){
      const pts=data.x.map((x,i)=>X(x).toFixed(2)+','+Y(data.y[i]).toFixed(2)).join(' ')
      out+=`<polyline fill="none" stroke="${data.color}" stroke-width="${data.dash?1.8:2.6}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${data.dash?'6 5':'none'}" points="${pts}"/>`
      if(s.probe)data.x.forEach((x,i)=>out+=`<circle r="3" cx="${X(x)}" cy="${Y(data.y[i])}" fill="${data.color}" stroke="white"/>`)
    }
    if(s.cursor!==undefined)out+=grid(X(s.cursor),T,X(s.cursor),B,'#2469f5','4 3')
    if(loc!==null){
      const x=X(loc),y=Y(series[0].y[s.frame]),c=series[0].color
      const lx=Math.max(L+30,Math.min(R-30,x)),ly=y-34<T?y+14:y-37
      out+=grid(x,T,x,B,'#679cfb','4 4')
      out+=`<circle cx="${x}" cy="${y}" r="10" fill="${c}" opacity=".14"/><circle cx="${x}" cy="${y}" r="5.7" fill="${c}" stroke="white" stroke-width="2.5" filter="url(#${bg})"/><rect x="${lx-33}" y="${ly}" width="66" height="25" rx="6" fill="${c}"/>${tx(lx,ly+17,series[0].y[s.frame].toFixed(3)+' V','middle','white',12.5,600)}`
      out+=tx(Math.min(x,R-9),bottom,nf(loc,loc<30?1:0)+' s','middle',colors[0],12,600)
    }
    let svg=wrap.querySelector('svg')
    if(!svg){
      wrap.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" role="img" font-family="Arial, Microsoft YaHei, sans-serif"></svg><div class="plotkey"></div><div class="charttip" hidden></div>'
      svg=wrap.querySelector('svg')
    }
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`)
    svg.setAttribute('aria-label',s.title+' 随'+s.axis+'的变化')
    svg.innerHTML=out+'<g id="hover"></g>'
    svg.classList.toggle('clickable',loc!==null)
    const key=wrap.querySelector('.plotkey')
    key.hidden=!!s.hideKey
    const signature=s.series.map((a,i)=>a.name+this.off.has(i)).join()
    if(key.dataset.sig!==signature){
      key.dataset.sig=signature
      key.innerHTML=s.series.map((d,i)=>`<button class="${this.off.has(i)?'off':''}" title="显示或隐藏 ${d.name}" aria-pressed="${!this.off.has(i)}"><i style="color:${d.color};border-top-style:${d.dash?'dashed':'solid'}"></i>${d.name}</button>`).join('')
      key.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
        if(this.off.has(i))this.off.delete(i)
        else if(series.length>1)this.off.add(i)
        else this.off.clear()
        this.draw()
      })
    }
    key.style.top=small?'26px':'4px'
    const tip=wrap.querySelector('.charttip')
    const getX=ev=>Math.max(L,Math.min(R,ev.clientX-svg.getBoundingClientRect().left))
    const val=px=>s.min+(s.max-s.min)*(px-L)/width
    svg.onpointermove=ev=>{
      const px=getX(ev),value=val(px),py=ev.clientY-svg.getBoundingClientRect().top
      if(py<T-4||py>B+5){svg.onpointerleave();return}
      const samples=series.map(l=>[l,nearest(l.x,value)]).filter(([,idx])=>idx>=0)
      if(samples.length===0){svg.onpointerleave();return}
      const [first,i]=samples[0],mark=X(first.x[i])
      svg.querySelector('#hover').innerHTML=grid(mark,T,mark,B,'#8291a5')+samples.map(([l,j])=>`<circle cx="${X(l.x[j])}" cy="${Y(l.y[j])}" r="4" fill="${l.color}" stroke="white" stroke-width="1.5"/>`).join('')
      tip.innerHTML='<span>'+s.axis+'　'+nf(first.x[i],2)+'</span>'+samples.map(([l,j])=>`<div style="color:${l.color}">${l.name}　<b>${nf(l.y[j],4)} ${s.unit}</b></div>`).join('')
      tip.hidden=false
      tip.style.top=Math.max(0,Math.min(B-tip.offsetHeight,py-40))+'px'
      tip.style.left=Math.max(0,px+tip.offsetWidth+16>W?px-tip.offsetWidth-13:px+13)+'px'
    }
    svg.onpointerleave=()=>{tip.hidden=true;svg.querySelector('#hover').innerHTML=''}
    svg.onpointerleave()
    svg.onclick=ev=>{if(loc!==null)this.seek(nearest(s.series[0].x,val(getX(ev))));else if(s.cursor!==undefined&&this.seek)this.seek(val(getX(ev)))}
 }
 toSVG(){
    const svg=this.el.querySelector('svg').cloneNode(true)
    svg.querySelector('#hover')?.remove()
    svg.setAttribute('width',this.el.clientWidth)
    svg.setAttribute('height',this.el.clientHeight)
    svg.style.backgroundColor='white'
    const y=this.el.clientWidth<410?41:20
    let x=this.el.clientWidth
    svg.insertAdjacentHTML('beforeend',this.spec.series.map((l,i)=>this.off.has(i)?'':tx(x-=95,y,'━ '+l.name,'start',l.color)).join(''))
    return new XMLSerializer().serializeToString(svg)
 }
}
