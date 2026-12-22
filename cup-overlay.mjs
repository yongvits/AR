import {detect} from './soy-cup-ar/tracker.mjs';
import {makePoseMotion} from './soy-cup-ar/motion.mjs?v=1.21';
import {placeCupLogo} from './soy-cup-ar/placement.mjs?v=1.21';
import {makeScene} from './soy-cup-ar/mascot.mjs?v=1.24';
import {makeCupInteraction} from './soy-cup-ar/interaction.mjs?v=1.23';

export async function createCupOverlay(host){
 const template=await fetch(new URL('./soy-cup-ar/target.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Cup target unavailable');return r.json()});
 const canvas=document.createElement('canvas'),sample=document.createElement('canvas');
 const ctx=sample.getContext('2d',{willReadFrequently:true});
 const rig=makeScene(canvas),motion=makePoseMotion();
 Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'2'});
 canvas.id='cup-ar-overlay';canvas.hidden=true;host.append(canvas);
 const hint=document.createElement('div');
 Object.assign(hint.style,{position:'absolute',top:'max(14px, env(safe-area-inset-top))',left:'50%',transform:'translateX(-50%)',padding:'7px 13px',borderRadius:'14px',background:'#151915b8',color:'#fff8e8',textAlign:'center',maxWidth:'90%',fontSize:'13px',zIndex:'3',pointerEvents:'none'});
 hint.textContent='หันโลโก้เข้ากล้องตรง ๆ';hint.hidden=true;hint.setAttribute('role','status');host.append(hint);
 const interaction=makeCupInteraction();
 let active=false,lastScan=-Infinity,lastSerial=-1,lastDraw=0,tap=null,epoch=-1;
 function clear(){canvas.hidden=true;hint.hidden=true;active=false;motion.reset();lastScan=-Infinity;lastSerial=-1;interaction.reset();tap=null;}
 host.addEventListener('pointerdown',e=>{if(active&&e.isPrimary!==false)tap={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()};});
 host.addEventListener('pointercancel',()=>{tap=null;});
 host.addEventListener('pointerup',e=>{const start=tap;tap=null;if(!active||!start||start.id!==e.pointerId||performance.now()-start.at>650||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;const r=host.getBoundingClientRect();if(rig.hitLogo?.(e.clientX-r.left,e.clientY-r.top))interaction.tap(performance.now());});
 function update(ar,now,otherLocked){
  if(!ar?.active||ar.mode!=='camera'||!ar.fhyHasCameraFrame||document.hidden||otherLocked){clear();return false;}
  if(epoch!==ar.epoch){epoch=ar.epoch;clear();}
  const bg=ar.background,w=host.clientWidth,h=host.clientHeight;
  if(!bg?.width||!bg.height||!w||!h){clear();return false;}
  if(now-lastScan>=40&&ar.presentedFrame!==lastSerial){
   lastScan=now;lastSerial=ar.presentedFrame;
   // Use the exact presented camera image, including the same cover crop.
   const br=bg.getBoundingClientRect(),hr=host.getBoundingClientRect();
   if(br.width&&br.height){
    const sx=(hr.left-br.left)*bg.width/br.width,sy=(hr.top-br.top)*bg.height/br.height,sw=w*bg.width/br.width,sh=h*bg.height/br.height;
    const factor=360/Math.max(w,h),ww=Math.max(1,Math.round(w*factor)),hh=Math.max(1,Math.round(h*factor));
    if(sample.width!==ww||sample.height!==hh){sample.width=ww;sample.height=hh;}
    ctx.clearRect(0,0,ww,hh);ctx.drawImage(bg,sx,sy,sw,sh,0,0,ww,hh);
    const hit=detect(ctx.getImageData(0,0,ww,hh).data,ww,hh,template);
    if(hit)motion.observe({x:hit.x*w/ww,y:hit.y*h/hh,w:hit.w*w/ww,h:hit.h*h/hh,ang:hit.ang},now);
   }
  }
  const pose=motion.sample(now),dt=lastDraw?Math.min(90,now-lastDraw):16.7;lastDraw=now;
  if(!pose||pose.opacity<=0){if(active)interaction.reset();active=false;canvas.hidden=true;hint.hidden=true;return false;}
  const position=placeCupLogo(pose,w,h);active=true;canvas.hidden=false;hint.hidden=!position.needsRoom;
  rig.draw({w,h,...position,ang:pose.ang,t:pose.t,visible:true,opacity:pose.opacity,dt,...interaction.sample(now),live:true,yaw:0,pitch:0});
  return true;
 }
 return {canvas,update,clear,get active(){return active}};
}
