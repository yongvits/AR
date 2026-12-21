import {smooth} from './motion.mjs?v=1.6';
import * as T from './three/three.module.min.js';

// Bubble centers and radii live in 3D. The logo is at z=0; passes occlude
// near/far bubbles correctly without applying a different tracker to the logo.
const seeds=Array.from({length:12},(_,i)=>({
 side:i%2?1:-1,phase:((i*59)%127)/127,period:3.55+((i*7)%10)*.24,
 lane:((i*11)%19)/19,size:((i*13)%17)/17,depth:((i*23+6)%29)/28-.5
}));
const clamp=(x)=>Math.max(0,Math.min(1,x));
export function projectBeans(t,width,height,x,y,roll,yaw,pitch,live){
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
    radius:Math.max(1.3,width*(.022+seed.size*.031)*(1+.11*p)*scale),
    spin:t*(.68+i%4*.19)+i*1.37+yaw, pitch:.23*Math.sin(t*.81+i)+pitch*.65,roll:roll+Math.sin(t*.96+i*1.78)*.58,
    alpha:(smooth(0,.18,p)*(1-smooth(.78,1,p))*smooth(0,.56,t))*(live?.93:.84)};
 });
}
const vShader=`
varying vec3 surfaceNormal;varying vec3 local;
void main(){local=position;surfaceNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fShader=`
varying vec3 surfaceNormal;varying vec3 local;uniform float fade;
void main(){
 vec3 n=normalize(surfaceNormal),lamp=normalize(vec3(-.49,.64,.62));
 float diffuse=max(dot(n,lamp),0.), light=.23+.77*diffuse;
 float glow=pow(max(dot(n,normalize(vec3(-.28,.34,.89))),13.);
 float edge=pow(1.-max(n.z,0.),2.2);
 vec3 color=mix(vec3(.42,.22,.055),vec3(.98,.78,.37),light);
 color+=vec3(.19,.16,.11)*glow+vec3(.16,.10,.025)*edge;
 vec2 h=vec2((local.x-.18)/.25,(local.y+.15+.12*(local.x-.18))/.057);
 float scar=(1.-smoothstep(.52,1.02,length(h)))*smoothstep(.37,.68,local.z);
 color=mix(color,vec3(.48,.275,.105),scar*.84);
 gl_FragColor=vec4(color,fade);
}
`;
function meshRenderer(){
 const out=document.createElement('canvas');
 const r=new T.WebGLRenderer({canvas:out,alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setClearColor(0x000000,0);r.setPixelRatio(Math.min(devicePixelRatio||1,1.25));
 const g=new T.SphereGeometry(1,28,18),positions=g.attributes.position;
 for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   const bend=.15*Math.exp(-((x-.22)**2)/.18)*Math.max(y,0)**3;
   positions.setXYZ(i,x*1.30,y*.84-bend+.043*x,z*.78);
 }
 g.computeVertexNormals();
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,4096);camera.position.z=1800;
 const meshes=seeds.map(()=>{
  const m=new T.ShaderMaterial({uniforms:{fade:{value:1}},vertexShader:vShader,fragmentShader:fShader,transparent:true,depthWrite:false});
  const mesh=new T.Mesh(g,m);scene.add(mesh);return mesh;
 });
 let ww=0,hh=0;
 return {out,paint(w,h,list,front){
  if(w!==ww||h!==hh){ww=w;hh=h;r.setSize(w,h,false);camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();}
  for(let i=0;i<list.length;i++){const b=list[i],m=meshes[i];m.visible=(b.z>=0)===front&&b.alpha>.012;
   if(!m.visible)continue;m.position.set(b.x-w/2,h/2-b.y,b.z);m.scale.setScalar(b.radius);m.rotation.set(b.pitch,b.spin,b.roll);m.material.uniforms.fade.value=b.alpha;}
  r.render(scene,camera);
 }};
}
const frames=14,cache=[];
function bake(k){
 const dim=72,out=document.createElement('canvas');out.width=out.height=dim;
 const ctx=out.getContext('2d'), im=ctx.createImageData(dim,dim);
 const ang=k/frames*Math.PI*2,c=Math.cos(ang),s=Math.sin(ang);
 const A=1/(1.3*1.3), B=1/(.84*.84), C=1/(.78*.78);
 const rayA=A*s*s+C*c*c, half=1.44;
 for(let j=0;j<dim;j++)for(let i=0;i<dim;i++){
  const X=(2*(i+.5)/dim-1)*half,Y=(1-2*(j+.5)/dim)*half;
  const rayB=2*c*s*X*(C-A),rayC=X*X*(A*c*c+C*s*s)+Y*Y*B-1;
  const disc=rayB*rayB-4*rayA*rayC;if(disc<=0)continue;
  const q=(-rayB+Math.sqrt(disc))/(2*rayA), x=c*X-s*q,z=s*X+c*q;
  const bend=.12*Math.exp(-((x/1.30-.22)**2)/.18)*Math.max(Y/.84,0)**3;
  const notch=Y+.65*bend>.84+.045*x&&Math.abs(x-.26)<.46;if(notch)continue;
  const norm=Math.hypot(A*x,B*Y,C*z),nx=(c*A*x+s*C*z)/norm,ny=B*Y/norm,nz=(-s*A*x+c*C*z)/norm;
  const dif=clamp(-.49*nx+.64*ny+.62*nz),lit=.23+.77*dif;
  const glow=Math.pow(clamp(-.28*nx+.34*ny+.89*nz),13),edge=Math.pow(1-Math.max(0,nz),2.2);
  const scar=(1-smooth(.52,1.02,Math.hypot((x-.18)/.25,(Y+.15+.12*(x-.18))/.057)))*smooth(.37,.68,z)*.84;
  const n=(j*dim+i)*4;
  im.data[n]=255*((.42+.56*lit+.19*glow+.16*edge)*(1-scar)+.48*scar);
  im.data[n+1]=255*((.22+.56*lit+.16*glow+.10*edge)*(1-scar)+.275*scar);
  im.data[n+2]=255*((.055+.315*lit+.11*glow+.025*edge)*(1-scar)+.105*scar);
  im.data[n+3]=255*Math.min(1,Math.sqrt(disc)*5);
 }
 ctx.putImageData(im,0,0);return out;
}
export function makeBeanField(){
 let gpu=null,attempt=false,slow=0;
 function init(){
   if(attempt)return;attempt=true;
   try{gpu=meshRenderer();gpu.out.addEventListener('webglcontextlost',()=>{gpu=null;});}
   catch {gpu=null;}
 }
 return {observeFrame(dt,active){if(!gpu||!active)return;slow=dt>26?slow+1:Math.max(0,slow-1);if(slow>=15)gpu=null;},get mode(){return gpu?'mesh':'ray';},draw(ctx,w,h,beans,front){
   if(!beans.length)return; init();
   if(gpu){
     try{gpu.paint(w,h,beans,front);ctx.drawImage(gpu.out,0,0,w,h);return;}
     catch{gpu=null;}
   }
   ctx.save();
   for(const b of beans.filter(b=>(b.z>=0)===front).sort((a,b)=>a.z-b.z)){
    if(b.alpha<.012)continue;
    const raw=b.spin/(2*Math.PI)*frames, j=((Math.floor(raw)%frames)+frames)%frames, k=(j+1)%frames, mix=raw-Math.floor(raw);
    const radius=b.radius*1.44;
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(-b.roll);ctx.scale(1,Math.cos(b.pitch));
    ctx.globalAlpha=b.alpha*(1-mix);ctx.drawImage(cache[j]??(cache[j]=bake(j)),-radius,-radius,radius*2,radius*2);
    if(mix>.015){ctx.globalAlpha=b.alpha*mix;ctx.drawImage(cache[k]??(cache[k]=bake(k)),-radius,-radius,radius*2,radius*2);}
    ctx.restore();
   }
   ctx.restore();
 }};
}
