self.window=self;
importScripts('jsfeat.js','tracker-kernel.js','shape-templates.js?v=2.0','shape-tracker.js?v=2.0','pose-flow.js?v=1.4');
let targets=[],locked=null,lastConfirm=-Infinity,lastCheck=-Infinity,flow=new LocalPoseFlow(),misses=0;
function ink(data){
 const m=new Uint8Array(data.length);
 for(let j=0;j<m.length;j+=4){
  const r=data[j],g=data[j+1],b=data[j+2];
  const a=r>85&&g>70&&g/r>.81&&g-b>18?255:0;
  m[j]=m[j+1]=m[j+2]=a;m[j+3]=255;
 }return m;
}
function reset(){for(const t of targets){t.raw.reset();t.mask.reset()}locked=null;flow.reset();lastConfirm=lastCheck=-Infinity;}
function project(h,x,y){let z=h[6]*x+h[7]*y+h[8];return [(h[0]*x+h[1]*y+h[2])/z,(h[3]*x+h[4]*y+h[5])/z]}
function verify(t,p,m,w,h){
 let agree=0,tot=0,visible=0,expected=0;
 for(let y=2;y<t.h;y+=6)for(let x=2;x<t.w;x+=6){
  const a=t.bits[(y*t.w+x)*4]>127;if(a)expected++;
  const [px,py]=project(p.H,x,y);if(px<0||px>=w||py<0||py>=h)continue;
  if(a)visible++;
  const b=m[((Math.min(h-1,Math.round(py))*w+Math.min(w-1,Math.round(px)))*4)]>127;if(a&&b)agree+=2;tot+=Number(a)+Number(b);
 }
 return {dice:agree/Math.max(tot,1),coverage:visible/Math.max(expected,1)};
}
function valid(t,p,m,w,h){if(!p?.H||p.confidence<.46||p.inliers<10)return null;const v=verify(t,p,m,w,h);if(v.dice<.28||v.coverage<.6)return null;return {...p,...v,id:t.id}}
function detect(data,w,h,now){
 // Verified regional detections are ready immediately, rather than waiting
 // for the slower multi-mask, rotation and raw-keypoint passes.
 const quick=ButterShape.scan(data,w,h,true);
 if(quick&&(quick.id===0||quick.dice>=.72))return quick;
 const phase=misses++%3;
 if(phase===0){const line=ButterShape.scanMascot(data,w,h);if(line)return line;const p=ButterShape.scan(data,w,h);if(p)return p;}
 else if(phase===1){const p=ButterShape.scan(data,w,h,true,true)||ButterShape.scan(data,w,h,false,true);if(p)return p;}
 else{
  const m=ink(data),candidates=[];
  for(const t of targets){t.raw.reset();const p=valid(t,t.raw.process(data,w,h,now),m,w,h);if(p)candidates.push({...p,kind:'raw'});}
  if(!candidates.length){for(const t of targets){t.mask.reset();const p=valid(t,t.mask.process(m,w,h,now),m,w,h);if(p)candidates.push({...p,kind:'mask'});}}
  candidates.sort((a,b)=>(b.confidence+b.dice*.35)-(a.confidence+a.dice*.35));
  if(candidates.length)return candidates[0];
 }
 return quick&&quick.dice>=.72?quick:null;
}
function seed(data,w,h,p,now){
 flow.seed(data,w,h,p);misses=0;locked=p;lastConfirm=lastCheck=now;return p;
}
function confirm(data,w,h,p){
 if(p.seed){const q=ButterShape.confirm(data,w,h,p);if(q)return {...p,dice:q.dice,seed:q.seed};return null;}
 const q=verify(targets[p.id],p,ink(data),w,h);return q.dice>.28&&q.coverage>.53?{...p,...q}:null;
}
function samePlacement(a,b){
 if(!a||!b||a.id!==b.id)return false;
 const [tw,th]=a.id===0?[420,359]:[393,480];
 const ca=project(a.H,tw/2,th/2),cb=project(b.H,tw/2,th/2),la=project(a.H,0,th/2),ra=project(a.H,tw,th/2),lb=project(b.H,0,th/2),rb=project(b.H,tw,th/2);
 const wa=Math.hypot(ra[0]-la[0],ra[1]-la[1]),wb=Math.hypot(rb[0]-lb[0],rb[1]-lb[1]);
 return Math.hypot(ca[0]-cb[0],ca[1]-cb[1])<wa*.065&&Math.abs(wb/wa-1)<.10;
}
self.onmessage=e=>{
 const d=e.data;
 try{
 if(d.type==='init'){
  targets=d.targets.map((t,id)=>{let raw=new MushroomTracker.Tracker(),mask=new MushroomTracker.Tracker();raw.compile(t.raw,t.w,t.h);mask.compile(t.mask,t.w,t.h);return {id,w:t.w,h:t.h,bits:t.mask,raw,mask}});
  reset();postMessage({type:'ready'});return;
 }
 if(d.type==='reset'){reset();return;}
 if(d.type!=='frame'||!targets.length)return;
 const now=d.time??performance.now(),{w,h}=d,data=new Uint8Array(d.data);
 let best=null;
 if(locked){
  const tracked=flow.step(data,w,h);
  if(tracked){
   best=tracked;
   if(now-lastCheck>=260){
    lastCheck=now;const verified=confirm(data,w,h,tracked);
    if(verified){lastConfirm=now;best=verified;flow.pose=verified;}
   }
   if(now-lastConfirm<=(locked.id===0||locked.seed?.name?.startsWith('mascot-ridge-')||locked.seed?.name?.startsWith('mascot-line-')?900:680)){locked=best;postMessage({type:'result',pose:best,time:now});return;}
  }
  // When the ink pattern is obscured, try the local template around the
  // measured coordinates, then reacquire. Never follow a stale screen pose.
  let near=ButterShape.track(data,w,h,tracked||locked);
  if(near){
   if(tracked&&samePlacement(tracked,near)){
    const measured={...tracked,seed:near.seed,dice:near.dice,mode:'LOCAL_VERIFIED'};
    flow.pose=measured;locked=measured;lastConfirm=lastCheck=now;postMessage({type:'result',pose:measured,time:now});return;
   }
   best=seed(data,w,h,near,now);postMessage({type:'result',pose:best,time:now});return;
  }
  reset();
 }
 best=detect(data,w,h,now);
 if(best)best=seed(data,w,h,best,now);
 postMessage({type:'result',pose:best,time:now});
 }catch(err){reset();postMessage({type:'error',message:String(err)});}
};
