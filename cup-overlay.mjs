import {makeCupSound} from './soy-cup-ar/sound.mjs?v=record7';
import {makeCupFrameSource} from './soy-cup-ar/frame-source.mjs?v=1.32';
import {placeCupLogo} from './soy-cup-ar/placement.mjs?v=1.31';
import {makeScene} from './soy-cup-ar/mascot.mjs?v=record7';
import {makeCupInteraction} from './soy-cup-ar/interaction.mjs?v=1.23';

export async function createCupOverlay(host){
 const template=await fetch(new URL('./soy-cup-ar/target.json?v=1.29',import.meta.url)).then(r=>{if(!r.ok)throw Error('Cup target unavailable');return r.json()});
 const canvas=document.createElement('canvas'),cameraCanvas=document.createElement('canvas');
 Object.assign(cameraCanvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'1'});cameraCanvas.hidden=true;host.append(cameraCanvas);
 const rig=makeScene(canvas),source=makeCupFrameSource(template,cameraCanvas);
 Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'2'});
 canvas.id='cup-ar-overlay';canvas.hidden=true;host.append(canvas);
 const hint=document.createElement('div');
 Object.assign(hint.style,{position:'absolute',top:'max(14px, env(safe-area-inset-top))',left:'50%',transform:'translateX(-50%)',padding:'7px 13px',borderRadius:'14px',background:'#151915b8',color:'#fff8e8',textAlign:'center',maxWidth:'90%',fontSize:'13px',zIndex:'3',pointerEvents:'none'});
 hint.textContent='หันโลโก้เข้ากล้องตรง ๆ';hint.hidden=true;hint.setAttribute('role','status');host.append(hint);
 const interaction=makeCupInteraction(),sound=makeCupSound(host,{fixed:true});
 window.fhyCupSound=sound;
 let active=false,lastDraw=0,tap=null,epoch=-1;
 function clear(){canvas.hidden=true;hint.hidden=true;active=false;sound.setActive(false);source.reset();interaction.reset();tap=null;}
 host.addEventListener('pointerdown',e=>{if(active&&e.isPrimary!==false)tap={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()};});
 host.addEventListener('pointercancel',()=>{tap=null;});
 host.addEventListener('pointerup',e=>{const start=tap;tap=null;if(!active||!start||start.id!==e.pointerId||performance.now()-start.at>650||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;const r=host.getBoundingClientRect();if(rig.hitLogo?.(e.clientX-r.left,e.clientY-r.top)){sound.unlock();sound.play(interaction.tap(performance.now()));}});
 function update(ar,now,otherLocked){
  if(!ar?.active||ar.mode!=='camera'||document.hidden||otherLocked){clear();return false;}
  if(epoch!==ar.epoch){epoch=ar.epoch;clear();}
  const w=host.clientWidth,h=host.clientHeight;
  const pose=source.read(ar.video,w,h,now),dt=lastDraw?Math.min(90,now-lastDraw):16.7;lastDraw=now;
  if(!pose||pose.opacity<=0){if(active)interaction.reset();active=false;sound.setActive(false);canvas.hidden=true;cameraCanvas.hidden=true;hint.hidden=true;return false;}
  const position=placeCupLogo(pose,w,h);active=true;sound.setActive(true);cameraCanvas.hidden=false;canvas.hidden=false;hint.hidden=!position.needsRoom;
  rig.draw({w,h,...position,ang:pose.ang,t:pose.t,visible:true,opacity:pose.opacity,dt,...interaction.sample(now),live:true,yaw:0,pitch:0});
  return true;
 }
 return {canvas,cameraCanvas,update,clear,get active(){return active}};
}
