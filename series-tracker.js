import {Engine,compile_marker_rgba} from './tracear_wasm.js';
import {projectPoint} from './tracker-math.js';

// Each result record belongs to the marker's registration index. Recover
// the full image coordinates after matching a distinctive sub-region.
function recover(d,m){
 if(!(d[0]>0)||d[10]<8)return null;
 const [a,b,c,e,f,g,u,v,w]=d.subarray(1,10);
 const z=w-u*m.ox-v*m.oy;
 if(!Number.isFinite(z)||Math.abs(z)<1e-8)return null;
 const H=[a,b,c-a*m.ox-b*m.oy,e,f,g-e*m.ox-f*m.oy,u,v,z].map(x=>x/z);
 const corners=[[0,0],[m.fullWidth,0],[m.fullWidth,m.fullHeight],[0,m.fullHeight]].map(([x,y])=>projectPoint(H,x,y));
 if(!corners.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
 const area=Math.abs(corners.reduce((s,p,i)=>{const n=corners[(i+1)%4];return s+p.x*n.y-p.y*n.x},0))*.5;
 const confidence=Math.max(0,Math.min(1,d[12]||0));
 if(area<180||confidence<.12)return null;
 return {targetId:m.id,width:m.physicalWidth,tw:m.fullWidth,th:m.fullHeight,H,corners,inliers:d[10],confidence,mode:d[0]===2?'TRACE':'DETECT',area};
}

export class SeriesTracker{
 constructor(markers){
  this.engine=new Engine();this.engine.set_max_tracked(markers.length);
  this.markers=markers.map(m=>{
   const width=m.physicalWidth*m.width/m.fullWidth;
   const index=this.engine.add_marker(compile_marker_rgba(new Uint8Array(m.buffer),m.width,m.height),width);
   const [w,h]=this.engine.marker_size(index);
   if(w!==m.width||h!==m.height)throw Error('Could not compile '+m.id);
   return {...m,index};
  });this.reset();
 }
 reset(){
  this.engine.reset();this.selected=null;this.candidate=null;this.streak=0;this.lastSeen=-Infinity;
 }
 process(buffer,width,height,time){
  const raw=this.engine.process_rgba(buffer,width,height,time);
  const stride=raw.length/this.markers.length;
  if(!Number.isInteger(stride)||stride<13)return null;
  const options=this.markers.flatMap(m=>{
   const v=recover(raw.subarray(m.index*stride,(m.index+1)*stride),m);
   return v?[v]:[];
  });
  const current=options.find(v=>v.targetId===this.selected);
  if(current){this.lastSeen=time;this.streak=0;return current;}
  if(this.selected&&time-this.lastSeen<180)return null; // Honor an existing lock on brief losses.
  if(this.selected){
   // Preserve the short hold, but clear stale optical-flow state once the
   // held card is truly gone so the next card starts with fresh detection.
   this.engine.reset();this.selected=null;this.candidate=null;this.streak=0;
  }
  const best=options.sort((a,b)=>(b.area*Math.sqrt(b.inliers)*b.confidence)-(a.area*Math.sqrt(a.inliers)*a.confidence))[0];
  if(!best){this.candidate=null;this.streak=0;return null;}
  this.streak=best.targetId===this.candidate?this.streak+1:1;
  this.candidate=best.targetId;
  if(this.streak<2)return null;
  this.selected=best.targetId;this.lastSeen=time;this.streak=0;return best;
 }
}
