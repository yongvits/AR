import init,{Engine,compile_marker_rgba} from './tracear_wasm.js';
import {projectPoint} from './tracker-math.js?v=0.19';

let engine,tw,th;
self.onmessage=async({data:r})=>{
 try{
  if(r.type==='compile'){
   await init();engine?.free();engine=new Engine();engine.set_max_tracked(1);
   const marker=compile_marker_rgba(new Uint8Array(r.buffer),r.width,r.height);
   const id=engine.add_marker(marker,.3);
   [tw,th]=engine.marker_size(id);
   if(tw!==r.width||th!==r.height)throw Error('TraceAR target dimensions do not match FHY');
   self.postMessage({type:'compiled',engine:'TraceAR'});
  }else if(r.type==='reset'){
   engine?.reset();
  }else if(r.type==='frame'&&engine){
   const start=performance.now();
   const d=engine.process_rgba(new Uint8Array(r.buffer),r.width,r.height,r.time);
   let H=null,corners=null;
   if(d[0]>0){
    H=Array.from(d.subarray(1,10));
    corners=[[0,0],[tw,0],[tw,th],[0,th]].map(([x,y])=>projectPoint(H,x,y));
    if(!corners.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))){H=null;corners=null}
   }
   self.postMessage({type:'result',id:r.id,time:r.time,H,corners,mode:corners?(d[0]===2?'TRACE':'DETECT'):'SEARCH',inliers:corners?d[10]:0,confidence:corners?Math.max(0,Math.min(1,d[12])):0,ms:performance.now()-start});
  }
 }catch(e){self.postMessage({type:'error',message:e.message})}
};
