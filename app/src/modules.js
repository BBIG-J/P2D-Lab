import {icon} from './icons.js'
import {Plot,colors} from './plot.js'

const $=s=>document.querySelector(s)
const models={
 particle:['颗粒固相扩散','球形活性颗粒内的锂如何迁移？','∂ₜcₛ = r⁻² ∂ᵣ(r²Dₛ ∂ᵣcₛ)',
 '球对称，0 ≤ r ≤ R。Dₛ 是恒定的固相扩散系数。cₛ 为体积摩尔浓度，初值 c₀ 均匀。采用 40 个球壳做有限体积离散。',
 '球心对称，∂ᵣcₛ(0) = 0。表面 −Dₛ∂ᵣcₛ(R) = J，向外为正，负值表示嵌入。以给定通量替代界面反应，不计算电位与应力。',
 '切面颜色表示浓度。白箭头表示内部扩散，金色箭头表示边界通量。'],
 salt:['电解液盐守恒','单侧流出时，隔膜内的盐浓度如何改变？','ε ∂ₜcₑ = ∂ₓ(Dₑff ∂ₓcₑ)',
 '均匀隔膜，0 ≤ x ≤ L，孔隙率 ε 固定，Dₑff 是相对于总面积的有效扩散系数。初始孔隙液浓度 c₀ 均匀，忽略对流及体反应。',
 '左端零通量，右端 −Dₑff ∂ₓcₑ(L) = J，正值表示流出，负值表示流入。端面通量由外部给定，不联立电流方程。',
 '交织纤维之间是液相通道。底面色带表示盐浓度，指示点表示扩散方向。'],
 solid:['固相电荷守恒','电子漂移方向和常规电流方向有什么关系？','∂ₓiₛ = 0　　 iₛ = −σₑff ∂ₓφₛ',
 '一维均匀导电层，0 ≤ x ≤ L。忽略双电层和反应源项，电导率 σₑff 恒定。电势 φₛ 的单位为 V。',
 '左端接地 φₛ(0) = 0，右端 iₛ(L,t) = I t/tₘ。I 为终点常规电流密度，向右为正。每帧是外加电流下的准稳态解，无时间导数或独立初值。',
 '底面是电势。箭头为常规电流，金色电子反向漂移。'],
 liquid:['电解液电荷守恒','电导率如何影响电解液的欧姆压降？','∂ₓiₑ = 0　　 iₑ = −κₑff ∂ₓφₑ',
 '一维电解液层，0 ≤ x ≤ L。外部维持恒温、均匀浓度，浓差电势项为零，κₑff 是有效电导率，无体反应。φₑ 的单位为 V。',
 '设 φₑ(0) = 0 为电位基准。iₑ(L,t) = I t/tₘ，向右为正。每帧按边界电流求准稳态电势，无瞬态储能或独立初值。',
 '底面是液相电势，箭头表示净离子电流方向。阴阳离子的实际运动不同。'],
 bv:['界面反应动力学','过电位如何改变嵌入与脱嵌的净速率？','j = 2j₀ sinh(Fη / 2RT)',
 '局部对称 Butler–Volmer 关系，传递系数 0.5。交换电流密度 j₀ 和温度 T 外供，浓度固定。F = 96485.33 C/mol，R = 8.31446 J/(mol·K)。',
 '外供过电位 η(t) = η终 t/tₘ，对应 φₛ − φₑ − U。局部代数式无空间边界和独立初值。j > 0 表示氧化脱嵌，j < 0 表示还原嵌入。',
 '金色为脱嵌，绿色为嵌入，亮度表示相对强弱。零过电位时两向速率相等，净电流为零。'],
 thermal:['变温与热响应','环境突变后，电芯温度会立即跟上吗？','ρcₚV dT/dt = Q̇ − hA(T − Tₐₘᵦ)',
 'Chen2020 集总热 DFN，电芯温度均匀。Q̇ 为欧姆热、反应热及混合热等总发热功率（W）。ρcₚ 为体积热容，V、A 为电芯体积和换热面积。热参数沿用参数集，熵系数为零。',
 '初始温度等于各组环境温度。三组保持恒温环境，第四组在指定时刻由 A 经 2 s 线性切至 C。相同参数集原始初态与放电倍率，表面对流，2.50 V 截止。Prada2013 缺少完整集总换热参数。',
 '环境切换时读出电芯的滞后响应。各组曲线只延伸至自身的截止时刻。'],
 age:['循环老化与容量','同一测量规程下，SEI 生长会损失多少容量？','jₛₑᵢ = −F Dₛₒₗ cᵦ / Lₛₑᵢ　　 dLₛₑᵢ/dt = −V̄ jₛₑᵢ / (zF)',
 'OKane2022 等温 DFN。负极 SEI 为溶剂扩散受限机制，Dₛₒₗ 为溶剂扩散系数，cᵦ 为体相浓度，V̄ 为膜的偏摩尔体积，z 为反应电子数。仅模拟 SEI 生长，未针对实测电芯标定。Chen2020 的 SEI 为示例参数，Prada2013 参数不足。',
 '初始 SOC 20%，初膜厚度 5 nm。每圈在 25 °C 以 C/2 充至 4.20 V，恒压至 C/20，静置 30 min，再以 C/2 放至 2.50 V。状态连续继承。第 N+1 圈放电容量与首圈之比给出保持率。',
 '仅对照两次参考放电，不能据此预测整段寿命。锂库存损失以可循环锂初始库存为基准。'],
 sheet:['集流体电热场','缩小端子接触面积，热点会移到哪里？','J = −σ∇φ　　 ρcₚ∂ₜT = k∇²T + |J|²/σ − 2h(T−T∞)/δ',
 '铜箔片内截面 60 × 40 mm，厚度 δ = 20 μm，网格 2 mm。σ = 5.8×10⁷ S/m，k = 400 W/(m·K)，ρ = 8960 kg/m³，cₚ = 385 J/(kg·K)。忽略温度对电导率的反馈。',
 '左上和右下端子等势，右端接地，左端电压由总电流决定，正电流从左端流入。其余边缘绝缘，所有侧边绝热。初始温度等于环境温度，两大面与环境换热。仅考虑铜箔本身。',
 '电流密度为稳态解。热场由焦耳热源驱动，采用隐式有限体积法计算。']
}
export const modelIDs=Object.keys(models)
let meta,active,run,frame=0,timer,plots=[],saved={},render3d,observer,revision=0
const getMeta=()=>meta??=fetch('./api/metadata').then(r=>r.json()).catch(e=>{meta=null;throw e})
function preset(name){
 return `<details class="preset"><summary>${name} 原始参数与函数表</summary><div id="origin"></div></details>`
}
async function fillPreset(name){
 const root=$('#origin')
 if(!root)return
 const m=await getMeta()
 for(const [key,value] of Object.entries(m.presets[name])){
  const item=document.createElement('p')
  item.textContent=key+'　'+value
  root.append(item)
 }
}
export function preflight(p,modal,go){
 const dis=p.mode==='discharge',cn=p.cell==='Chen2020',cap=cn?5:2.3
 modal('全电芯实验条件',`
 <p><b>${p.cell} · ${cn?'LG M50，石墨基 / NMC811':'石墨 / 磷酸铁锂'} · ${cap} Ah</b><br>倍率 ${p.rate} h⁻¹，I = ${(dis?1:-1)*+(p.rate*cap).toFixed(4)} A，放电为正。等温 ${p.temp} °C（${(p.temp+273.15).toFixed(2)} K），${p.initial?'采用参数集原始初始浓度':'初始 SOC '+p.soc+'%（按负极平均化学计量比换算）'}。达到 ${p.cutoff} V 或${p.duration?p.duration+' s':p.initial?'自动观测上限':'SOC 边界'}时停止。</p>
 <p><b>物理模型与假设</b><br>等温 DFN 在厚度 x 上耦合固液电荷守恒与盐守恒，在颗粒半径 r 上解 Fick 扩散。界面通量来自 Butler–Volmer 动力学。忽略老化、热演化和机械形变。</p>
 <p><b>定义域与边界</b><br>0 ≤ x ≤ L，负极、隔膜和正极的厚度依次为 ${cn?'85.2':'34'}、${p.sep}、${cn?'75.6':'80'} μm。负极与正极球半径为 ${p.rn}、${p.rp} μm。球心零通量，表面外向通量为 j/F。负极集流体电势为零，正极施加电流。外端电解液零通量，隔膜两面电子电流为零，电解液通量连续。固相电子电流与液相离子电流之和守恒。</p>
 <p>初始盐浓度均匀。开路电势、扩散系数、电导率及交换电流函数来自 PyBaMM 参数集，表中数值由上述工况与几何参数覆盖。浓度单位 mol/m³，电势 V，电流密度 A/m²。</p>
 ${preset(p.cell)}<div class="btns"><button id="edit" class="outline">返回修改</button><button class="primary" id="solve">开始求解</button></div>`,'book')
 fillPreset(p.cell)
 $('#solve').onclick=go
 $('#edit').onclick=()=>$('#modal').close()
}
function pause(){
 clearInterval(timer);timer=null
 if($('#mplay'))$('#mplay').innerHTML=icon('play',16)+'播放'
}
function clear(){
 pause();observer?.disconnect();render3d?.dispose?.();render3d=null
 plots.forEach(p=>p.observer.disconnect());plots=[]
}
export function closeModules(){clear();revision++}
export async function openModules(key,modal,download){
 closeModules()
 const id=revision
 active=modelIDs.includes(key)?key:'particle'
 const k=active,m=models[k]
 const nav=modelIDs.map((key,i)=>`${i===5?'<h3>耦合与拓展</h3>':''}<a href="#${key}" class="${key===k?'selected':''}"><b>0${i+1}</b>${models[key][0]}</a>`).join('')
 $('#modules').innerHTML=`<div class="select modselect"><select aria-label="选择专题实验">${modelIDs.map((v,i)=>`<option value="${v}" ${k===v?'selected':''}>0${i+1}　${models[v][0]}</option>`).join('')}</select>${icon('down',16)}</div><aside class="card modnav"><h3>单方程实验</h3>${nav}</aside>
 <article class="card modwork"><div class="cardtitle"><h2>${icon('layers',21)}${m[0]}</h2><button class="outline" id="backParams" hidden>修改参数</button></div>
 <div id="setup"><h3>${m[1]}</h3><div class="formula">${m[2]}</div>
 <div class="mgrid"><div class="brief"><h3>原理与假设</h3><p>${m[3]}</p><h3>初始、边界与外部输入</h3><p>${m[4]}</p>
 <h3>观察重点</h3><p>${m[5]}</p>${['age','thermal'].includes(k)?preset(k==='age'?'OKane2022':'Chen2020'):'<p class="small">参数为独立教学输入，采用 SI 单位。输入范围为数值实验范围。</p>'}</div>
 <form id="mparams">正在读取参数…</form></div></div>
 <div id="mresult" hidden></div></article>`
 $('.modselect select').onchange=e=>location.hash=e.target.value
 const navBox=$('.modnav')
 if(navBox.scrollWidth>navBox.clientWidth)navBox.scrollLeft=$('.modnav .selected').offsetLeft-navBox.offsetLeft-12
 const form=$('#mparams')
 let fields
 try{fields=(await getMeta()).fields[k]}catch{form.textContent='参数加载失败，请刷新页面。';return}
 if(id!==revision)return
 if($('#origin'))fillPreset(k==='age'?'OKane2022':'Chen2020')
 form.innerHTML=Object.entries(fields).map(([key,[label,def,lo,hi]])=>`<label>${label}<input type="number" required name="${key}" min="${lo}" max="${hi}" step="${key==='cycles'?1:key==='contact'?2:'any'}" value="${saved[k]?.[key]??def}"><small>${lo} 至 ${hi}</small></label>`).join('')+`
 <p id="merror" role="alert" hidden></p><button class="primary" id="mrun">${icon('play')}运行仿真</button>
 <button id="mreset" type="button">${icon('reset',15)}默认参数</button>`
 $('#mreset').onclick=()=>{for(const [name,a] of Object.entries(fields))form.elements[name].value=a[1]}
 $('#backParams').onclick=()=>{clear();$('#mresult').hidden=true;$('#setup').hidden=false;$('#backParams').hidden=true}
 form.onsubmit=async e=>{
   e.preventDefault()
   const p=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]))
   const button=$('#mrun'),err=$('#merror')
   err.hidden=true;button.disabled=true;button.textContent=k==='age'?'正在逐圈求解，请稍候…':'正在求解…'
   try{
    const res=await fetch('./api/experiment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:k,params:p})})
    const d=await res.json()
    if(id!==revision)return
    if(!res.ok)throw Error(d.error||'请检查实验参数。')
    saved[k]=p
    run=d
    await results(k,m,download,id)
   }catch(ex){err.textContent=ex.message;err.hidden=false;$('#setup').hidden=false;$('#mresult').hidden=true}
   finally{button.disabled=false;button.innerHTML=icon('play')+'运行仿真'}
 }
}
const nfmt=(v,d=4)=>(Math.abs(v)>0&&Math.abs(v)<.001)||Math.abs(v)>=100000?v.toExponential(3):String(+v.toFixed(d))
function interp(s,key,t){
 let i=s.time.findIndex(x=>x>=t)
 if(i<0)return s[key].at(-1)
 if(!i)return s[key][0]
 const f=(t-s.time[i-1])/(s.time[i]-s.time[i-1])
 return s[key][i-1]*(1-f)+s[key][i]*f
}
function ramp(f){
 const map=[[29,62,161],[26,153,223],[38,201,167],[255,212,89],[238,81,48]]
 const n=Math.min(.99999,Math.max(f,0))*4,i=Math.floor(n)
 return 'rgb('+map[i].map((v,j)=>Math.round(v+(map[i+1][j]-v)*(n-i))).join(',')+')'
}
function heatmap(el,values,lo,hi,d,arrows){
 const c=el.getContext('2d')
 c.clearRect(0,0,600,400)
 values.forEach((x,i)=>{c.fillStyle=ramp((x-lo)/(hi-lo||1));c.fillRect(i%30*20,Math.floor(i/30)*20,20,20)})
 c.fillStyle='#162942'
 c.fillRect(0,0,7,d.contacts*20);c.fillRect(593,400-d.contacts*20,7,d.contacts*20)
 if(arrows){
   c.strokeStyle='rgba(255,255,255,.83)';c.lineWidth=2
   for(let i=31;i<570;i+=1){
     if(i%30%3!==1||Math.floor(i/30)%3!==1)continue
     const x=i%30*20+10,y=Math.floor(i/30)*20+10
     if(!d.jx[i]&&!d.jy[i])continue
     c.save();c.translate(x,y);c.rotate(Math.atan2(d.jy[i],d.jx[i]))
     c.beginPath();c.moveTo(-10,0);c.lineTo(10,0);c.lineTo(5,-5);c.moveTo(10,0);c.lineTo(5,5);c.stroke();c.restore()
   }
 }
}
function fallback(canvas,k,r,i,lo,hi){
 canvas.width=640;canvas.height=380
 const ctx=canvas.getContext('2d'),row=r.frames[i],p=r.parameters,f=i/(r.time.length-1)
 ctx.fillStyle='#11283c';ctx.fillRect(0,0,640,380)
 row.forEach((v,j)=>{
   ctx.fillStyle=ramp((v-lo)/(hi-lo||1))
   if(k==='particle'){
    ctx.beginPath();ctx.arc(320,190,150*(j+.5)/40,0,Math.PI*2);ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=4.2;ctx.stroke()
   }else ctx.fillRect(40+j*560/row.length,92,560/row.length+1,196)
 })
 const direction=Math.sign(k==='bv'?-r.trace[i]:p.flux??(p.current*f*(k==='solid'?-1:1)))
 ctx.fillStyle='white';ctx.font='bold 34px sans-serif'
 for(let j=0;j<6;j++){
   const x=(f*4+j/6)%1
   if(k==='particle'){ctx.save();ctx.translate(320,190);ctx.rotate(j*Math.PI/3);ctx.fillText(direction===0?'·':direction>0?'→':'←',100*(direction>=0?x:1-x)+24,6);ctx.restore()}
   else ctx.fillText(direction===0?'·':direction>0?'→':'←',50+510*(direction>0?x:1-x),194)
 }
}
async function results(k,m,download,id){
 clear()
 const d=run,dual=!!d.series,sheet=k==='sheet',age=k==='age'
 const end=dual?Math.max(...d.series.map(s=>s.time.at(-1))):d.time.at(-1)
 const times=dual?[...new Set(d.series.flatMap(s=>s.time))].sort((a,b)=>a-b):d.time
 const max=times.length-1
 const chart=(id)=>`<div class="plot subPlot" id="${id}"></div>`
 const map=(id,name)=>`<div class="heat"><b>${name}</b><canvas id="${id}" width="600" height="400"></canvas><div class="scale"><span></span><i></i><span></span></div></div>`
 const holder=$('#mresult')
 holder.innerHTML=`<div class="minfo">${m[5]}</div>
 <div class="mstats"></div>
 <div class="mpair${dual?' dual':''}">
 ${sheet?map('jmap','电流密度 |J|（A/m²）')+map('tmap','铜箔温度（°C）'):dual?chart('mainPlot')+chart('secondPlot'):`<div class="physical"><canvas id="physical"></canvas><div class="scale"><span></span><i></i><span></span></div></div>${chart('mainPlot')}`}
 </div>
 <div class="transport"><button id="mplay">${icon('play',16)}播放</button><output id="mclock"></output><input type="range" min="0" max="${max}" step="1" aria-label="实验时间" id="mbar"><button class="icon" id="mback" aria-label="回到起点">${icon('reset')}</button></div>
 <div id="reading"></div>
 ${dual?`<p class="minfo">${d.summary}</p><div class="scrolltable"><table id="mTable"></table></div>`:sheet?'<p class="minfo">图幅 60 × 40 mm，左上角为原点，x 向右、y 向下。黑条标出端子，白箭头表示常规电流。</p>':chart('tracePlot')}
 <div class="btns"><span id="engineType"></span><button class="outline" id="exportRun">${icon('download',16)}导出实验 JSON</button></div>`
 $('#setup').hidden=true;holder.hidden=false;$('#backParams').hidden=false
 window.scrollTo(0,0)
 $('#exportRun').onclick=()=>download(k+'.json',JSON.stringify(d),'application/json')
 const stat=(key,v)=>`<div><small>${key}</small><strong>${v}</strong></div>`
 const stats=$('.mstats')
 if(dual)stats.innerHTML=d.metrics.map(o=>stat(o.label,o.value)).join('')
 let canvas=$('#physical')
 if(!sheet&&!dual){
   try{
    if(!canvas.getContext('webgl2',{antialias:true}))throw Error('fallback')
    const {createPhysicsRenderer}=await import('./physics3d.js')
    if(id!==revision)return
    render3d=createPhysicsRenderer(canvas)
   }catch{render3d=null;const copy=canvas.cloneNode();canvas.replaceWith(copy);canvas=copy}
   $('#engineType').textContent=render3d?(k==='bv'?'三维示意 · 根据过电位显示相对反应速率':'三维示意 · 色带取自求解值'):'二维兼容视图'
 }
 const values=sheet?d.temperatures.flat():dual?[0]:d.frames.flat()
 const lo=Math.min(...values),hi=Math.max(...values)
 function scale(root,a,b){
   const span=root.querySelectorAll('span')
   span[0].textContent=nfmt(a);span[1].textContent=nfmt(b)
 }
 if(sheet){
   let a=Math.min(...d.current),b=Math.max(...d.current)
   heatmap($('#jmap'),d.current,a,b,d,true)
   scale($('#jmap').parentElement,a,b);scale($('#tmap').parentElement,lo,hi)
   stats.innerHTML=stat('端子电压',nfmt(d.volts*1e3)+' mV')+stat('焦耳热功率',nfmt(d.watts*1e3)+' mW')+stat('峰值电流密度',b.toExponential(3)+' A/m²')
 }else if(!dual){
   scale($('.physical'),lo,hi)
   if(k==='bv')$('.physical .scale').hidden=true
   if(render3d)$('.physical .scale i').style.background='linear-gradient(90deg,#25376e,#88ede2)'
 }
 const seek=t=>{pause();draw(Math.min(max,Math.max(0,times.findIndex(x=>x>=t))))}
 const plot=id=>{const p=new Plot($('#'+id),seek);plots.push(p);return p}
 const top=sheet?null:plot('mainPlot'),bottom=sheet?null:plot(dual?'secondPlot':'tracePlot')
 const tel=(name,x,y,color=colors[0])=>({name,x,y,color})
 const spec=(title,unit,series,extra={})=>({title,unit,min:0,max:end,axis:'时间 (s)',series,hideKey:true,...extra})
 const series=key=>d.series.map((s,i)=>tel(age?s.name:['环境 A','环境 B','环境 C','切换'][i],s.time,s[key],colors[i]))
 const vb=dual?series('voltage'):[]
 const thermal=dual&&!age?[...series('temperature'),{...tel('切换环境',d.series[3].time,d.series[3].ambient,'#8194b0'),dash:true}]:[]
 const table=dual?$('#mTable'):null
 function draw(num){
   frame=Math.min(max,Math.max(0,num))
   const t=times[frame],bar=$('#mbar')
   bar.value=frame;bar.style.setProperty('--fill',100*frame/max+'%')
   $('#mclock').textContent=nfmt(t,2)+' / '+nfmt(end,2)+' s'
   const info=$('#reading')
   if(sheet){
     const field=d.temperatures[frame]
     heatmap($('#tmap'),field,lo,hi,d,false)
     info.textContent='当前最高温度 '+Math.max(...field).toFixed(3)+' °C　·　平均温度 '+(field.reduce((x,y)=>x+y)/field.length).toFixed(3)+' °C'
   }else if(dual){
     top.update(spec('端电压 (V)','V',vb,{cursor:t,hideKey:false}))
     bottom.update(age?spec('锂库存损失 (%)','%',series('lli'),{cursor:t,hideKey:false}):spec('温度 (°C)','°C',thermal,{cursor:t,hideKey:false}))
     const headers=age?['参考放电','电压 (V)','容量 (Ah)','锂库存损失 (%)','SEI 膜厚 (nm)']:['工况','电压 (V)','容量 (Ah)','环境温度 (°C)','电芯温度 (°C)']
     table.innerHTML='<thead><tr>'+headers.map(a=>'<th>'+a+'</th>').join('')+'</tr></thead><tbody>'+d.series.map((s,i)=>{
       const ended=t>s.time.at(-1)
       const cells=(age?['voltage','capacity','lli','sei']:['voltage','capacity','ambient','temperature']).map(key=>'<td>'+interp(s,key,t).toFixed(key==='lli'?6:4)+'</td>').join('')
       return `<tr><td><i style="background:${colors[i]}"></i>${s.name}${ended?'（已截止）':''}</td>${cells}</tr>`
     }).join('')+'</tbody>'
     info.textContent=age?'放电温度 25 °C，参考电流 2.5 A。':'虚线表示切换组的环境温度，实线表示各组电芯温度。'
   }else{
     if(render3d){
       try{render3d(k,d,frame)}
       catch{
         render3d.dispose?.();render3d=null
         const copy=canvas.cloneNode();canvas.replaceWith(copy);canvas=copy
         $('#engineType').textContent='二维兼容视图'
         $('.physical .scale i').style.background=''
       }
     }
     if(!render3d)fallback(canvas,k,d,frame,lo,hi)
     const bv=k==='bv',neg=d.x.at(-1)<0
     const x=bv&&neg?[...d.x].reverse():d.x,y=bv&&neg?[...d.trace].reverse():d.frames[frame]
     const unit=d.ylabel.split('/').at(-1).trim()
     const x0=bv?Math.min(0,x[0]||(!d.parameters.eta?-.001:0)):0,x1=bv?Math.max(0,x.at(-1)||(!d.parameters.eta?.001:0)):d.parameters.length*1e6
     top.update(spec(d.ylabel,unit,[tel('空间剖面',x,y)],{axis:d.xlabel,min:x0,max:x1,cursor:bv?d.x[frame]:undefined}))
     if(bv)top.seek=v=>{if(d.parameters.eta){pause();draw(Math.round(v/d.parameters.eta*max))}}
     bottom.update(spec(d.traceLabel,unit,[tel('读数',times,d.trace)],{cursor:t}))
     info.textContent=d.traceLabel.split('/')[0]+'　'+nfmt(d.trace[frame],6)+' '+unit+(bv?'　·　η = '+nfmt(d.x[frame])+' V':d.parameters.current!==undefined?'　·　i = '+nfmt(d.parameters.current*t/end)+' A/m²':'　·　J = '+d.parameters.flux+' mol/(m²·s)')
   }
 }
 const bar=$('#mbar')
 bar.oninput=()=>{pause();draw(+bar.value)}
 $('#mback').onclick=()=>{pause();draw(0)}
 $('#mplay').onclick=()=>{
   if(timer){pause();return}
   if(frame>=max)draw(0)
   const start=performance.now(),from=times[frame]
   $('#mplay').innerHTML=icon('pause',15)+'暂停'
   timer=setInterval(()=>{
     let t=from+(performance.now()-start)*end/16000
     const v=times.findIndex(x=>x>=t)
     draw(v<0?max:v)
     if(frame===max)pause()
   },70)
 }
 draw(Math.round(max/2))
 if(canvas){observer=new ResizeObserver(()=>{if(id===revision&&!holder.hidden)draw(frame)});observer.observe(canvas)}
}
