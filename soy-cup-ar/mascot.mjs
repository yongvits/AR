import {makeBeanField,projectBeans} from './soy-beans.mjs?v=1.11';
import {smooth} from './motion.mjs?v=1.6';
export const smileEnvelope=age=>smooth(0,.24,age)*(1-smooth(1.65,2.48,age));
export function faceHit(p,x,y){
 if(!p||!p.fw||!p.fh)return false;
 const dx=x-p.x,dy=y-p.y,cr=Math.cos(p.roll),sr=Math.sin(p.roll),cy=Math.cos(p.yaw);
 const xx=(cr*dx+sr*dy)/cy;
 const yy=(-sr*dx+cr*dy-Math.sin(p.pitch)*Math.sin(p.yaw)*xx)/Math.cos(p.pitch);
 const u=126+xx*252/p.fw,v=178+yy*356/p.fh;
 return ((u-143)/40)**2+((v-218)/36)**2<=1;
}

// Art is partitioned from the original isolated print, not redrawn.
export function makeScene(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('Canvas unavailable');
 const dpr=Math.min(devicePixelRatio||1,1.8), reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const img=new Image(), names=['head','hat','eyeL','eyeR','typeA','typeB','typeC'];
 let strips={},ready=false,viewW=0,viewH=0,hit=null;
 function interpolation(x,p){
  if(x<p[0][0])return p[0][1];
  for(let j=1;j<p.length;j++){const [u,v]=p[j];if(x<=u){const [a,b]=p[j-1];return b+(v-b)*(x-a)/(u-a);}}
  return p.at(-1)[1];
 }
 const hatLine=[[0,153],[45,152],[63,157],[92,158],[126,154],[150,147],[172,136],[189,125],[252,122]];
 const wordLine=[[0,248],[52,249],[58,263],[85,270],[108,278],[128,274],[158,267],[177,259],[195,251],[207,249],[217,234],[252,231]];
 function kind(x,y){
  if(y<interpolation(x,hatLine))return 'hat';
  if(x>=114&&x<=139&&y>=205&&y<=233)return 'eyeL';
  if(x>=158&&x<=181&&y>=200&&y<=226)return 'eyeR';
  if(y>=interpolation(x,wordLine))return x<53?'typeA':x<174?'typeB':'typeC';
  return 'head';
 }
 function fullCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 img.onload=()=>{
  const w=img.naturalWidth,h=img.naturalHeight,src=fullCanvas(w,h),s=src.getContext('2d',{willReadFrequently:true});
  s.drawImage(img,0,0);
  const rgba=s.getImageData(0,0,w,h).data,alpha=new Float32Array(w*h);
  for(let i=0;i<alpha.length;i++)alpha[i]=Math.min(1,Math.max(0,(225-rgba[i*4+2])/220));
  const paths=Object.fromEntries(names.map(name=>[name,{face:s.createImageData(w,h),rim:s.createImageData(w,h)}]));
  const fill=(layer,i,a,brightness)=>{
   if(a===0)return;
   const f=layer.face.data,r=layer.rim.data;
   f[i]=211+brightness;f[i+1]=132+brightness*.74;f[i+2]=5+brightness*.18;f[i+3]=a;
   r[i]=154;r[i+1]=90;r[i+2]=22;r[i+3]=a;
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,px=x*252/w,py=y*356/h;
   function sample(dx,dy){return alpha[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))];}
   const soft=(sample(-1,-1)+sample(1,-1)+sample(-1,1)+sample(1,1)+2*(sample(-1,0)+sample(1,0)+sample(0,1)+sample(0,-1))+4*alpha[i])/16;
   const a=Math.round(255*Math.max(0,Math.min(1,(soft-.12)/.76)));
   const shine=Math.max(0,Math.min(21,(soft-(sample(0,-1)+sample(-1,0))*.5)*66));
   const name=kind(px,py);fill(paths[name],i*4,a,shine);
   // Overlap the original gold just beneath the cap seam so small motion never exposes a cut line.
   const seam=interpolation(px,hatLine);
   // Close the internal cut between cap and head with continuous gold underpaint.
   // Taper the overlap to zero at both ends so the outer silhouette remains the print.
   if(name==='hat'&&px>=42&&px<=193){
    const taper=smooth(42,68,px)*(1-smooth(175,193,px));
    const span=3+10*taper, inward=smooth(seam-span-.9,seam-span+.9,py);
    if(py>=seam-span-.9&&py<seam){
     const bridge=(py>=seam-7?inward*taper:0);
     fill(paths.head,i*4,Math.round(Math.max(a*inward,255*bridge)),0);
    }
   }
  }
  for(const name of names){
   const f=fullCanvas(w,h),r=fullCanvas(w,h);
   f.getContext('2d').putImageData(paths[name].face,0,0);r.getContext('2d').putImageData(paths[name].rim,0,0);
   strips[name]={face:f,rim:r};
  }
  ready=true;
 };
 img.src='./target.webp';
 const beanField=makeBeanField();
 function draw({w,h,x,y,scale,ang,t,visible,live,yaw=0,pitch=0,opacity=1,dt=16.7,smileAge=Infinity}){
  if(w!==viewW||h!==viewH){viewW=w;viewH=h;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(!ready||!visible){hit=null;if(canvas.dataset.smile!=='off')canvas.dataset.smile='off';return;}
  const still=reduce.matches,p=still?1:smooth(0,.92,t),sway=still?0:Math.sin(t*1.60)*.019*p;
  const over=still?0:smooth(.24,.56,t)*(1-smooth(.56,1.18,t));
  const grow=.76+.24*p+.048*over;
  const fw=scale*1.65*grow,fh=fw*356/252,lift=still?0:(1-p)*scale*.35+Math.sin(t*1.84)*scale*.030*p;
  const atY=Math.max(y,fh*.5+10)+lift;
  hit=opacity>.4?{x,y:atY,roll:ang+sway,yaw,pitch,fw,fh}:null;
  const grin=smileEnvelope(smileAge);
  const smileState=grin>.015?'on':'off';if(canvas.dataset.smile!==smileState)canvas.dataset.smile=smileState;
  const particles=projectBeans(still?1.85:t,fw,fh,x,atY,ang+sway,yaw,pitch,live).map(p=>({...p,alpha:p.alpha*opacity}));
  beanField.draw(ctx,w,h,particles,false);
  ctx.save();ctx.globalAlpha=opacity;ctx.translate(x,atY);ctx.rotate(ang+sway);
  const turn=Math.abs(yaw)+Math.abs(pitch)>.012;
  const cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  ctx.transform(cy,sp*Math.sin(yaw),0,cp,0,0);
  ctx.scale(fw/252,fh/356);ctx.translate(-126,-178);
  const settle=(start,len)=>1-smooth(start,start+len,t);
  function layer(name,{x=126,y=178,dy=0,rot=0,sy=1,shadow=true,depth=0}={}){
   const v=strips[name];ctx.save();const localAlpha=ctx.globalAlpha;
   const dx0=Math.tan(yaw)*depth,dy0=-Math.tan(pitch)*depth/cy;
   const keepAttached=name==='hat';
   const dxz=keepAttached?Math.max(-7,Math.min(7,dx0)):dx0,dyz=keepAttached?Math.max(-4,Math.min(4,dy0)):dy0;
   ctx.translate(x+dxz,y+dy+dyz);ctx.rotate(rot);const relief=1+depth*.0016;ctx.scale(relief,sy*relief);ctx.translate(-x,-y);
   if(turn&&shadow){
    const dx=-Math.tan(yaw)*sy,dy=Math.tan(pitch)/cy;
    const thickness=name.startsWith('eye')?3:9;
    for(let z=thickness;z>0;z--)ctx.drawImage(v.rim,dx*z,dy*z,252,356);
   } else if(shadow){
    ctx.shadowColor='rgba(93,52,21,.25)';ctx.shadowBlur=6;ctx.shadowOffsetY=2.6;
    ctx.drawImage(v.rim,1.7,2.8,252,356);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.globalAlpha=.76*localAlpha;ctx.drawImage(v.rim,.85,1.25,252,356);ctx.globalAlpha=localAlpha;
   }
   ctx.drawImage(v.face,0,0,252,356);ctx.restore();
  }
  layer('head');
  const cap=still?0:Math.sin(t*2.15)*.68*p-2.5*over;
  layer('hat',{x:112,y:145,dy:cap,rot:still?0:-Math.sin(t*2.15)*.011*p,depth:4+1.4*over});
  const blink=still?0:Math.pow(Math.max(0,Math.cos((t-1.12)*1.41)),52)*smooth(.6,.96,t), eye=1-.88*blink;
  ctx.save();
  ctx.globalAlpha=opacity*(1-grin);
  if(grin<.995){
   layer('eyeL',{x:126,y:218,sy:eye*(1-.8*grin),shadow:blink<.34,depth:8});
   layer('eyeR',{x:169,y:212,sy:eye*(1-.8*grin),shadow:blink<.34,depth:8});
  }
  ctx.restore();
  if(grin>.002){
   ctx.save();ctx.globalAlpha=opacity*grin;
   ctx.strokeStyle='#a45b08';ctx.fillStyle='#9b5008';ctx.lineWidth=3.3;ctx.lineCap='round';
   for(const [ex,ey] of [[126,218],[169,212]]){
    ctx.beginPath();ctx.moveTo(ex-7,ey+2);ctx.quadraticCurveTo(ex,ey-7,ex+7,ey+2);ctx.stroke();
   }
   ctx.translate(146,236);const pop=still?1:.72+.28*grin;ctx.scale(pop,pop);
   ctx.beginPath();ctx.moveTo(-12,-2);ctx.quadraticCurveTo(0,2,12,-3);
   ctx.bezierCurveTo(10,11,-7,13,-12,-2);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(-8,1);ctx.quadraticCurveTo(0,5,8,0);ctx.strokeStyle='#f7d381';ctx.lineWidth=1.25;ctx.stroke();
   ctx.restore();
  }
  ['typeA','typeB','typeC'].forEach((part,i)=>{
   const lag=.16+i*.105;
   const pulse=still?0:Math.pow(Math.max(0,Math.sin(t*1.99-i*.71)),4)*smooth(.72,1.45,t)*.94;
   layer(part,{x:[31,119,200][i],y:299,dy:still?0:6*settle(lag,.68)-pulse,depth:8+i+2*over});
  });
  ctx.restore();
  beanField.draw(ctx,w,h,particles,true);
  if(particles.length&&canvas.dataset.beanRenderer!==beanField.mode)canvas.dataset.beanRenderer=beanField.mode;
 }
 return {draw,hitFace:(x,y)=>faceHit(hit,x,y)};
}
