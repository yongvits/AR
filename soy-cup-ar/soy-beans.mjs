import {smooth} from './motion.mjs?v=1.6';

// Staggered particles share one rise period so neighbors don't overtake.
const seeds=Array.from({length:8},(_,i)=>({
 side:i%2?1:-1,phase:i/8,period:7.5,
 lane:((i*11)%19)/19,size:((i*13)%17)/17,depth:((i*23+6)%29)/28-.5
}));
const clamp=(x)=>Math.max(0,Math.min(1,x));
// Fade in just above the emitter, stay fully opaque through the middle,
 // and fade out before respawning. Identical both in preview and in AR.
export const beanOpacity=(phase,time)=>smooth(0,.23,phase)*(1-smooth(.74,1,phase))*smooth(0,.56,time);

export function projectBeans(t,width,height,x,y,roll,yaw,pitch,live){
 const c=Math.cos(yaw*.61),s=Math.sin(yaw*.61),cp=Math.cos(pitch*.55),sp=Math.sin(pitch*.55),cr=Math.cos(roll),sr=Math.sin(roll);
 return seeds.map((seed,i)=>{
   const p=(t/seed.period+seed.phase)%1;
   const xx=(seed.side*(.44+seed.lane*.13)+Math.sin(p*6.2+seed.phase*6)*.035)*width;
   const yy=(.48-p*1.76)*height;
   const zz=(seed.depth*.52+Math.sin(p*6.5+i)*.055)*width;
   const px=c*xx+s*zz, z1=-s*xx+c*zz;
   const py=cp*yy-sp*z1,z=sp*yy+cp*z1;
   const scale=1+Math.max(-.25,Math.min(.25,z/Math.max(1,width)*.25));
   return {x:x+cr*px-sr*py,y:y+sr*px+cr*py,z,
    radius:Math.max(1.3,width*(.031+seed.size*.026)*(1+.11*p)*scale),
    spin:t*(.68+i%4*.19)+i*1.37+yaw, pitch:.23*Math.sin(t*.81+i)+pitch*.65,roll:roll+Math.sin(t*.96+i*1.78)*.58,
    alpha:beanOpacity(p,t)};
 });
}
const frames=32,cache=[];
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
  const dif=clamp(-.49*nx+.64*ny+.62*nz),lit=.16+.84*dif;
  const glow=Math.pow(clamp(-.28*nx+.34*ny+.89*nz),13),edge=Math.pow(1-Math.max(0,nz),2.2);
  const scar=(1-smooth(.52,1.02,Math.hypot((x-.18)/.25,(Y+.15+.12*(x-.18))/.057)))*smooth(.37,.68,z)*.93;
  const n=(j*dim+i)*4;
  im.data[n]=255*((.37+.59*lit+.20*glow+.13*edge)*(1-scar)+.48*scar);
  im.data[n+1]=255*((.175+.55*lit+.17*glow+.085*edge)*(1-scar)+.275*scar);
  im.data[n+2]=255*((.045+.30*lit+.10*glow+.025*edge)*(1-scar)+.105*scar);
  im.data[n+3]=255*Math.min(1,Math.sqrt(disc)*5);
 }
 ctx.putImageData(im,0,0);return out;
}
export function makeBeanField(){
 // Portable 3D lighting and projection; no dependency on GPU shader compilation.
 return {get mode(){return 'ray';},draw(ctx,w,h,beans,front){
   if(!beans.length)return;
   ctx.save();
   for(const b of beans.filter(b=>(b.z>=0)===front).sort((a,b)=>a.z-b.z)){
    if(b.alpha<.012)continue;
    // Draw one silhouette per bean. Blending two angle sprites could look like two joined beans.
    const rounded=Math.round(b.spin/(2*Math.PI)*frames);
    const slot=((rounded%frames)+frames)%frames;
    const span=a=>Math.hypot(1.3*Math.cos(a),.78*Math.sin(a));
    const width=b.radius*1.44*span(b.spin)/span(slot/frames*Math.PI*2),height=b.radius*1.44;
    const sprite=cache[slot]??(cache[slot]=bake(slot));
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(-b.roll);ctx.scale(1,Math.cos(b.pitch));
    ctx.globalAlpha=b.alpha;
    ctx.drawImage(sprite,-width,-height,width*2,height*2);
    ctx.restore();
   }
   ctx.restore();
 }};
}
