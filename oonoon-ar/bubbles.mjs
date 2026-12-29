import {smooth} from './motion.mjs?v=1.6';
import * as T from './three/three.module.min.js';

// Bubble centers and radii live in 3D. The logo is at z=0; passes occlude
// near/far bubbles correctly without applying a different tracker to the logo.
const seeds=Array.from({length:14},(_,i)=>({
 side:i%2?1:-1,phase:((i*59)%127)/127,period:3.55+((i*7)%10)*.24,
 lane:((i*11)%19)/19,size:((i*13)%17)/17,depth:((i*23+6)%29)/28-.5
}));
const clamp=(x)=>Math.max(0,Math.min(1,x));
export function projectBubbles(t,width,height,x,y,roll,yaw,pitch,live){
 const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
 return seeds.map((seed,i)=>{
   const p=(t/seed.period+seed.phase)%1;
   const xx=(seed.side*(.29+seed.lane*.45)+Math.sin(p*6.2+seed.phase*6)*.055)*width;
   const yy=(.48-p*1.15)*height;
   const zz=(seed.depth*.94+Math.sin(p*6.5+i)*.09)*width;
   const px=c*xx+s*zz, z1=-s*xx+c*zz;
   const py=cp*yy-sp*z1,z=sp*yy+cp*z1;
   const scale=1+Math.max(-.25,Math.min(.25,z/Math.max(1,width)*.25));
   return {x:x+cr*px-sr*py,y:y+sr*px+cr*py,z,
    radius:Math.max(1.3,width*(.020+seed.size*.028)*(1+.11*p)*scale),
    alpha:(smooth(0,.18,p)*(1-smooth(.78,1,p))*smooth(0,.56,t))*(live?.93:.84)};
 });
}
const vertex=`
varying vec3 surfaceNormal;
void main(){surfaceNormal=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`;
const fragment=`
varying vec3 surfaceNormal; uniform float fade;
void main(){
 vec3 n=normalize(surfaceNormal);
 float facing=max(0.0,n.z);
 float rim=pow(1.0-facing,2.4);
 vec3 n0=normalize(vec3(-.49,.50,.72)), n1=normalize(vec3(.53,-.40,.68));
 float g0=pow(max(0.0,dot(n,n0)),32.0);
 float g1=pow(max(0.0,dot(n,n1)),24.0);
 float angle=atan(n.y,n.x);
 float hue=.5+.5*sin(angle*2.1+facing*1.6);
 vec3 pearl=mix(vec3(.48,.83,.97),vec3(1.0,.79,.37),hue);
 vec3 rgb=mix(pearl,vec3(1.0,.99,.92),min(1.0,g0*1.13+g1*.45));
 float alpha=min(.91,.037+rim*.60+g0*.66+g1*.25)*fade;
 gl_FragColor=vec4(rgb,alpha);
}
`;
function meshRenderer(){
 const out=document.createElement('canvas');
 const r=new T.WebGLRenderer({canvas:out,alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setClearColor(0x000000,0);r.setPixelRatio(Math.min(devicePixelRatio||1,1.25));
 const g=new T.SphereGeometry(1,22,14),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,4096);camera.position.z=1800;
 const meshes=seeds.map(()=>{
  const m=new T.ShaderMaterial({uniforms:{fade:{value:1}},vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false});
  const mesh=new T.Mesh(g,m);scene.add(mesh);return mesh;
 });
 let ww=0,hh=0;
 return {out,paint(w,h,list,front){
  if(w!==ww||h!==hh){ww=w;hh=h;r.setSize(w,h,false);camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();}
  for(let i=0;i<list.length;i++){const p=list[i],m=meshes[i];m.visible=(p.z>=0)===front&&p.alpha>.012;
   if(!m.visible)continue;m.position.set(p.x-w/2,h/2-p.y,p.z);m.scale.setScalar(p.radius);m.material.uniforms.fade.value=p.alpha;}
  r.render(scene,camera);
 }};
}
// Ray/sphere intersections recreate spherical normals when WebGL is unavailable.
function rayTexture(){
 const dim=96, out=document.createElement('canvas');out.width=out.height=dim;
 const ctx=out.getContext('2d'), im=ctx.createImageData(dim,dim);
 for(let j=0;j<dim;j++)for(let i=0;i<dim;i++){
  const x=(i+.5)/dim*2-1,y=1-(j+.5)/dim*2,r2=x*x+y*y;if(r2>=1)continue;
  const z=Math.sqrt(1-r2), rim=Math.pow(1-z,2.4);
  const g0=Math.pow(clamp((-x*.49+y*.50+z*.72)*1.001),32);
  const g1=Math.pow(clamp((x*.53-y*.4+z*.68)*1.051),24);
  const hue=.5+.5*Math.sin(Math.atan2(y,x)*2.1+z*1.6),glint=clamp(g0*1.13+g1*.45);
  const k=(j*dim+i)*4;
  im.data[k]=255*((.48+.52*hue)*(1-glint)+glint);
  im.data[k+1]=255*((.83-.04*hue)*(1-glint)+.99*glint);
  im.data[k+2]=255*((.97-.60*hue)*(1-glint)+.92*glint);
  im.data[k+3]=255*Math.min(.91,.037+rim*.60+g0*.66+g1*.25)*clamp((1-r2)*25);
 }
 ctx.putImageData(im,0,0);return out;
}
export function makeBubbleField(){
 let gpu=null,sprite=null,attempt=false,slow=0;
 function init(){
   if(attempt)return;attempt=true;
   try{gpu=meshRenderer();gpu.out.addEventListener('webglcontextlost',()=>{gpu=null;});}
   catch {gpu=null;}
 }
 return {observeFrame(dt,active){if(!gpu||!active)return;slow=dt>26?slow+1:Math.max(0,slow-1);if(slow>=15)gpu=null;},get mode(){return gpu?'mesh':'ray';},draw(ctx,w,h,bubbles,front){
   if(!bubbles.length)return; init();
   if(gpu){
     try{gpu.paint(w,h,bubbles,front);ctx.drawImage(gpu.out,0,0,w,h);return;}
     catch{gpu=null;}
   }
   sprite??=rayTexture();ctx.save();
   for(const p of bubbles.filter(p=>(p.z>=0)===front).sort((a,b)=>a.z-b.z)){
    if(p.alpha<.012)continue;
    ctx.globalAlpha=p.alpha;ctx.drawImage(sprite,p.x-p.radius,p.y-p.radius,p.radius*2,p.radius*2);
   }
   ctx.restore();
 }};
}
