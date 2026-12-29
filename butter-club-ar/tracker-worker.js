self.window=self;
importScripts('jsfeat.js','tracker-kernel.js','shape-templates.js?v=1.1','shape-tracker.js?v=1.1');
let targets=[],locked=null,missed=0,lastTime=0;
function ink(data){
 const m=new Uint8Array(data.length);
 for(let j=0;j<m.length;j+=4){
  const r=data[j],g=data[j+1],b=data[j+2];
  const a=r>85&&g>70&&g/r>.81&&g-b>18?255:0;
  m[j]=m[j+1]=m[j+2]=a;m[j+3]=255;
 }return m;
}
function reset(){for(const t of targets){t.raw.reset();t.mask.reset()}locked=null;missed=0;}
function project(h,x,y){let z=h[6]*x+h[7]*y+h[8];return [(h[0]*x+h[1]*y+h[2])/z,(h[3]*x+h[4]*y+h[5])/z]}
function verify(t,p,m,w,h){
 let agree=0,tot=0,visible=0,expected=0;
 for(let y=2;y<t.h;y+=6)for(let x=2;x<t.w;x+=6){
  const a=t.bits[(y*t.w+x)*4]>127;
  if(a)expected++;
  const [px,py]=project(p.H,x,y);if(px<0||px>=w||py<0||py>=h)continue;
  if(a)visible++;
  const b=m[((Math.min(h-1,Math.round(py))*w+Math.min(w-1,Math.round(px)))*4)]>127; if(a&&b)agree+=2;tot+=Number(a)+Number(b);
 }
 return {dice:agree/Math.max(tot,1),coverage:visible/Math.max(expected,1)};
}
function valid(t,p,m,w,h){if(!p.H||p.confidence<.46||p.inliers<10)return null;const v=verify(t,p,m,w,h);if(v.dice<.28||v.coverage<.6)return null;return {...p,...v,id:t.id}}
self.onmessage=e=>{
 const d=e.data;
 try{
 if(d.type==='init'){
  targets=d.targets.map((t,id)=>{let raw=new MushroomTracker.Tracker(),mask=new MushroomTracker.Tracker();raw.compile(t.raw,t.w,t.h);mask.compile(t.mask,t.w,t.h);return {id,w:t.w,h:t.h,bits:t.mask,raw,mask}});
  reset();postMessage({type:'ready'});return;
 }
 if(d.type==='reset'){reset();return;}
 if(d.type!=='frame'||!targets.length)return;
 const now=d.time||performance.now(),{w,h}=d,data=new Uint8Array(d.data),m=ink(data);let best=null;
 if(locked?.kind==='shape'){
   let best=ButterShape.track(data,w,h,locked.pose);
   if(best){locked.pose=best;missed=0;postMessage({type:'result',pose:best,time:now});return;}
   // If motion is faster than the local window, reacquire either side globally.
   best=ButterShape.scan(data,w,h);
   if(best){locked={id:best.id,kind:'shape',pose:best};missed=0;postMessage({type:'result',pose:best,time:now});return;}
   if(++missed<2){postMessage({type:'result',pose:null,time:now});return;}
   reset();
 }
 if(locked){
  const t=targets[locked.id],which=locked.kind;
  best=valid(t,t[which].process(which==='mask'?m:data,w,h,now),m,w,h);
  if(best){missed=0;locked.pose=best;postMessage({type:'result',pose:best,time:now});return;}
  // A stationary or slightly moving cup can have too few LK features. Confirm
  // the previous projection against the current printed ink while reacquiring.
  const prev=locked.pose,check=prev&&verify(t,prev,m,w,h);
  const still=check&&check.dice>.63&&check.coverage>.70;
  if(still){
    const fallback={...prev,...check,mode:'VERIFIED_HOLD'};
    if(++missed<5){postMessage({type:'result',pose:fallback,time:now});return;}
    const alternate=which==='raw'?'mask':'raw';
    const next=valid(t,t[alternate].process(alternate==='mask'?m:data,w,h,now),m,w,h);
    if(next){locked={id:t.id,kind:alternate,pose:next};missed=0;postMessage({type:'result',pose:next,time:now});return;}
    // Previous pose has been independently checked on this very frame.
    missed=0;postMessage({type:'result',pose:fallback,time:now});return;
  }
  if(++missed<2){postMessage({type:'result',pose:null,time:now});return;}
  reset();
 }
 let candidates=[];
 for(const t of targets){let p=valid(t,t.raw.process(data,w,h,now),m,w,h);if(p)candidates.push({...p,kind:'raw'});}
 if(!candidates.length){for(const t of targets){let p=valid(t,t.mask.process(m,w,h,now),m,w,h);if(p)candidates.push({...p,kind:'mask'});}}
 candidates.sort((a,b)=>(b.confidence+b.dice*.35)-(a.confidence+a.dice*.35));
 best=candidates[0]||null;
 if(!best){best=ButterShape.scan(data,w,h);if(best)best.kind="shape";}
 if(best){locked={id:best.id,kind:best.kind,pose:best};missed=0;}
 postMessage({type:'result',pose:best,time:now});
 }catch(err){reset();postMessage({type:'error',message:String(err)});}
};
