async function marker({id,url,physicalWidth,roi=[0,0,1,1]}){
 const target=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Could not load '+id+' card'));i.src=url;});
 const k=Math.min(1,640/target.width,640/target.height),fullWidth=Math.round(target.width*k),fullHeight=Math.round(target.height*k);
 const c=document.createElement('canvas');c.width=fullWidth;c.height=fullHeight;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(target,0,0,fullWidth,fullHeight);
 const [x,y,w,h]=roi,ox=Math.round(x*fullWidth),oy=Math.round(y*fullHeight),width=Math.round(w*fullWidth),height=Math.round(h*fullHeight);
 const {data}=ctx.getImageData(ox,oy,width,height);
 return {id,physicalWidth,fullWidth,fullHeight,ox,oy,width,height,buffer:data.buffer,target};
}
export async function compileSeries(session,list){
 const nodes=await Promise.all(list.map(marker));
 // The simulation, initial dimensions and single-marker fallback remain FHY-compatible.
 const first=nodes[0];session.target=first.target;session.tw=first.fullWidth;session.th=first.fullHeight;
 const worker=new Worker('./series-worker.js?v=2',{type:'module'});
 session.worker=worker;
 return new Promise((resolve,reject)=>{
  let ready=false;
  function fail(error){
   clearTimeout(timeout);
   if(!ready){worker.terminate();reject(error);}
   else{session.stop();session.onState('Tracker error: '+error.message);}
  }
  const timeout=setTimeout(()=>fail(Error('Tracker initialization timed out')),14000);
  worker.onerror=e=>fail(Error(e.message||'Worker failed'));
  worker.onmessage=({data:r})=>{
   if(r.type==='compiled'){clearTimeout(timeout);ready=true;session.engineName=r.engine;session.onState('Target ready · BU');resolve(r);}
   else if(r.type==='result')session.result(r);
   else if(r.type==='error')fail(Error(r.message));
  };
  const markers=nodes.map(({target,...rest})=>rest);
  worker.postMessage({type:'compile-series',markers},markers.map(m=>m.buffer));
 });
}
