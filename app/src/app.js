import {openModules,closeModules,preflight,modelIDs} from "./modules.js"
import {icon,fillIcons} from './icons.js'
import {drawCell} from './cell.js'
import {tabs,Plot,chartData,colors} from './plot.js'
import {theory,hints,guide,component} from './teaching.js'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const cells={
  Chen2020:{label:'NMC811',low:2.5,high:4.2,rn:5.86,rp:5.22,sep:12},
  Prada2013:{label:'LFP',low:2,high:3.6,rn:5,rp:.05,sep:25}
}
const defaults={cell:'Chen2020',mode:'discharge',soc:100,rate:1,temp:25,rn:5.86,rp:5.22,sep:12,cutoff:2.5,duration:0,initial:0}
let mode='discharge',advanced={},data,frame=120,chart=0,loading=false,timer,toastTimer,comparisonPlot,compareAxis='time',probe=50
let comparison=[]
const params=$('#params'), dialog=$('#modal'),plot=new Plot($('#graph'),n=>seek(n))
const fill=r=>r.style.setProperty('--fill',100*(+r.value-r.min)/(r.max-r.min)+'%')
const type=c=>c.mode==='discharge'?'放电':'充电'
const desc=c=>cells[c.cell].label+' · '+c.rate+'C '+type(c)+' · '+c.temp+' °C'
const same=(a,b)=>a&&b&&Object.keys(defaults).every(k=>a[k]===b[k])
const val=(v,places=2)=>String(+v.toFixed(places))
const saveKey='p2d-lab-v2-experiments'
function notify(msg,error=false){
  const toast=$('#toast')
  clearTimeout(toastTimer)
  toast.textContent=msg;toast.classList.toggle('error',error);toast.hidden=false
  toastTimer=setTimeout(()=>toast.hidden=true,error?5700:2900)
}
function modal(title,html,ico='info'){
  $('#modalTitle').innerHTML=icon(ico,21)+title
  $('#modalContent').innerHTML=html
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  pause()
}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog&&e.clientX!==0){
  const b=dialog.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
}}
function rangeField(id,label,min,max,step,unit){
  return `<div class="range"><div class="line"><label for="${id}">${label}<button class="hint" type="button" data-hint="${id}" aria-label="${label}说明">${icon('info',14)}</button></label>
  <span class="numeric"><input type="number" id="${id}" min="${min}" max="${max}" step="${step}" required aria-label="${label}"><b>${unit}</b></span></div>
  <input type="range" aria-label="${label}滑块" id="${id}Slider" min="${min}" max="${max}" step="${step}">
  <div class="limits"><span>${min}${unit}</span><span>${max}${unit}</span></div></div>`
}
function bindRange(id,value){
  const num=$('#'+id),slider=$('#'+id+'Slider')
  slider.oninput=()=>{num.value=slider.value;fill(slider)}
  num.oninput=()=>{slider.value=num.value;fill(slider)}
  num.value=value;num.oninput()
}
function controls(p){
  mode=p.mode
  $('#cell').value=p.cell
  all('#modes button').forEach(b=>{b.classList.toggle('active',mode===b.dataset.mode);b.setAttribute('aria-pressed',String(mode===b.dataset.mode))})
  $('#sliders').innerHTML=rangeField('rate',type(p)+'倍率',.05,3,.05,'C')+rangeField('soc','初始 SOC',0,100,1,'%')+rangeField('temp','环境温度',0,55,1,'°C')
  for(const key of ['rate','soc','temp'])bindRange(key,p[key])
  const c=cells[p.cell]
  Object.assign($('#cutoff'),{min:c.low,max:c.high,value:p.cutoff})
  advanced={rn:p.rn,rp:p.rp,sep:p.sep,duration:p.duration||0,initial:p.initial||0}
  $('#soc').disabled=$('#socSlider').disabled=!!advanced.initial
  if(advanced.initial){
    const group=$('#soc').closest('.range')
    group.innerHTML='<div class="line">初始状态<span class="presetValue">参数集初始浓度</span></div><input type="hidden" value="100" id="soc">'
  } 
  changed()
}
function config(){
  const get=id=>+$('#'+id).value
  return {cell:$('#cell').value,mode,soc:get('soc'),rate:get('rate'),temp:get('temp'),cutoff:get('cutoff'),...advanced}
}
function changed(){
  const c=config()
  const dirty=data&&!same(c,data.config)
  $('#modified').hidden=!Object.keys(advanced).some(k=>advanced[k]!== (cells[c.cell][k]??0))
  $('#run').innerHTML=loading?'正在求解…':icon('play',19)+'运行仿真'
  $('#run').disabled=loading
  if(!data)return
  const p=data.config
  $('#phase').textContent='恒流'+type(p)
  $('#model').textContent='PyBaMM '+data.engine+'  ·  DFN (P2D)  ·  '+p.cell
  $('#summary').textContent=(dirty?'参数已修改，当前仍显示上次结果　':'')+desc(p)+'　|　'+(data.stopping==='voltage'?'截止电压 '+p.cutoff+' V':data.stopping==='duration'?'达到观测时长':'达到 SOC 边界')
  $('#summary').style.color=dirty?'#bf690b':''
  $('#phase').classList.toggle('dirty',!!dirty)
  $('#phase').title=desc(p)
  $('#phase').textContent=dirty?'上次结果':'恒流'+type(p)
}
all('#modes button').forEach(b=>b.onclick=()=>{
  if(b.dataset.mode===mode)return
  const p=config(),dis=b.dataset.mode==='discharge'
  p.mode=b.dataset.mode
  p.cutoff=cells[p.cell][dis?'low':'high']
  if(!dis){p.initial=0;if(p.soc>=95)p.soc=10}
  if(dis&&p.soc<=10)p.soc=100
  controls(p)
})
$('#cell').onchange=()=>{
  const p=config(),{rn,rp,sep,low,high}=cells[p.cell]
  controls({...p,rn,rp,sep,cutoff:mode==='discharge'?low:high})
}
$('#reset').onclick=()=>{controls(defaults);notify('参数已重置，点击运行仿真即可应用。')}
params.addEventListener('input',changed)
params.addEventListener('click',e=>{
  const id=e.target.closest('[data-hint]')?.dataset.hint
  if(id){e.preventDefault();modal(...hints[id])}
})
$('#advanced').onclick=()=>{
  const tiny=$('#cell').value==='Prada2013'
  modal('高级参数',`<form id="settings">
  <p>调整颗粒扩散距离和离子传输路径。半径与隔膜厚度均以微米计。</p>
  ${rangeField('rn','负极颗粒半径',1,15,.01,'μm')}
  ${rangeField('rp','正极颗粒半径',tiny?.03:1,tiny?.3:15,.01,'μm')}
  ${rangeField('sep','隔膜厚度',7,45,1,'μm')}
  <label class="line">最长观测时长（0 为自动）<span class="numeric"><input id="duration" type="number" min="0" max="86400" required><b>s</b></span></label>
  <label><input id="initial" type="checkbox"> 使用参数集原始初态（仅放电，覆盖初始 SOC）</label>
  <div class="btns"><button id="recover" class="outline" type="button">恢复材料默认值</button><button class="primary">应用参数</button></div></form>`,'settings')
  const set=p=>{
    for(const k of ['rn','rp','sep'])bindRange(k,p[k])
    $('#duration').value=p.duration||0
    $('#initial').checked=!!p.initial
    $('#initial').disabled=mode==='charge'
  }
  set(advanced)
  all('#settings .hint').forEach(b=>b.remove())
  $('#recover').onclick=()=>set(cells[$('#cell').value])
  $('#settings').onsubmit=e=>{
    e.preventDefault()
    const p=config()
    for(const k of ['rn','rp','sep','duration'])p[k]=+$('#'+k).value
    p.initial=Number($('#initial').checked)
    dialog.close();controls(p)
  }
}
async function compute(p){
  const res=await fetch(p?'./api/simulate':'./api/default',p?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)}:{})
  if(!res.headers.get('content-type')?.includes('application/json')) throw Error('服务未返回仿真数据，请检查计算服务。')
  const d=await res.json()
  if(!res.ok||d.error)throw Error(d.error||'计算服务暂时不可用。')
  return d
}
async function simulate(p){
  if(loading)return
  pause()
  loading=true;changed()
  try{
    data=await compute(p)
    drawCell($('#scene'),data.config,(name,i)=>modal(name,component(i,data),'box'))
    const scene=$('#scene svg')
    scene.pauseAnimations()
    $('#capacityName').textContent=type(data.config)+'容量'
    $('#timeline').max=data.time.length-1
    showTab(chart)
    seek(120)
    if(p)notify('仿真完成，共 '+val(data.time.at(-1),1)+' s，拖动时间轴查看结果。')
    renderCompare()
  }catch(err){
    const msg=err instanceof TypeError?'无法连接计算服务，请检查网络后重新运行。':err.message
    if(!data)$('#scene').textContent=msg
    notify(msg,true)
  }finally{
    loading=false;changed()
  }
}
const confirmRun=p=>preflight(p,modal,()=>{dialog.close();simulate(p)})
params.onsubmit=e=>{e.preventDefault();confirmRun(config())}
$('#explore').onclick=async()=>{
  if(!data)return
  pause()
  const {viewer}=await import('./viewer.js')
  viewer(data,frame,seek)
}
function updatePlot(reset=false){
  if(!data)return
  plot.update(chartData(data,chart,frame,probe),reset)
}
function showTab(n){
  chart=n
  all('#charts button').forEach((b,i)=>{b.classList.toggle('active',n===i);b.setAttribute('aria-selected',n===i)})
  $('#probe')?.remove()
  if(chart===5){
    const box=document.createElement('div')
    box.id='probe'
    box.innerHTML='<label>距集流体的相对位置 <select aria-label="颗粒位置"><option value="0">集流体侧</option><option value="50">电极中部</option><option value="100">隔膜侧</option></select></label><button class="hint" aria-label="颗粒扩散说明">'+icon('info',15)+'</button>'
    $('#graph').before(box)
    box.querySelector('select').value=probe
    box.querySelector('select').onchange=e=>{probe=+e.target.value;updatePlot()}
    box.querySelector('button').onclick=()=>modal(...hints.particle)
  }
  updatePlot(true)
}
$('#charts').innerHTML=tabs.map((t,i)=>`<button role="tab" aria-selected="${i===0}">${t}</button>`).join('')
all('#charts button').forEach((b,i)=>b.onclick=()=>showTab(i))
function seek(n){
  if(!data)return
  frame=Math.max(0,Math.min(data.time.length-1,n))
  $('#scene svg')?.setCurrentTime(frame*.1)
  const t=$('#timeline')
  t.value=frame;fill(t)
  const time=data.time.at(-1)
  const digits=time<100?1:0
  $('#clock').innerHTML='<strong>'+val(data.time[frame],digits)+' s</strong><span>/</span>'+val(time,digits)+' s'
  t.setAttribute('aria-valuetext',val(data.time[frame])+' 秒')
  $('#voltage').textContent=data.voltage[frame].toFixed(3)
  $('#socValue').textContent=data.soc[frame].toFixed(1)
  $('#capacity').textContent=data.ah[frame].toFixed(2)
  updatePlot()
}
function pause(){
  clearInterval(timer);timer=null
  $('#play').innerHTML=icon('play',18);$('#play').setAttribute('aria-label','播放')
}
function play(){
  if(!data)return
  if(frame===data.time.length-1)seek(0)
  $('#play').innerHTML=icon('pause',15);$('#play').setAttribute('aria-label','暂停')
  timer=setInterval(()=>{
    seek(frame+1)
    if(frame>=data.time.length-1)pause()
  },100/Number($('#speed').value))
}
$('#play').onclick=()=>timer?pause():play()
$('#speed').onchange=()=>{if(timer){pause();play()}}
$('#timeline').oninput=e=>{pause();seek(+e.target.value)}
$('#back').onclick=()=>{pause();seek(0)}
function expand(card){
  const full=card.classList.toggle('full'),b=card.querySelector('.expand')
  b.innerHTML=icon(full?'shrink':'expand')
  b.setAttribute('aria-label',full?'退出放大':card.id==='structure'?'放大电芯结构':'放大曲线')
}
all('.expand').forEach(b=>b.onclick=()=>expand(b.closest('.card')))
$('#guide').onclick=()=>modal('使用指南',guide,'help')
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open&&$('.full'))expand($('.full'))
})
function fetchSaved(){
  try{
    const items=JSON.parse(localStorage.getItem(saveKey)||'[]')
    if(Array.isArray(items))comparison=items.filter(d=>d?.config&&Object.hasOwn(cells,d.config.cell)&&['charge','discharge'].includes(d.config.mode)&&Object.keys(defaults).filter(k=>!['cell','mode'].includes(k)).every(k=>Number.isFinite(d.config[k]))&&['time','ah','voltage','soc'].every(k=>Array.isArray(d[k])&&d[k].length===361&&d[k].every(Number.isFinite))).slice(0,4)
  }catch{comparison=[]}
}
function save(){
  try{localStorage.setItem(saveKey,JSON.stringify(comparison))}
  catch{notify('浏览器存储不可用，对比数据仅在当前页面保留。',true)}
  renderCompare()
}
function add(){
  if(!data)return
  if(comparison.some(x=>same(x.config,data.config))){location.hash='compare';return}
  if(comparison.length>=4){notify('最多对比四组实验，请先在实验对比中移除一组。');return}
  const {config,time,voltage,soc,ah,ocv}=data
  comparison.push({config,time,voltage,soc,ah,ocv})
  save()
  notify('已加入对比，切换到「实验对比」可查看叠加曲线。')
}
$('#add').onclick=add
function renderCompare(){
  comparisonPlot?.observer.disconnect();comparisonPlot=null
  const count=comparison.length
  $('#count').hidden=!count;$('#count').textContent=count
  const added=comparison.some(x=>same(x.config,data?.config))
  $('#add').innerHTML=icon(added?'check':'plus',16)+(added?'查看对比':'加入对比')
  $('#compare').innerHTML=`<div class="card compareview"><div class="cardtitle"><h2>${icon('compare',21)}实验对比</h2>
  <button class="outline" id="addHere">${added?'返回工作台':icon('plus',16)+'加入当前结果'}</button></div>
  ${count?`<div class="comparebody">
  <div class="comptools"><div class="segment"><button data-axis="time" class="${compareAxis==='time'?'active':''}">按时间</button><button data-axis="ah" class="${compareAxis==='ah'?'active':''}">按容量</button></div>
  <button class="outline" id="exportCompare">${icon('download',15)}导出对比</button></div>
  <div class="plot" id="comparePlot"></div>
  <div class="scrolltable"><table><thead><tr><th>实验</th><th>电池与工况</th><th>初始 SOC</th><th>截止设置</th><th>时长</th><th>容量</th><th>末端电压</th><th>操作</th></tr></thead>
  <tbody>${comparison.map((d,i)=>`<tr><td><i style="background:${colors[i]}"></i>${'ABCD'[i]}</td><td>${desc(d.config)}</td><td>${d.config.initial?"原始初态":d.config.soc+"%"}</td><td>${d.config.cutoff} V</td><td>${val(d.time.at(-1),1)} s</td><td>${val(d.ah.at(-1),3)} Ah</td><td>${val(d.voltage.at(-1),3)} V</td><td><button class="load" data-index="${i}">载入</button><button class="icon remove" aria-label="移除实验 ${'ABCD'[i]}" data-index="${i}">${icon('clear',16)}</button></td></tr>`).join('')}</tbody></table></div>
  <p>点击「载入」可在工作台重新计算。最多保留四组实验，数据仅保存在当前浏览器中。</p></div>`:
  `<div class="empty">${icon('compare',42)}<h3>从第一组实验开始</h3><p>把工作台的当前结果加入对比，再改变一个参数运行第二次实验。</p><button class="primary" id="first">加入当前结果</button></div>`}</div>`
  $('#addHere').onclick=()=>{if(added)location.hash='lab';else add()}
  if(!count){$('#first').onclick=add;return}
  all('.comptools .segment button').forEach(b=>b.onclick=()=>{compareAxis=b.dataset.axis;renderCompare()})
  all('.remove').forEach(b=>b.onclick=()=>{comparison.splice(+b.dataset.index,1);save()})
  all('.load').forEach(b=>b.onclick=()=>{const c=comparison[+b.dataset.index].config;controls(c);location.hash='lab';confirmRun(c)})
  const lines=comparison.map((d,i)=>({name:'实验 '+ 'ABCD'[i],x:d[compareAxis],y:d.voltage,color:colors[i]}))
  comparisonPlot=new Plot($('#comparePlot'))
  comparisonPlot.update({title:'电压 (V)',axis:compareAxis==='time'?'时间 (s)':'容量 (Ah)',unit:'V',min:0,max:Math.max(...lines.map(l=>l.x.at(-1))),series:lines})
  $('#exportCompare').onclick=()=>timeCSV(comparison)
}
function download(name,body,mime){
  const a=document.createElement('a')
  const u=URL.createObjectURL(new Blob([body],{type:mime}))
  a.href=u;a.download='P2D-'+name
  a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)
}
function csv(name,rows){
  download(name+'.csv','\ufeff'+rows.map(row=>row.join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
function timeCSV(runs){
  const vars=Object.keys(defaults)
  const rows=[['实验','时间(s)','端电压(V)','SOC(%)','容量(Ah)','开路电压(V)',...vars]]
  runs.forEach((d,i)=>d.time.forEach((t,j)=>rows.push(['ABCD'[i],t,d.voltage[j],d.soc[j],d.ah[j],d.ocv?.[j]??'',...vars.map(k=>d.config[k])])))
  csv(runs.length===1?'time':'compare',rows)
}
function spaceCSV(d){
  const rows=[['时间(s)','位置(μm)','区域','电解液浓度(mol/m³)','液相电势(V)','固相电势(V)','表面浓度(mol/m³)','界面电流(A/m²)']]
  const n=d.csn[0].length,p=d.x.length-d.csp[0].length
  d.x.forEach((x,i)=>{
    const tag=i<n?'n':i>=p?'p':'',j=i<n?i:i-p
    rows.push([d.time[frame],x,tag==='n'?'负极':tag==='p'?'正极':'隔膜',d.ce[frame][i],d.pe[frame][i],...['ps','cs','j'].map(k=>tag?d[k+tag][frame][j]:'')])
  })
  csv('space-'+frame,rows)
}
function menu(show){
  $('#exports').hidden=!show
  $('#export').setAttribute('aria-expanded',show)
}
$('#export').onclick=()=>menu($('#exports').hidden)
document.addEventListener('click',e=>{if(!e.target.closest('#export'))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
all('[data-file]').forEach(b=>b.onclick=()=>{
  if(!$('#modules').hidden)return notify('请在专题实验结果中导出对应的数据。')
  if(!data)return notify('请先运行仿真。')
  switch(b.dataset.file){
    case 'time':timeCSV([data]);break
    case 'space':spaceCSV(data);break
    case 'all':download(data.config.cell+'.json',JSON.stringify(data),'application/json');break
    case 'picture':{
      const plotNow=$('#lab').hidden?comparisonPlot:plot
      if(!plotNow||!plotNow.el.clientWidth)return notify('请先打开工作台或实验对比。')
      download('chart.svg',plotNow.toSVG(),'image/svg+xml');break
    }
  }
})
function route(){
  const key=location.hash.slice(1)
  const target=modelIDs.includes(key)||key==='modules'?'#modules':['#lab','#compare','#theory'].includes(location.hash)?location.hash:'#lab'
  if(target==='#modules')openModules(key,modal,download)
  else closeModules()
  if($('.full'))expand($('.full'))
  all('nav a').forEach(a=>{
    const active=a.hash===target
    a.classList.toggle('active',active)
    $(a.hash).hidden=!active
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
  })
  if(target!=='#lab')pause()
  if(target==='#compare')renderCompare()
  window.scrollTo(0,0)
}
$('#theory').innerHTML=theory
all('[data-go]').forEach(b=>b.onclick=()=>{location.hash='lab';showTab(+b.dataset.go)})
fillIcons()
controls(defaults)
fetchSaved()
renderCompare()
const legacy=new URLSearchParams(location.search).get('model')
if(!location.hash&&legacy)history.replaceState({},'', '/#'+(modelIDs.includes(legacy)?legacy:'lab'))
fetch('./api/distribution').then(r=>r.json()).then(r=>$('#windows').hidden=!r.windows).catch(()=>{})
window.addEventListener('hashchange',route)
route()
simulate()
