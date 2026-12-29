import {makeCupSound} from './sound.mjs?v=1.0';
import {ARCapture} from './capture.mjs?v=1.0';
import {placeCupLogo} from './placement.mjs?v=1.31';
import {makeScene} from './mascot.mjs?v=1.0';
import {makeCupInteraction} from './interaction.mjs?v=1.23';
import {makeCupFrameSource} from './frame-source.mjs?v=1.2';
const stage=document.querySelector('#stage'),video=document.querySelector('#video'), art=document.querySelector('#art'), camera=document.querySelector('#camera'), replay=document.querySelector('#replay'), status=document.querySelector('#status'), hint=document.querySelector('#hint');
const template=await fetch('./target.json?v=1.29').then(r=>{if(!r.ok)throw Error('Target');return r.json()}).catch(()=>null);
let stream=null, mode='preview', busy=false, gen=0,last=0, start=performance.now(), cameraStart=0;
const pairedCamera=document.createElement('canvas');pairedCamera.id='paired-camera';Object.assign(pairedCamera.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});pairedCamera.hidden=true;stage.insertBefore(pairedCamera,art);const source=makeCupFrameSource(template,pairedCamera);
let rig;
try{rig=makeScene(art)}catch{
  art.style.display='none';
  const img=new Image();img.src='./mascot-art.webp?v=1.29';img.alt='';img.style.cssText='position:absolute;top:0;left:0;pointer-events:none;transform-origin:center;';img.dataset.cupFallback='';stage.append(img);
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
const capture=new ARCapture({stage,video,pairedCamera,art,sound});
let hadLock=false;
function smile(){sound.unlock();sound.play(interaction.tap(performance.now()));}
stage.addEventListener('pointerdown',e=>{
 if(e.target.closest('button,#capture-result,#capture-dock')||e.button!==0||busy)return;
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
function say(s,h){if(status.textContent!==s)status.textContent=s;if(hint.textContent!==h)hint.textContent=h;const note=document.querySelector('#camera-message');if(note)note.textContent=stage.hidden&&/unavailable|not ready|stopped/i.test(s)?s+' · '+h:'';}
function stop(){
 capture.disable();document.querySelector("#back-live").hidden=true;document.querySelector("#credit-live").hidden=true;stage.hidden=true;stage.classList.remove("preview-full");document.querySelector("#welcome").hidden=false;
 gen++;hadLock=false; if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.srcObject=null;video.removeAttribute('poster');
 camera.disabled=false;busy=false;mode='preview';angles(yaw,pitch);stage.tabIndex=0;stage.setAttribute('aria-label','Animation preview. Drag to rotate, tap to smile.');source.reset();interaction.reset();stage.classList.remove('live','lock');start=performance.now();camera.querySelector(".action-label").textContent='Scan Logo / Start AR';replay.querySelector(".action-label").textContent='Animation Preview';say('Animation preview','Drag to rotate · Tap to smile');
}
async function open(){
 if(mode!=='preview'){stop();return} if(busy)return;
 if(!template){say('Scanner unavailable','Refresh this page and try again.');return;}
 if(!navigator.mediaDevices?.getUserMedia){say('Camera unavailable','Open this page in Safari or Chrome.');return;}
 const req=++gen;busy=true;camera.querySelector(".action-label").textContent='Cancel';say('Starting camera','Allow camera access when prompted.');camera.querySelector(".action-label").textContent='Starting camera… (tap to cancel)';
 let timed=false;
 const timeout=setTimeout(()=>{if(req!==gen)return;timed=true;stop();say('Camera not ready','Open in Safari and check camera permissions.');},16000);
 try{
  const src=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720},frameRate:{ideal:60,max:60}}});
  if(req!==gen){src.getTracks().forEach(t=>t.stop());return;}
  stream=src;video.srcObject=src;await video.play();if(req!==gen)return;
  busy=false;mode='live';source.reset();interaction.reset();stage.tabIndex=-1;stage.setAttribute('aria-label','Camera and AR mascot');stage.hidden=false;document.querySelector('#welcome').hidden=true;stage.classList.remove('preview-full');stage.classList.add('live');capture.enable(true);document.querySelector('#back-live').hidden=false;document.querySelector('#credit-live').hidden=false;camera.querySelector(".action-label").textContent='Close camera';replay.querySelector(".action-label").textContent='Animation Preview';cameraStart=performance.now();
  say('Finding logo','Point your camera at the logo.');
  src.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(req===gen){stop();say('Camera stopped','Tap Start AR to try again.');}}));
 }catch(e){
  if(req===gen&&!timed){stop();say('Camera unavailable',e.name==='NotAllowedError'?'Allow camera access in Safari website settings.':'Close other apps using the camera and try again.');}
 }finally{clearTimeout(timeout);}
}
document.querySelector('#back-live').onclick=stop;
camera.onclick=()=>{sound.unlock();if(busy)stop();else open();};replay.onclick=()=>{sound.unlock();sound.play('pop');if(busy)return;start=performance.now();document.querySelector('#welcome').hidden=true;stage.hidden=false;stage.classList.add('preview-full');document.querySelector('#back-live').hidden=false;document.querySelector('#credit-live').hidden=false;};
window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||busy))stop();});
let lastDraw=0,pYaw=0,pPitch=0;
function loop(now){
 requestAnimationFrame(loop);
 if(stage.hidden||capture.finalizing||!capture.result.hidden)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 const dt=lastDraw?Math.min(90,now-lastDraw):16.7;lastDraw=now;
 const smoothing=1-Math.exp(-dt/55);pYaw+=(yaw-pYaw)*smoothing;pPitch+=(pitch-pPitch)*smoothing;
 let x=w/2,y=h*.49,scale=Math.min(w/2.55,h/2.98),ang=0,aspect=1,shear=0,projective=null,visible=true,opacity=1,t=Math.max(0,(now-start)/1000);
 if(mode==='live'){
  visible=false;
  const pose=source.read(video,w,h,now);
  let needsRoom=false;
  if(pose&&pose.opacity>0){visible=true;({x,y,scale,aspect,shear,projective,needsRoom}=placeCupLogo(pose,w,h));ang=pose.ang;opacity=pose.opacity;t=pose.t;}
  stage.classList.toggle('lock',!!pose?.locked);
  if(pose?.locked&&!hadLock)sound.play('pop');
  hadLock=!!pose?.locked;
  if(pose?.locked)say('Logo found','Tap OONOON to smile');
  else if(now-cameraStart>5400)say('Finding logo','Face the logo directly and avoid glare.');
 }
 rig.draw({w,h,x,y,scale,aspect,shear,projective,ang,t,visible,opacity,dt,...interaction.sample(now),live:mode==='live',yaw:mode==='preview'?pYaw:0,pitch:mode==='preview'?pPitch:0});
 capture.noteFrame(performance.now());
}
requestAnimationFrame(loop);

function sizeCamera(){document.documentElement.style.setProperty('--camera-h',Math.round(window.visualViewport?.height||innerHeight)+'px');}sizeCamera();window.addEventListener('resize',sizeCamera);window.visualViewport?.addEventListener('resize',sizeCamera);
