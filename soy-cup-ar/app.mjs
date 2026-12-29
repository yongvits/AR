import {makeCupSound} from './sound.mjs?v=record7';
import {detect} from './tracker.mjs?v=1.32';
import {placeCupLogo} from './placement.mjs?v=1.31';
import {makeScene} from './mascot.mjs?v=record7';
import {makeCupInteraction} from './interaction.mjs?v=1.23';
import {makeCupFrameSource} from './frame-source.mjs?v=1.32';
const stage=document.querySelector('#stage'),video=document.querySelector('#video'), art=document.querySelector('#art'), camera=document.querySelector('#camera'), replay=document.querySelector('#replay'), status=document.querySelector('#status'), hint=document.querySelector('#hint');
const template=await fetch('./target.json?v=1.29').then(r=>{if(!r.ok)throw Error('Target');return r.json()}).catch(()=>null);
const frame=document.createElement('canvas'),ctx=frame.getContext('2d',{willReadFrequently:true});
let stream=null, mode='preview', busy=false, gen=0,last=0, start=performance.now(), cameraStart=0;
const pairedCamera=document.createElement('canvas');Object.assign(pairedCamera.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});pairedCamera.hidden=true;stage.insertBefore(pairedCamera,art);const source=makeCupFrameSource(template,pairedCamera);
const guide=new Image();guide.src='./target.webp?v=1.29';
let rig;
try{rig=makeScene(art)}catch{
  art.style.display='none';
  const img=new Image();img.src='./mascot-art.webp?v=1.29';img.alt='';img.style.cssText='position:absolute;top:0;left:0;pointer-events:none;transform-origin:center;';stage.append(img);
  rig={draw({x,y,scale,ang,t,visible,opacity=1}){img.hidden=!visible;if(!visible)return;const f=Math.min(t/.75,1),s=1-Math.pow(1-f,3)*Math.cos(f*7);img.style.opacity=opacity;img.style.width=scale*2.05+'px';img.style.transform='translate('+x+'px,'+(y+(1-f)*scale*.65)+'px) translate(-50%,-50%) rotate('+(ang+Math.sin(t*8)*.035)+'rad) scale('+s+')';}};
}
const resetView=document.querySelector('#reset-view');
let yaw=0,pitch=0,drag=null;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
function angles(y,p){yaw=clamp(y,-1.40,1.40);pitch=clamp(p,-.52,.52);resetView.hidden=mode!=='preview'||(Math.abs(yaw)+Math.abs(pitch)<.012);}
function endDrag(e){if(!drag||drag.id!==e.pointerId)return;drag=null;stage.classList.remove('dragging');}
stage.addEventListener('pointerdown',e=>{if(mode!=='preview'||busy||drag||e.target.closest('button')||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');});
stage.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||mode!=='preview')return;angles(drag.yaw+(e.clientX-drag.x)*.010,drag.pitch+(e.clientY-drag.y)*.007);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,endDrag);
resetView.onclick=()=>{angles(0,0);stage.focus({preventScroll:true});};
stage.addEventListener('keydown',e=>{
 if(mode!=='preview'||e.target!==stage)return;
 if(e.key==='Enter'||e.key===' '){e.preventDefault();smile();return;}
 const moves={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
 if(moves[e.key]){e.preventDefault();angles(yaw+moves[e.key][0],pitch+moves[e.key][1]);}
 else if(e.key==='Home'){e.preventDefault();angles(0,0);}
});
let tap=null;const interaction=makeCupInteraction(),sound=makeCupSound(stage);
let hadLock=false;
function smile(){sound.unlock();sound.play(interaction.tap(performance.now()));}
stage.addEventListener('pointerdown',e=>{
 if(e.target.closest('button')||e.button!==0||busy)return;
 if(tap){tap=null;return;}
 tap={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),moved:false};
});
stage.addEventListener('pointermove',e=>{
 if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap.moved=true;
});
stage.addEventListener('pointercancel',e=>{if(tap?.id===e.pointerId)tap=null;});
stage.addEventListener('pointerup',e=>{
 if(tap?.id!==e.pointerId)return;
 const p=tap;tap=null;
 if(p.moved||Math.hypot(e.clientX-p.x,e.clientY-p.y)>8||performance.now()-p.at>650||e.target.closest('button'))return;
 const r=stage.getBoundingClientRect();
 if(rig.hitLogo?.(e.clientX-r.left-stage.clientLeft,e.clientY-r.top-stage.clientTop))smile();
});
function say(s,h){if(status.textContent!==s)status.textContent=s;if(hint.textContent!==h)hint.textContent=h}
function stop(){
 gen++;hadLock=false; if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.srcObject=null;video.removeAttribute('poster');
 camera.disabled=false;busy=false;mode='preview';angles(yaw,pitch);stage.tabIndex=0;stage.setAttribute('aria-label','พรีวิวโลโก้ ลากหรือใช้ปุ่มลูกศรเพื่อหมุน แตะโลโก้หรือกด Enter ให้ยิ้ม');source.reset();interaction.reset();stage.classList.remove('live','lock');start=performance.now();camera.textContent='เปิดกล้องสแกน';replay.textContent='เล่นแอนิเมชัน';say('พรีวิว · ไม่ใช้กล้อง','ลากเพื่อหมุน · แตะโลโก้ให้ยิ้ม');
}
async function open(){
 if(mode!=='preview'){stop();return} if(busy)return;
 if(!template){say('โหลดตัวสแกนไม่สำเร็จ','รีเฟรชหน้านี้แล้วลองใหม่');return;}
 if(!navigator.mediaDevices?.getUserMedia){say('เปิดกล้องไม่ได้','เปิดลิงก์นี้ใน Safari หรือ Chrome');return;}
 const req=++gen;busy=true;camera.textContent='ยกเลิก';say('กำลังเปิดกล้อง','อนุญาตให้เว็บใช้กล้องเมื่อระบบถาม');
 let timed=false;
 const timeout=setTimeout(()=>{if(req!==gen)return;timed=true;stop();say('กล้องยังไม่พร้อม','ลองเปิดใน Safari และตรวจสิทธิ์กล้อง');},16000);
 try{
  const src=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720},frameRate:{ideal:60,max:60}}});
  if(req!==gen){src.getTracks().forEach(t=>t.stop());return;}
  stream=src;video.srcObject=src;await video.play();if(req!==gen)return;
  busy=false;mode='live';source.reset();interaction.reset();stage.tabIndex=-1;stage.setAttribute('aria-label','ภาพกล้องและโลโก้ AR');stage.classList.add('live');camera.textContent='ปิดกล้อง';replay.textContent='กลับพรีวิว';cameraStart=performance.now();
  say('กำลังหาโลโก้','หันโลโก้เข้ากล้องตรง ๆ');
  src.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(req===gen){stop();say('กล้องหยุดทำงาน','กดเปิดกล้องเพื่อเริ่มอีกครั้ง');}}));
 }catch(e){
  if(req===gen&&!timed){stop();say('เปิดกล้องไม่ได้',e.name==='NotAllowedError'?'เปิดใน Safari แล้วอนุญาตกล้องใน Settings ของเว็บไซต์':'ลองปิดแอปที่ใช้กล้อง แล้วเปิดอีกครั้ง');}
 }finally{clearTimeout(timeout);}
}
camera.onclick=()=>{sound.unlock();if(busy)stop();else open();};replay.onclick=()=>{sound.unlock();sound.play('pop');if(mode!=='preview'||busy)stop();else start=performance.now();};
window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||busy))stop();});
let lastDraw=0,pYaw=0,pPitch=0;
function loop(now){
 requestAnimationFrame(loop);
 const w=stage.clientWidth,h=stage.clientHeight;
 const dt=lastDraw?Math.min(90,now-lastDraw):16.7;lastDraw=now;
 const smoothing=1-Math.exp(-dt/55);pYaw+=(yaw-pYaw)*smoothing;pPitch+=(pitch-pPitch)*smoothing;
 let x=w/2,y=h*.49,scale=Math.min(w/2.55,h/2.98),ang=0,aspect=1,shear=0,projective=null,visible=true,opacity=1,t=Math.max(0,(now-start)/1000);
 if(mode==='live'){
  visible=false;
  const pose=source.read(video,w,h,now);pairedCamera.hidden=!pose||pose.opacity<=0;
  let needsRoom=false;
  if(pose&&pose.opacity>0){visible=true;({x,y,scale,aspect,shear,projective,needsRoom}=placeCupLogo(pose,w,h));ang=pose.ang;opacity=pose.opacity;t=pose.t;}
  stage.classList.toggle('lock',!!pose?.locked);
  if(pose?.locked&&!hadLock)sound.play('pop');
  hadLock=!!pose?.locked;
  if(pose?.locked)say('จับโลโก้แล้ว','แตะโลโก้ให้ยิ้ม');
  else if(now-cameraStart>5400)say('กำลังหาโลโก้','หันโลโก้ตรง ๆ และหลบแสงสะท้อน');
 }
 rig.draw({w,h,x,y,scale,aspect,shear,projective,ang,t,visible,opacity,dt,...interaction.sample(now),live:mode==='live',yaw:mode==='preview'?pYaw:0,pitch:mode==='preview'?pPitch:0});
}
requestAnimationFrame(loop);
document.querySelector('#sample').onclick=async()=>{
 if(busy||mode!=='preview')stop();
 try{await guide.decode();const w=210,h=Math.round(w*guide.height/guide.width);frame.width=w;frame.height=h;ctx.drawImage(guide,0,0,w,h);const f=template&&detect(ctx.getImageData(0,0,w,h).data,w,h,template);
 if(f){start=performance.now();say('อ่านโลโก้จากภาพตัวอย่างได้','พรีวิวโลโก้ลอยขึ้น · ยังไม่ได้ใช้กล้อง');}else say('อ่านภาพตัวอย่างไม่ได้','ลองเปิดกล้องสแกนแก้วจริง');
 }catch{say('โหลดภาพไม่สำเร็จ','รีเฟรชหน้าแล้วลองอีกครั้ง');}
};
