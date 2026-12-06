import init from './tracear_wasm.js';
import {SeriesTracker} from './series-tracker.js?v=2';
let tracker=null;
self.onmessage=async({data:r})=>{
 try{
  if(r.type==='compile-series'){
   await init();
   tracker=new SeriesTracker(r.markers);
   self.postMessage({type:'compiled',engine:'TraceAR Series'});
  }else if(r.type==='reset'){tracker?.reset();}
  else if(r.type==='frame'&&tracker){
   const start=performance.now(),match=tracker.process(new Uint8Array(r.buffer),r.width,r.height,r.time);
   self.postMessage({type:'result',id:r.id,time:r.time,mode:'SEARCH',corners:null,H:null,confidence:0,inliers:0,...match,ms:performance.now()-start});
  }
 }catch(e){self.postMessage({type:'error',message:e.message});}
};
