// Art is partitioned from the original isolated print, not redrawn.
export function makeScene(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('Canvas unavailable');
 const dpr=Math.min(devicePixelRatio||1,1.8), reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const img=new Image(), names=['head','hat','eyeL','eyeR','typeA','typeB','typeC'];
 let strips={},ready=false,viewW=0,viewH=0;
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
   if(name==='hat'&&px>=48&&px<=188&&py>=seam-9)fill(paths.head,i*4,a,0);
  }
  for(const name of names){
   const f=fullCanvas(w,h),r=fullCanvas(w,h);
   f.getContext('2d').putImageData(paths[name].face,0,0);r.getContext('2d').putImageData(paths[name].rim,0,0);
   strips[name]={face:f,rim:r};
  }
  ready=true;
 };
 img.src='./target.webp';
 const seeds=Array.from({length:14},(_,i)=>({side:i%2?1:-1, phase:((i*59)%127)/127, speed:2.8+((i*7)%10)*.19, offset:((i*11)%19)/19,size:((i*13)%17)/17}));
 function bubbles(t,w,h,live){
  const first=Math.min(t*2.4,1);
  ctx.save();
  for(const b of seeds){
   const p=(t/b.speed+b.phase)%1, x=b.side*w*(.34+b.offset*.35)+Math.sin(p*8+b.phase*6)*w*.045;
   const y=(.50-p*1.15)*h, r=w*(.012+b.size*.026)*(1+.20*p);
   const opacity=Math.max(0,Math.min(p*7,(1-p)*7,1))*first;
   const g=ctx.createRadialGradient(x-r*.30,y-r*.28,r*.05,x,y,r);
   g.addColorStop(0,'rgba(255,252,230,.52)');g.addColorStop(.36,'rgba(255,234,177,.09)');g.addColorStop(.74,'rgba(255,245,219,.04)');g.addColorStop(1,'rgba(228,156,40,.30)');
   ctx.globalAlpha=opacity*(live?.90:.76);ctx.fillStyle=g;ctx.strokeStyle='rgba(255,250,227,.83)';ctx.lineWidth=Math.max(.65,r*.12);
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.fillStyle='#fff9e7';ctx.beginPath();ctx.ellipse(x-r*.31,y-r*.36,r*.22,r*.12,-.59,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
 function draw({w,h,x,y,scale,ang,t,visible,live,yaw=0,pitch=0}){
  if(w!==viewW||h!==viewH){viewW=w;viewH=h;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(!ready||!visible)return;
  const still=reduce.matches,p=still?1:Math.min(t/.78,1),sway=still?0:Math.sin(t*2.1)*.026*p;
  const grow=.70+.30*(1-Math.pow(1-p,3))+.095*Math.sin(p*Math.PI);
  const fw=scale*1.65*grow,fh=fw*356/252,lift=still?0:(1-p)*scale*.52+Math.sin(t*2.25)*scale*.045*p;
  ctx.save();ctx.translate(x,Math.max(y,fh*.5+10)+lift);ctx.rotate(ang+sway);
  if(!still)bubbles(t,fw,fh,live);
  const turn=Math.abs(yaw)+Math.abs(pitch)>.012;
  const cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  ctx.transform(cy,sp*Math.sin(yaw),0,cp,0,0);
  ctx.scale(fw/252,fh/356);ctx.translate(-126,-178);
  const settle=(start,len)=>{const k=Math.max(0,Math.min(1,(t-start)/len));return (1-k)*(1-k);};
  function layer(name,{x=126,y=178,dy=0,rot=0,sy=1,shadow=true}={}){
   const v=strips[name];ctx.save();ctx.translate(x,y+dy);ctx.rotate(rot);ctx.scale(1,sy);ctx.translate(-x,-y);
   if(turn&&shadow){
    const dx=-Math.tan(yaw)*sy,dy=Math.tan(pitch)/cy;
    const thickness=name.startsWith('eye')?3:9;
    for(let z=thickness;z>0;z--)ctx.drawImage(v.rim,dx*z,dy*z,252,356);
   } else if(shadow){
    ctx.shadowColor='rgba(93,52,21,.25)';ctx.shadowBlur=6;ctx.shadowOffsetY=2.6;
    ctx.drawImage(v.rim,1.7,2.8,252,356);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.globalAlpha=.76;ctx.drawImage(v.rim,.85,1.25,252,356);ctx.globalAlpha=1;
   }
   ctx.drawImage(v.face,0,0,252,356);ctx.restore();
  }
  ['typeA','typeB','typeC'].forEach((part,i)=>{
   const pulse=still?0:Math.pow(Math.max(0,Math.sin(t*2.55-i*.82)),4)*(t>1.1?1.35:.4);
   layer(part,{x:[31,119,200][i],y:299,dy:still?0:6.5*settle(.13+i*.09,.61)-pulse});
  });
  layer('head');
  const cap=still?0:Math.sin(t*2.44)*.83-Math.sin(p*Math.PI)*3.5;
  layer('hat',{x:112,y:145,dy:cap,rot:still?0:-Math.sin(t*2.44)*.012});
  const blink=still?0:Math.pow(Math.max(0,Math.cos((t-1.12)*1.80)),82), eye=1-.92*blink;
  layer('eyeL',{x:126,y:218,sy:eye,shadow:blink<.25});
  layer('eyeR',{x:169,y:212,sy:eye,shadow:blink<.25});
  ctx.restore();
 }
 return {draw};
}
