import * as T from './three.js';

// Warm, creamy tom yum with irregular chili-oil slicks, tiny red flakes and a subtle sheen.
// Generated locally so the original model and UVs remain unchanged.
function rng(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
function makeBroth(){
 const c=document.createElement('canvas'),N=c.width=c.height=256,ctx=c.getContext('2d');
 const p=ctx.createImageData(N,N),R=rng(73519);
 const oil=document.createElement('canvas');oil.width=oil.height=N;const og=oil.getContext('2d');og.fillStyle='#bababa';og.fillRect(0,0,N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=x/N*2*Math.PI,v=y/N*2*Math.PI;
  const swirl=Math.sin(u*4+Math.sin(v*2)*1.8)+.57*Math.cos(v*5+Math.sin(u*3)*2.1)+.29*Math.sin(u*13-v*9);
  const sheen=Math.max(0,swirl-.3)*.46,red=Math.max(0,-swirl-.62)*.70, grain=(R()-.5)*4;
  const pos=(y*N+x)*4;
  p.data[pos]=195+sheen*49-red*25+grain;p.data[pos+1]=72+sheen*72-red*29+grain;
  p.data[pos+2]=25+sheen*31-red*3+grain;p.data[pos+3]=255;
 }
 ctx.putImageData(p,0,0);
 for(let j=0;j<190;j++){
  const x=R()*N,y=R()*N,s=.5+R()**3*5,ang=R()*Math.PI;
  const flatten=.46+R()*.45;
  ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.scale(1,flatten);
  og.save();og.translate(x,y);og.rotate(ang);og.scale(1,flatten);
  const gloss=og.createRadialGradient(0,0,.08*s,0,0,s);gloss.addColorStop(0,'#323232');gloss.addColorStop(.58,'#545454');gloss.addColorStop(1,'#54545400');
  og.fillStyle=gloss;og.fillRect(-s,-s,s*2,s*2);og.restore();
  const gr=ctx.createRadialGradient(-.27*s,-.28*s,.08*s,0,0,s);
  gr.addColorStop(0,'rgba(255,190,93,.65)');gr.addColorStop(.58,'rgba(218,90,30,.53)');gr.addColorStop(.79,'rgba(130,38,15,.54)');gr.addColorStop(1,'rgba(130,38,15,0)');
  ctx.fillStyle=gr;ctx.fillRect(-s,-s,s*2,s*2);ctx.restore();
 }
 for(let j=0;j<92;j++){
  const x=R()*N,y=R()*N;ctx.save();ctx.translate(x,y);ctx.rotate(R()*Math.PI);
  ctx.fillStyle=j%9===0?'rgba(92,94,33,.65)':'rgba(132,33,12,.59)';
  ctx.fillRect(0,0,.5+R()*1.9,.35+R()*.84);ctx.restore();
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;const roughness=new T.CanvasTexture(oil);roughness.wrapS=roughness.wrapT=T.RepeatWrapping;return {tex,roughness};
}
// Procedural reflections: a broad ceiling softbox plus a thinner rim highlight.
let studioMap;
function studioReflection(){
 if(studioMap)return studioMap;
 const c=document.createElement('canvas');c.width=256;c.height=128;
 const ctx=c.getContext('2d'),sky=ctx.createLinearGradient(0,0,0,128);
 sky.addColorStop(0,'#a59f8e');sky.addColorStop(.36,'#504751');sky.addColorStop(.59,'#1c171b');sky.addColorStop(1,'#261b14');
 ctx.fillStyle=sky;ctx.fillRect(0,0,256,128);
 const lamp=(x,y,w,h)=>{ctx.save();ctx.translate(x,y);ctx.scale(w,h);
  const r=ctx.createRadialGradient(0,-.05,.21,0,0,1);r.addColorStop(0,'#fff9eb');r.addColorStop(.52,'#ffe9cae8');r.addColorStop(1,'#ffe9ca00');
  ctx.fillStyle=r;ctx.fillRect(-1,-1,2,2);ctx.restore();};
 lamp(71,43,52,13);lamp(192,37,38,8);
 const env=new T.CanvasTexture(c);env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping;studioMap=env;return env;
}
// Warm the baked shrimp albedo without tinting the eyes or blowing out shell detail.
export function shrimpColor(r,g,b){
 const Y=(.2126*r+.7152*g+.0722*b);
 const shell=T.MathUtils.smoothstep(Y,31,72)*T.MathUtils.smoothstep(r-b,12,43);
 const pale=T.MathUtils.smoothstep(Y,88,207);
 const red=Math.min(255,119+r*.55);
 const green=Math.min(241,41+g*.84+30*pale);
 const blue=Math.min(230,26+b*.72+57*pale);
 return [r+(red-r)*shell,g+(green-g)*shell,b+(blue-b)*shell];
}
export function dressShrimps(nodes){
 const env=studioReflection(),maps=new Map(),materials=new Map();
 function repalette(old){
  if(!old?.image)return old;
  if(maps.has(old))return maps.get(old);
  const c=document.createElement('canvas'),img=old.image;
  c.width=img.width;c.height=img.height;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
  const p=ctx.getImageData(0,0,c.width,c.height),d=p.data;
  for(let i=0;i<d.length;i+=4){
   if(d[i+3]===0)continue;
   const [r,g,b]=shrimpColor(d[i],d[i+1],d[i+2]);
   d[i]=r;d[i+1]=g;d[i+2]=b;
  }
  ctx.putImageData(p,0,0);
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;t.flipY=old.flipY;t.channel=old.channel;
  t.wrapS=old.wrapS;t.wrapT=old.wrapT;t.offset.copy(old.offset);t.repeat.copy(old.repeat);
  t.center.copy(old.center);t.rotation=old.rotation;t.anisotropy=2;
  maps.set(old,t);
  return t;
 }
 const cooked=old=>{
  if(materials.has(old))return materials.get(old);
  let map=old.map;
  try{map=repalette(map);}catch(e){console.warn('Using original shrimp texture',e);}
  const m=new T.MeshPhysicalMaterial({map,color:0xfff6ee,side:old.side,
   roughness:.46,metalness:0,clearcoat:.25,clearcoatRoughness:.40,specularIntensity:.42,
   envMap:env,envMapIntensity:.25,emissive:0xa44225,emissiveIntensity:.065});
  materials.set(old,m);return m;
 };
 nodes.forEach(node=>node.traverse(o=>{
  if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(cooked):cooked(o.material);
 }));
}
// Relight just the noodles. Keep the baked creases and UVs; shift the muted
// olive texture toward egg-noodle gold, then apply a low, broad wet highlight.
export function noodlePaths(){
 const result=[],rand=rng(10029),step=.00265;
 for(let row=-13;row<=13;row++){
  const lane=row*step,phase=rand()*.9,tilt=.26;
  const reach=Math.sqrt(.0361**2-lane**2),ridge=[];
  for(let j=0;j<=Math.max(8,Math.ceil(reach*2200));j++){
   const u=j/Math.max(8,Math.ceil(reach*2200)),x=(2*u-1)*reach;
   const taper=Math.sin(Math.PI*u)**.55;
   const wave=300*x*2.05+phase+row*.48;
   const y=lane+taper*(.00175*Math.sin(wave)+.00061*Math.sin(2.08*wave+row*.34)+.00062*Math.sin(x*170+row*.51));
   const X=x*Math.cos(tilt)-y*Math.sin(tilt)+.0015,Y=x*Math.sin(tilt)+y*Math.cos(tilt)+.0012;
   const z=.032+Y*.019+taper*(.0018+.0010*Math.sin(x*255+row*1.6)+.00033*Math.cos(wave))-.0012*(1-taper);
   ridge.push([X,Y,z]);
  }
  result.push({ridge,radius:.00078+rand()*.00020,tone:rand()});
 }
 return result;
}
function addNoodleStrands(o){
 const original=o.geometry.clone(),p=original.attributes.position;
 // Push down just the crown of the baked loaf; the sidewall and original UVs stay.
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i);
  p.setZ(i,z-.0036*T.MathUtils.smoothstep(z,.021,.033));
 }
 p.needsUpdate=true;original.computeVertexNormals();o.geometry=original;
 const mats=[0xe5a645,0xebb557,0xf1c268,0xf5ca75].map(color=>new T.MeshPhysicalMaterial({
  color,roughness:.43,clearcoat:.30,clearcoatRoughness:.37,envMap:studioReflection(),envMapIntensity:.34,specularIntensity:.58
 }));
 // Merge by hue: four additional draw calls, not one per strand.
 const bins=mats.map(()=>({p:[],n:[],idx:[]}));
 for(const {ridge,radius,tone} of noodlePaths()){
  const curve=new T.CatmullRomCurve3(ridge.map(p=>new T.Vector3(...p)));
  const geo=new T.TubeGeometry(curve,ridge.length-1,radius,7,false);
  const b=bins[Math.min(3,Math.floor(tone*4))],off=b.p.length/3;
  for(const v of geo.attributes.position.array)b.p.push(v);
  for(const v of geo.attributes.normal.array)b.n.push(v);
  for(const v of geo.index.array)b.idx.push(off+v);
  geo.dispose();
 }
 bins.forEach((b,i)=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
  g.setIndex(b.idx);
  const strand=new T.Mesh(g,mats[i]);strand.name='Noodle strands '+i;o.add(strand);
 });
}
export function dressNoodles(node){
 if(!node)return;
 const env=studioReflection(),cache=new Map();
 function warmedMap(old){
  if(!old?.image)return null;
  if(cache.has(old))return cache.get(old);
  try{
   const src=old.image, scale=Math.min(1,1024/Math.max(src.width,src.height));
   const c=document.createElement('canvas');
   c.width=Math.max(1,Math.round(src.width*scale));c.height=Math.max(1,Math.round(src.height*scale));
   const ctx=c.getContext('2d');ctx.drawImage(src,0,0,c.width,c.height);
   const pixels=ctx.getImageData(0,0,c.width,c.height),d=pixels.data;
   for(let i=0;i<d.length;i+=4){
    const y=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
    const v=Math.pow(T.MathUtils.clamp((y-.035)/.86,0,1),.79);
    d[i]=Math.round(139+113*v);
    d[i+1]=Math.round(96+125*v);
    d[i+2]=Math.round(41+111*v);
   }
   ctx.putImageData(pixels,0,0);
   const out=new T.CanvasTexture(c);out.colorSpace=T.SRGBColorSpace;out.flipY=old.flipY;
   out.wrapS=old.wrapS;out.wrapT=old.wrapT;out.offset.copy(old.offset);out.repeat.copy(old.repeat);out.center.copy(old.center);out.rotation=old.rotation;
   out.channel=old.channel;out.anisotropy=2;out.needsUpdate=true;cache.set(old,out);return out;
  }catch(e){return null;}
 }
 const noodleMeshes=[];node.traverse(o=>{
  if(!o.isMesh)return;noodleMeshes.push(o);
  const fresh=old=>{
   const map=warmedMap(old?.map);
   return new T.MeshPhysicalMaterial({map,color:map?0xfff3d5:0xdfa95e,side:old?.side??T.FrontSide,
    roughness:.49,metalness:0,clearcoat:.31,clearcoatRoughness:.38,specularIntensity:.62,
    envMap:env,envMapIntensity:.30,emissive:0x8c4b13,emissiveIntensity:.12});
  };
  o.material=Array.isArray(o.material)?o.material.map(fresh):fresh(o.material);
 });
 noodleMeshes.forEach(addNoodleStrands);
}

function rippleMap(){
 const c=document.createElement('canvas'),n=c.width=c.height=128,ctx=c.getContext('2d'),p=ctx.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const a=x/n*6.2831853,b=y/n*6.2831853;
   const v=128+27*Math.sin(3*a+2*b+.8*Math.sin(3*b))+15*Math.cos(a*4-b*5)+8*Math.sin(12*a+11*b);
   const i=(y*n+x)*4;p.data[i]=p.data[i+1]=p.data[i+2]=v;p.data[i+3]=255;
 }
 ctx.putImageData(p,0,0);const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;return map;
}
export function brothFor(mesh){
 const {tex:texture,roughness:oil}=makeBroth(),env=studioReflection(),ripple=rippleMap();
 mesh.traverse(o=>{if(!o.isMesh)return;
   const shell=new T.MeshPhysicalMaterial({map:texture,color:0xffdcab,metalness:0,roughness:.58,roughnessMap:oil,clearcoat:.62,clearcoatRoughness:.28,
     envMap:env,envMapIntensity:1.48,ior:1.34,specularIntensity:.9,bumpMap:ripple,bumpScale:.00024,
     emissive:0x6c1f05,emissiveIntensity:.14,transparent:true,opacity:.53,depthWrite:false,side:T.DoubleSide});
   // Preserve the visible noodles below the surface; reflections are a little denser at a low angle.
   shell.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a = min(0.81, diffuseColor.a + 0.19 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0));\n#include <opaque_fragment>');
   };
   o.material=shell;o.renderOrder=3;
 });
 return t=>{
  texture.offset.set(Math.sin(t*.35)*.023,Math.sin(t*.26)*.018);oil.offset.copy(texture.offset);
  ripple.offset.set((t*.024)%1,(t*.018)%1);
 };
}

// Thin translucent steam with upward advection and turbulent edges. Each strip is a
// camera-facing layer in 3D, not a white puff texture. The smoke stays in the cup's space.
export function createSteam(model){
 const container=new T.Group(),planes=[];
 model.add(container);container.visible=false;
 const geometry=new T.PlaneGeometry(1,1);
 const vertex=`
 varying vec2 vP;
 void main(){
  vP=uv;
  vec4 pos=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
  vec2 sz=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
  pos.xy+=position.xy*sz;
  gl_Position=projectionMatrix*pos;
 }`;
 const fragment=`
 varying vec2 vP;uniform float clockSec,seed,amount;
 float hash2(vec2 a){a=fract(a*vec2(123.34,456.21));a+=dot(a,a+45.32);return fract(a.x*a.y);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}
 float fb(vec2 p){return .57*noise2(p)+.28*noise2(p*2.07+7.)+.15*noise2(p*4.17+17.);}
 void main(){
  vec2 uv=vP;float t=clockSec,y=uv.y;
  float sway=(fb(vec2(seed+y*3.6,t*.24-y*1.45))-.50)*(.23+y*.67);
  float core=.48+sway+.13*sin(y*7.5-t*.79+seed);
  float spread=.057+y*.30;
  vec2 sp=vec2((uv.x-core)/(spread+.01),y*4.8-t*1.12+seed);
  float cloud=fb(vec2(sp.x*1.37+y*3.0,sp.y));
  float voids=fb(vec2(sp.x*2.47-2.0,sp.y*1.43+t*.13));
  float w=exp(-sp.x*sp.x*1.42);
  float taper=smoothstep(.005,.15,y)*(1.0-smoothstep(.63,1.,y));
  float edge=smoothstep(0.,.18,uv.x)*(1.0-smoothstep(.82,1.,uv.x));
  float strands=smoothstep(.25,.68,cloud+.19*voids)*(.51+.55*voids);
  float alpha=w*strands*taper*edge*amount;
  if(alpha<.004)discard;
  vec3 color=mix(vec3(.72,.74,.77),vec3(.99,.97,.91),.32+.55*cloud);
  gl_FragColor=vec4(color,alpha);
  #include <colorspace_fragment>
 }`;
 const vents=[[-.022,-.018],[-.007,-.027],[.014,-.023],[.027,-.008],[-.026,.006],[-.011,.018],[.010,.021],[.023,.014],[0,0]];
 for(let i=0;i<vents.length;i++){
  const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{clockSec:{value:0},seed:{value:7.3+i*5.51},amount:{value:0}},transparent:true,depthWrite:false,depthTest:true,toneMapped:false,side:T.DoubleSide});
  const q=new T.Mesh(geometry,m);q.frustumCulled=false;q.renderOrder=8+i;
  container.add(q);planes.push(q);
 }
 return {setVisible(v){container.visible=v;},
  update(t){for(let i=0;i<planes.length;i++){
   const q=planes[i],h=.066+(i%4)*.016,[x,z]=vents[i];
   q.position.set(x+Math.sin(t*.43+i)*.003,.035+h*.47+Math.sin(t*.46+i)*.003,z);
   q.scale.set(.048+(i%3)*.011,h,1);
   q.material.uniforms.clockSec.value=t+i*.43;
   q.material.uniforms.amount.value=(.28+.065*Math.sin(t*.53+i*1.8))*Math.min(1,t*1.6);
  }}
 };
}
