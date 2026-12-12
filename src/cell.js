/* The cutaway is a schematic. Animation speed and particle count aren't
   representations of molecular trajectories, time or local concentration. */
export function drawCell(el, config, inspect) {
  const dis=config.mode==='discharge', oxide=config.cell==='Chen2020'?'NMC811':'LFP'
  const labs=['铜集流体','负极 · 石墨','隔膜','正极 · '+oxide,'铝集流体']
  const trip=(from,to)=>dis?[from,to]:[to,from]
  const grad=(name,colors)=>`<radialGradient id="${name}" cx="35%" cy="23%" r="75%">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</radialGradient>`
  const dot=(li,r,animated=false)=>`<circle r="${r+1.5}" fill="#ffffff" opacity=".58"/><circle r="${r}" fill="url(#${li?'mint':'gold'})"/><path d="M-${r*.49} 0h${r*.98}${li?'M0 -'+r*.49+'v'+r*.98:''}" fill="none" stroke="white" stroke-width="${r*.196}" stroke-linecap="round"/>`
  const charge=(x,y,li,r)=>`<g transform="translate(${x},${y})">${dot(li,r)}</g>`
  function move(x,z,y,isIon,duration,offset){
    const [a,b]=trip(x,z)
    return `<g transform="translate(${a},${y})"><g><animateTransform attributeName="transform" type="translate" from="0 0" to="${b-a} 0" begin="-${duration*offset}s" dur="${duration}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.09;0.91;1" begin="-${duration*offset}s" dur="${duration}s" repeatCount="indefinite"/>${dot(isIon,isIon?10.5:9.5)}</g></g>`
  }
  const arrows=[[282,466,113],[238,519,156],[293,487,199]]
  const labels=[ [60,51,229,20,91],[205,205,225,111,211],[371,357,230,322,113],[541,542,221,435,209],[694,661,227,644,100] ]
  el.innerHTML=`<svg viewBox="0 0 760 318" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="电芯剖面示意，点击各结构查看原理">
  <defs>
    ${grad('mint',['#93ffe2','#18d6a7','#00bb8e','#069577'])}
    ${grad('gold',['#ffe69b','#ffbb3c','#ff9d05','#ef7a03'])}
    <linearGradient id="wire"><stop stop-color="#c07b47"/><stop offset=".24" stop-color="#6d8099"/><stop offset="1" stop-color="#94a9c1"/></linearGradient>
    <filter id="blur" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="8"/></filter>
    <marker id="arrow" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 12 6 0 12 3 6Z" fill="#00d6a4" stroke="white" stroke-width=".65"/></marker>
  </defs>
  <ellipse cx="376" cy="237" rx="311" ry="11" fill="#6b89b2" filter="url(#blur)" opacity=".245"/>
  <path d="M79 104V39Q79 23 95 23H665Q681 23 681 39V94" stroke="url(#wire)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
  <path d="M80 82V39Q80 24 96 24H665Q682 24 682 39V94" stroke="#f9fcff" stroke-width=".8" opacity=".55" fill="none"/>
  ${[258,502].map(x=>`<path transform="translate(${x} 23) scale(${dis?1:-1} 1)" d="M-12 0H10M3-6l8 6-8 6" stroke="#ed9206" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`).join('')}
  ${move(91,353,23,false,5,.3)}${move(407,670,23,false,5,.67)}
  <g transform="translate(380 23)"><rect x="-24" y="-19" width="48" height="38" rx="10" fill="#fff" stroke="#acbbd0" stroke-width="1.8"/>
  ${dis?'<path d="M3-13 -10 2H-2L-4 13 10-3H2Z" fill="#ffb011" stroke="#fda500" stroke-linejoin="round" stroke-width="1.5"/>':'<path d="M-8-5V5M5-10V10M11 0h7M14.5-3.5V3.5M-19 0h7" stroke="#ed9206" stroke-width="2.7" stroke-linecap="round"/>'}</g>
  <image href="./assets/cell.webp" x="24" y="34" width="712" height="237.333"/>
  <g stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".96"><path d="M58 157h17M677 157h17m-8.5-8.5v17"/></g>
  ${[[132,122,8],[185,182,8.5],[233,104,9.5],[132,204,7],[272,213,7],[516,126,8],[566,193,9],[594,114,7],[614,161,9],[460,217,7.2]].map(([x,y,r])=>charge(x,y,true,r)).join('')}
  ${arrows.map(([x,z,y],i)=>{
    const [a,b]=trip(x,z)
    return `<path d="M${a} ${y}H${b}" stroke="white" stroke-width="5.5" opacity=".45" stroke-dasharray="8 7"/><path d="M${a} ${y}H${b}" stroke="#00d6a4" stroke-width="3.8" stroke-linecap="round" stroke-dasharray="8 7" marker-end="url(#arrow)"/>${move(x+7,z-7,y,true,[4.1,5.4,4.7][i],[.35,.68,.5][i])}`
  }).join('')}
  ${labels.map(([tx,x,y,left,w],i)=>`<g class="zone" tabindex="0" role="button" data-n="${i}" aria-label="${labs[i]}" fill="#465872">
  <rect x="${left}" y="67" width="${w}" height="246" rx="9" fill="transparent"/>
  <path d="M${x} ${y}V260L${tx} 274V282" fill="none" stroke="#92a1b6" stroke-width="1.3"/>
  <circle cx="${x}" cy="${y}" r="3.3" fill="#fff" stroke="#8a9ab1" stroke-width="1.4"/>
  <text x="${tx}" y="305" text-anchor="middle" font-size="16.5" font-weight="500">${labs[i]}</text></g>`).join('')}
  </svg>`
  el.querySelectorAll('.zone').forEach((node,i)=>{
    node.onclick=()=>inspect(labs[i],i)
    node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.onclick()}}
  })
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) el.firstChild.pauseAnimations()
}
