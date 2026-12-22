import {gray,pickPoints,matchPoint,fit,map} from './soy-cup-ar/flow-tracker.mjs?v=1.26';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const copy=c=>c.map(p=>({...p}));
function area(c){return Math.abs(c.reduce((s,p,i)=>{const q=c[(i+1)%4];return s+p.x*q.y-q.x*p.y},0))/2;}
function inside(c,x,y){
 let sign=0;
 for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%4],dx=b.x-a.x,dy=b.y-a.y,d=dx*(y-a.y)-dy*(x-a.x);
  if(Math.abs(d)<3.5*Math.hypot(dx,dy))return false;const s=Math.sign(d);if(sign&&sign!==s)return false;sign=s;}
 return true;
}
function seeds(g,w,h,c){
 const x0=Math.min(...c.map(p=>p.x)),x1=Math.max(...c.map(p=>p.x)),y0=Math.min(...c.map(p=>p.y)),y1=Math.max(...c.map(p=>p.y));
 return pickPoints(g,w,h,{x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,h:y1-y0},(x,y)=>inside(c,x,y));
}
export function makePlaneFlow(g,w,h,corners){
 let quad=copy(corners),prev=g,points=seeds(g,w,h,quad),vx=0,vy=0,steps=0;
 function step(next,radius=5){
  if(points.length<5)return null;
  const matches=points.map(p=>matchPoint(prev,next,w,h,p,clamp(vx,-8,8),clamp(vy,-8,8),radius)).filter(Boolean);
  const f=matches.length>=5?fit(matches):null;
  if(!f||f.inliers<5)return null;
  const nextQuad=quad.map(p=>map(f,p.x,p.y)),ar=area(nextQuad)/area(quad);
  if(!Number.isFinite(ar)||ar<.7||ar>1.4)return null;
  const cx=quad.reduce((s,p)=>s+p.x,0)/4,cy=quad.reduce((s,p)=>s+p.y,0)/4,center=map(f,cx,cy);
  vx=center.x-cx;vy=center.y-cy;quad=nextQuad;prev=next;points=f.points;steps++;
  if(points.length<12||steps%7===0)points=seeds(next,w,h,quad);
  return {corners:copy(quad),features:f.inliers};
 }
 return {step,get count(){return points.length}};
}
// Keep the latest camera snapshot paired with its flowed four corners.
// The worker's true planar pose remains the authoritative 3D anchor.
export class NativePlaneAssist{
 constructor(){
  this.snapshot=document.createElement('canvas');this.sc=this.snapshot.getContext('2d',{alpha:false});
  this.sample=document.createElement('canvas');this.cc=this.sample.getContext('2d',{willReadFrequently:true});this.reset();
 }
 reset(){this.flow=null;this.matrix=null;this.lastVideo=-1;this.lastGood=this.lastRebase=-Infinity;this.fw=this.fh=this.sw=this.sh=0;}
 read(source,fw,fh){
  const k=Math.min(1,420/Math.max(fw,fh));const sw=Math.max(1,Math.round(fw*k)),sh=Math.max(1,Math.round(fh*k));
  if(this.sample.width!==sw||this.sample.height!==sh){this.sample.width=sw;this.sample.height=sh;}
  this.cc.drawImage(source,0,0,sw,sh);
  return {g:gray(this.cc.getImageData(0,0,sw,sh).data,sw,sh),sw,sh};
 }
 capture(video){
  const k=Math.min(1,1080/Math.max(video.videoWidth,video.videoHeight));
  const w=Math.max(1,Math.round(video.videoWidth*k)),h=Math.max(1,Math.round(video.videoHeight*k));
  if(this.snapshot.width!==w||this.snapshot.height!==h){this.snapshot.width=w;this.snapshot.height=h;}
  this.sc.drawImage(video,0,0,w,h);return this.snapshot;
 }
 scaleQuad(c,fw,fh,sw,sh){return c.map(p=>({x:p.x*sw/fw,y:p.y*sh/fh}));}
 unscale(c){return this.scaleQuad(c,this.sw,this.sh,this.fw,this.fh);}
 rebase(source,frame,fw,fh,workerVideo,video,now){
  const old={flow:this.flow,matrix:this.matrix,lastVideo:this.lastVideo,lastGood:this.lastGood,lastRebase:this.lastRebase,fw:this.fw,fh:this.fh,sw:this.sw,sh:this.sh};
  const {g,sw,sh}=this.read(source,fw,fh);
  this.fw=fw;this.fh=fh;this.sw=sw;this.sh=sh;
  this.flow=makePlaneFlow(g,sw,sh,this.scaleQuad(frame.corners,fw,fh,sw,sh));this.matrix=frame.matrix;
  this.lastVideo=workerVideo;this.lastGood=now;this.lastRebase=now;
  if(video.readyState>=2&&video.currentTime!==workerVideo){
   const newer=this.advance(video,now,10);
   if(newer)return newer;
   if(old.flow&&now-old.lastGood<100&&now-old.lastRebase<340){Object.assign(this,old);return null;}
  }
  return {corners:frame.corners,matrix:frame.matrix,image:source,features:this.flow.count,base:true};
 }
 advance(video,now,radius=5){
  if(!this.flow||!this.matrix||video.readyState<2||!video.videoWidth||video.currentTime===this.lastVideo||now-this.lastGood>180)return null;
  const shot=this.capture(video),{g}=this.read(shot,this.fw,this.fh);
  this.lastVideo=video.currentTime;
  const fit=this.flow.step(g,radius);
  if(!fit)return null;
  this.lastGood=now;
  return {corners:this.unscale(fit.corners),matrix:this.matrix,image:shot,features:fit.features,base:false};
 }
}
