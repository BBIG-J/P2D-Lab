import * as T from "./three.module.js";

const V=(x,y,z)=>new T.Vector3(x,y,z);
const TURQUOISE=0x8df9e3, AMBER=0xffbc74, ICE=0xc7eaff;
const low=new T.Color(0x25376e), high=new T.Color(0x88ede2);
const painted=()=>new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
const solid=(color,roughness=.5,metalness=.12)=>new T.MeshStandardMaterial({color,roughness,metalness});
const light=color=>new T.MeshBasicMaterial({color});
const ball=new T.SphereGeometry(1,20,14);
const grain=new T.IcosahedronGeometry(1,5);
const positions=grain.attributes.position;
for(let i=0;i<positions.count;i++){
 const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
 const rough=1+.075*Math.sin(9*x+3*y)*Math.cos(7*z-4*y)+.027*Math.sin(16*y+7*z);
 positions.setXYZ(i,x*rough,y*rough,z*rough);
}
grain.computeVertexNormals();
// Split normals retain mineral facets while a radial component softens triangle seams.
const normal=grain.attributes.normal;
for(let i=0;i<normal.count;i++){
 const n=V(normal.getX(i),normal.getY(i),normal.getZ(i));
 n.lerp(V(positions.getX(i),positions.getY(i),positions.getZ(i)).normalize(),.55).normalize();
 normal.setXYZ(i,n.x,n.y,n.z);
}
const micro=new Uint8Array(96*96*4);
let seed=1971;
for(let i=0;i<micro.length;i+=4){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const shade=seed>>>24;
 micro.set([shade,shade,shade,255],i);
}
const relief=new T.DataTexture(micro,96,96);
relief.magFilter=T.LinearFilter;relief.minFilter=T.LinearFilter;
relief.wrapS=relief.wrapT=T.RepeatWrapping;relief.needsUpdate=true;


function mesh(group,geometry,material,position=V(0,0,0),size=1){
 const item=new T.Mesh(geometry,material);item.position.copy(position);item.scale.setScalar(size);if(material.isMeshStandardMaterial&&!material.transparent&&geometry!==ball){
    item.castShadow=true; item.receiveShadow=true;
    if(geometry===grain){material.bumpMap=relief;material.bumpScale=.009;}
 }
 group.add(item);return item;
}
function block(group,w,h,d,material,x,y,z){return mesh(group,new T.BoxGeometry(w,h,d),material,V(x,y,z));}
function curve(fn){
 const points=Array.from({length:23},(_,i)=>fn(i/22));
 return new T.CatmullRomCurve3(points);
}
function tube(group,path,r,material){
 return mesh(group,new T.TubeGeometry(path,42,r,8,false),material);
}
function markers(group,count,color,r){
 const material=solid(color,.25,.05);
 material.emissive.setHex(color);material.emissiveIntensity=.20;
 return Array.from({length:count},()=>mesh(group,ball,material,V(0,0,0),r));
}
function travel(dots,path,progress,direction,opacity=1){
 dots.forEach((dot,i)=>{
  dot.castShadow=false;dot.visible=direction!==0;
  const phase=(progress+i/dots.length)%1;
  dot.position.copy(path.getPoint(direction>0?phase:1-phase));
  dot.scale.setScalar(.052*opacity);
 });
}
function arrow(group,color){
 const item=new T.ArrowHelper(V(1,0,0),V(0,0,0),.3,color,.09,.068);
 group.add(item);return item;
}
function setArrow(item,start,direction,length){
 item.visible=direction.lengthSq()>0;item.position.copy(start);
 if(item.visible){item.setDirection(direction.normalize());item.setLength(length,.10,.08);}
}
function sample(row,f){
 const i=Math.max(0,Math.min(row.length-1,f*row.length-.5)),start=Math.floor(i);
 return T.MathUtils.lerp(row[start],row[Math.min(start+1,row.length-1)],i-start);
}
function rangeColor(material,value,min,max){
 material.color.copy(low).lerp(high,max===min?.5:T.MathUtils.clamp((value-min)/(max-min),0,1));
}

function particle(group){
 const shell=mesh(group,new T.SphereGeometry(1.14,72,48,Math.PI,Math.PI),solid(0x607d88,.68,.18));
 shell.rotation.z=.18;
 const rings=Array.from({length:40},(_,i)=>mesh(group,new T.RingGeometry(1.14*i/40,1.14*(i+1)/40,100),painted(),V(0,0,.005)));
 const rim=mesh(group,new T.TorusGeometry(1.14,.015,10,112),solid(0xa0b6be),V(0,0,.007));
 for(const r of [.38,.76]){
  const line=mesh(group,new T.TorusGeometry(r,.004,6,88),light(0xc2e0e9),V(0,0,.011));
  line.material.transparent=true;line.material.opacity=.18;
 }
 const surface=Array.from({length:80},(_,i)=>{
  const angle=i*2.399963,y=(i+.5)/80;
  const z=-y*1.14,r=1.14*Math.sqrt(1-y*y);
  const item=mesh(group,grain,solid(i%4?0x526e78:0x7c9399,.69),V(r*Math.cos(angle),r*Math.sin(angle),z),.044+(i%5)*.011);
  item.rotation.set(i,i*.13,0);return item;
 });
 const traces=[.10,2.19,4.38].map(angle=>({
  dir:V(Math.cos(angle),Math.sin(angle),0),
  vectors:[arrow(group,ICE),arrow(group,ICE),arrow(group,AMBER)],
  dots:markers(group,3,TURQUOISE,.05)
 }));
 return (row,p,phase,min,max)=>{
  rings.forEach((item,i)=>rangeColor(item.material,row[i],min,max));
  traces.forEach(({dir,vectors,dots})=>{
   [17,30,40].forEach((j,k)=>{
    const direction=Math.sign(j===40?Number(p.flux):row[j-1]-row[j]);
    const r=j/40*1.14,len=j===40?.38:.22,start=dir.clone().multiplyScalar(r-direction*len/2).add(V(0,0,.035));
    setArrow(vectors[k],start,dir.clone().multiplyScalar(direction),len);
    const f=(phase*5+j/40)%1;
    dots[k].visible=direction!==0;
    dots[k].position.copy(start).addScaledVector(dir,direction*f*len);
   });
  });
 };
}

function transport(group,mode){
 const salt=mode==="salt",electronic=mode==="solid";
 const tiles=Array.from({length:40},(_,i)=>block(group,.090,.24,1.46,painted(),-1.755+i*.09,-.44,-.01));
 const edge=solid(electronic?0xb88158:0x82a8aa,.4,electronic?.65:.14);
 for(const x of [-1.82,1.82])if(!salt||x<0)block(group,.12,.37,1.51,edge,x,-.4,0);
 const lanes=[-.53,0,.53].map((z,i)=>{
  const path=curve(t=>V(-1.8+3.6*t,-.17+.075*Math.sin(t*10+i)*Math.sin(Math.PI*t),z+.12*Math.sin(t*11+i)));
  if(!electronic){
   const water=new T.MeshPhysicalMaterial({color:0x368aaf,roughness:.22,transparent:true,opacity:.34,depthWrite:false});
   tube(group,path,.104,water);
  }else{
   tube(group,path,.035,solid(0x62516a,.42,.58));
  }
  return {path,dots:markers(group,6,electronic?AMBER:TURQUOISE,.052),
          vectors:[arrow(group,ICE),arrow(group,ICE),arrow(group,salt?AMBER:ICE)]};
 });
 const material=solid(electronic?0x354550:salt?0xc8caca:0x5c8994,.68,.15);
 if(salt){
  // Polymer fibrils bound the liquid lanes, with transverse bridges below their centre-lines.
  for(let lane=0;lane<4;lane++)for(let j=0;j<6;j++){
   const z=-.8+lane*.53;
   tube(group,curve(t=>V(-1.8+3.6*t,-.19+.043*Math.sin(t*23+j),
        z+.045*Math.cos(t*17+j)+.012*(j-2))),.014+(j%3)*.005,material);
  }
  for(let k=0;k<16;k++)tube(group,curve(t=>V(-1.67+k*.22+.055*Math.sin(t*15+k),
      -.28+.021*Math.cos(t*11+k),-.78+1.56*t)),.014,material);
 }
 for(let x=0;x<(salt?0:14);x++)for(let z=0;z<4;z++){
  const px=-1.67+x*.256,pz=-.79+z*.53+.035*Math.sin(x*3+z);
  const radius=.086+.045*(.5+.5*Math.sin(x*7+z*9));
  const bead=mesh(group,grain,material,V(px,-.12+.07*Math.sin(x+z),pz),radius);
  bead.scale.y*=salt?.77:1.15;bead.rotation.set(x*.36,z*.8,x*.48);
 }
 if(electronic){
  const footprint=solid(0xa76c43,.43,.68);
  block(group,.27,.055,1.20,footprint,-1.97,-.29,0);
  block(group,.27,.055,1.20,footprint,1.97,-.29,0);
 }
 return (row,p,phase,min,max)=>{
  tiles.forEach((item,i)=>rangeColor(item.material,sample(row,(i+.5)/40),min,max));
  const current=Number(p.current)*phase;
  lanes.forEach(({path,dots,vectors})=>{
   if(salt){
    [9,22,39].forEach((j,k)=>{
     const direction=Math.sign(j===39?Number(p.flux):sample(row,j/40-.025)-sample(row,j/40+.025));
     const len=.36, center=path.getPoint(j/40), tangent=path.getTangent(j/40);
     const start=center.addScaledVector(tangent,-direction*len/2).add(V(0,.045,0));
     setArrow(vectors[k],start,tangent.clone().multiplyScalar(direction),len);
     for(let n=0;n<2;n++){
      const dot=dots[k*2+n];dot.visible=direction!==0;
      dot.position.copy(start).addScaledVector(tangent,direction*len*((phase*6+n*.5)%1));
     }
    });
   }else{
    const direction=Math.sign(current);
    travel(dots,path,phase*phase*6,direction*(electronic?-1:1));
    vectors.forEach((v,i)=>{
     const u=.20+i*.30;
     const start=path.getPoint(u).add(V(-direction*.14,.10,0));
     setArrow(v,start,V(direction,0,0),.35);
    });
   }
  });
 };
}

function interfaceScene(group){
 const brine=new T.MeshPhysicalMaterial({color:0x318ba5,roughness:.28,transparent:true,opacity:.28,depthWrite:false});
 block(group,1.94,.58,1.56,brine,-.99,-.24,0);
 const rock=[0x52616f,0x7a685b,0x43535e,0x8b735c].map(c=>solid(c,.68,.24));
 for(let x=0;x<5;x++)for(let z=0;z<4;z++){
  const seed=5*x+z;
  const item=mesh(group,grain,rock[seed%4],V(.17+x*.345,-.13+.035*Math.sin(seed),-.63+z*.42),.235+.035*Math.sin(seed*6));
  item.scale.y*=.84;item.rotation.set(x,z,seed);
 }
 const tracks=[{dir:-1,color:AMBER,z:-.42,y:.17},{dir:1,color:TURQUOISE,z:.43,y:.14}].map(({dir,color,z,y})=>{
  const path=curve(t=>V(-1.55+2.47*t,y+.15*Math.sin(Math.PI*t),z+.16*Math.sin(Math.PI*t)));
  const strand=tube(group,path,.013,light(color));
  strand.material.transparent=true;
  const pointer=arrow(group,color),dots=markers(group,4,color,.052),site=mesh(group,new T.TorusGeometry(.14,.015,10,30),light(color),V(.16,.09,z));
  site.rotation.y=Math.PI/2;
  return {dir,path,strand,pointer,dots,site};
 });
 return (row,p,phase,min,max,eta)=>{
  const argument=96485.33212*eta/(2*8.314462618*Number(p.T));
  for(const {dir,path,strand,pointer,dots,site} of tracks){
   const relative=Math.exp(-dir*argument-Math.abs(argument));
   travel(dots,path,phase*5+.12*dir+1,dir,.54+.46*Math.sqrt(relative));
   strand.material.opacity=.2+.68*relative;
   site.scale.setScalar(.66+.44*relative);
   setArrow(pointer,path.getPoint(dir<0?.52:.37),V(dir,0,0),.45);
  }
 };
}

export function createPhysicsRenderer(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
 renderer.setClearColor(0x132831);
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.18;renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;
 const stage=new T.Scene();
 stage.fog=new T.FogExp2(0x132831,.065);
 stage.add(new T.HemisphereLight(0xe6faff,0x476476,1.15));
 for(const [position,color,power] of [[[-3,5,5],0xffe4bf,3],[[4,0,-3],0x96d6ff,2.1]]){
  const lamp=new T.DirectionalLight(color,power);lamp.position.set(...position);stage.add(lamp);
  if(position[0]<0){
   lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);
   Object.assign(lamp.shadow.camera,{left:-3,right:3,top:2.7,bottom:-2.7,near:.5,far:14});
   lamp.shadow.normalBias=.018;lamp.shadow.bias=-.0003;
  }
 }
 const camera=new T.OrthographicCamera(-2,2,2,-2,.1,30);
 const floor=mesh(stage,new T.PlaneGeometry(40,40),solid(0x19373d,.92),V(0,-1.25,0));
 floor.rotation.x=-Math.PI/2;
 const views={};
 for(const model of ["particle","salt","solid","liquid","bv"]){
  const group=new T.Group();stage.add(group);
  views[model]={group,update:model==="particle"?particle(group):model==="bv"?interfaceScene(group):transport(group,model)};
 }
 let lastWidth=0,lastHeight=0,lastRun,lastModel,min,max;
 function render(model,run,frame){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  if(width!==lastWidth||height!==lastHeight){
   renderer.setSize(width,height,false);lastWidth=width;lastHeight=height;
  }
  if(run!==lastRun){
   const values=run.frames.flat();min=Math.min(...values);max=Math.max(...values);lastRun=run;
  }
  const item=views[model],close=model==="particle",aspect=width/height;
  for(const view of Object.values(views))view.group.visible=view===item;
  floor.position.y=close?-1.28:-.59;
  if(model!==lastModel){renderer.shadowMap.needsUpdate=true;lastModel=model;}
  const vertical=Math.max(close?1.52:1.16,(close?1.34:2.18)/aspect);
  camera.left=-vertical*aspect;camera.right=vertical*aspect;camera.top=vertical;camera.bottom=-vertical;
  camera.position.set(close?4.3:2.7,close?1.23:4.1,close?6.5:7);
  camera.lookAt(0,close?0:-.13,0);camera.updateProjectionMatrix();
  item.update(run.frames[frame],run.parameters,frame/(run.time.length-1),min,max,run.x[frame]);
  renderer.render(stage,camera);
 };

 render.dispose=()=>{
   stage.traverse(m=>{m.geometry?.dispose();m.material?.dispose();m.shadow?.dispose()})
   renderer.dispose()
   renderer.forceContextLoss()
 }
 return render
}
