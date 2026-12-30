import {ButterSounds} from './sound-effects.mjs?v=2.1';
import {MascotAnimator} from './mascot-animation.mjs?v=2.2';
import {ARCapture} from './capture.mjs?v=2.2';
import {artPose,cssPlane,smoothPose,predictPose} from './pose-geometry.mjs?v=2.3.7';
const $=id=>document.getElementById(id);
const stage=$('stage'),intro=$('welcome'),video=$('camera'),anchor=$('anchor'),mascot=$('mascot'),status=$('status'),scan=$('scan'),tap=$('tap');
const animator=new MascotAnimator(mascot,$('greeting'));animator.load.catch(e=>console.warn('mascot layers',e));
const sound=new ButterSounds();
const capture=new ARCapture({stage,video,anchor,mascot,figure:$('figure'),greeting:$('greeting'),sound});
animator.paused=()=>capture.finalizing;
animator.renderRate=()=>capture.rec?.recorder?.fps||(preview?30:capture.desiredFps());
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
let lastPlaceTime=0,lastVideoTime=-1,poseSample=null,previousSample=null;
let worker,ready=false,busy=false,stream=null,live=false,preview=false,session=0,lastSend=0,lastSeen=0,lastPose=null,shown=null,targetId=-1,raf=0,frameSize=null,previewId=0,clickCount=0,clickTime=0;
function fitViewport(){if(live){stage.style.height=(window.visualViewport?.height||window.innerHeight)+'px';}}
window.visualViewport?.addEventListener('resize',fitViewport);window.addEventListener('resize',fitViewport);
const poses=['assets/mascot-run.svg','assets/mascot-hug.svg'];
const dims=[[420,359],[393,480]];
async function pixels(src,w,h){
 const image=new Image();image.src=src;await image.decode();const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,w,h);return x.getImageData(0,0,w,h).data;
}
async function init(){
 if(worker&&ready)return;
 if(worker)worker.terminate();
 worker=new Worker('./tracker-worker.js?v=2.3.7');ready=false;
 worker.onmessage=e=>{
  const d=e.data;
  if(d.type==='ready'){ready=true;if(live)status.textContent='Scan either side of the cup';}
  else if(d.type==='result'){busy=false;if(!live||preview)return;if(d.pose){lastPose=d.pose;lastSeen=performance.now();showTarget(d.pose.id);const q=artPose(d.pose,frameSize,stage.getBoundingClientRect());if(q){previousSample=poseSample;poseSample={pose:q,time:d.time,received:lastSeen};}status.textContent=d.pose.id===0?'Have a Butter Day! ✦':'Butter Up! ✦';scan.hidden=true;tap.hidden=false;}}
  else if(d.type==='error'){busy=false;console.warn('tracker',d.message);}
 };
 worker.onerror=e=>{busy=false;ready=false;status.textContent='Tracking unavailable. Please try again.';console.error(e.message)};
 const targets=await Promise.all(dims.map(async([w,h],i)=>({w,h,raw:await pixels('assets/target-'+i+'.jpg',w,h),mask:await pixels('assets/mask-'+i+'.png',w,h)})));
 worker.postMessage({type:'init',targets});
}
function showTarget(id){
 if(targetId===id&&anchor.classList.contains('visible'))return;
 targetId=id;shown=null;lastPlaceTime=0;poseSample=previousSample=null;mascot.dataset.pose=poses[id];animator.setTarget(id);anchor.classList.remove('pop','cheer');void anchor.offsetWidth;anchor.classList.add('visible','pop');
}
function hideTarget(){targetId=-1;anchor.classList.remove('visible','pop','cheer');tap.hidden=true;animator.stop();shown=null;poseSample=previousSample=null;}
function place(p,t){
 const raw=artPose(p,frameSize,stage.getBoundingClientRect());
 const goal=raw&&poseSample?predictPose(raw,previousSample,t,poseSample.received,poseSample.time):raw;
 if(!goal)return;
 const dt=lastPlaceTime?Math.min(.1,(t-lastPlaceTime)/1000):1/30;lastPlaceTime=t;
 shown=smoothPose(shown,goal,dt);
 const transform=cssPlane(shown);if(transform){anchor.style.transform=transform;anchor.dataset.planeScale=String(shown.scale);anchor.dataset.planeNormal=shown.n.join(",");}
}
function tick(t){
 if(!live)return;
 if(preview){raf=requestAnimationFrame(tick);return;}
 if(capture.finalizing){raf=requestAnimationFrame(tick);return;}
 capture.observeRender(t);
 if(video.readyState>=2&&ready&&!busy&&video.currentTime!==lastVideoTime&&t-lastSend>=(lastPose?19:55)){
  let vw=video.videoWidth,vh=video.videoHeight;
  let f=540/Math.max(1,Math.min(vw,vh)),w=Math.min(720,Math.round(vw*f)),h=Math.min(960,Math.round(vh*f));
  // Preserve aspect ratio for any orientation, capped at 960px.
  const s=Math.min(540/Math.min(vw,vh),960/Math.max(vw,vh));w=Math.max(1,Math.round(vw*s));h=Math.max(1,Math.round(vh*s));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;worker.postMessage({type:'reset'});lastPose=null;hideTarget();}
  frameSize={w,h};lastVideoTime=video.currentTime;ctx.drawImage(video,0,0,w,h);
  const frame=ctx.getImageData(0,0,w,h);busy=true;lastSend=t;
  worker.postMessage({type:'frame',data:frame.data.buffer,w,h,time:t},[frame.data.buffer]);
 }
 if(lastPose&&t-lastSeen<(lastPose.id===0||lastPose.seed?.name?.startsWith("mascot-ridge-")||lastPose.seed?.name?.startsWith("mascot-only-")?820:540))place(lastPose,t);
 else if(lastPose){lastPose=null;hideTarget();scan.hidden=true;status.textContent='Find the logo again';}
 raf=requestAnimationFrame(tick);
}
function enter(isPreview){session++;intro.hidden=true;stage.hidden=false;live=true;preview=isPreview;stage.classList.toggle('preview-bg',preview);video.hidden=preview;scan.hidden=true;fitViewport();capture.enable(!preview);$('flip').hidden=!preview;status.textContent=preview?'Animation preview · tap to play':'Opening camera…';}
function displayPreview(){
 sound.unlock();enter(true);previewId=1;showTarget(previewId);tap.hidden=false;
 function update(){if(!preview||!live)return;const w=stage.clientWidth,h=stage.clientHeight,top=Math.min(98,h*.17),bottom=h-Math.min(150,h*.23),available=Math.max(180,bottom-top),s=Math.min(w*.72/260,available/462),foot=top+(available+462*s)/2;anchor.style.transform='translate3d('+w*.5+'px,'+foot+'px,0) scale('+s+') translate(-130px,-320px)';}
 update();window.addEventListener('resize',update,{once:true}); 
}
async function start(){
 sound.unlock();enter(false);const token=session;
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera unavailable: HTTPS required');
  const result=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960},frameRate:{ideal:new URLSearchParams(location.search).get('fps')==='30'?30:60,max:60}}});
  if(token!==session||!live||preview){result.getTracks().forEach(t=>t.stop());return;}
  stream=result;lastVideoTime=-1;video.srcObject=stream;await video.play();status.textContent='Preparing image targets…';await init();
  if(token===session&&live)raf=requestAnimationFrame(tick);
 }catch(e){status.textContent='Camera unavailable. Allow camera access and try again.';console.warn(e);}
}
function stop(){capture.disable();animator.stop();session++;live=false;preview=false;ready=false;busy=false;cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;if(worker)worker.terminate();worker=null;lastPose=null;hideTarget();intro.hidden=false;stage.hidden=true;}
function cheer(){if(targetId<0)return;const kind=animator.action();if(!kind)return;sound.play(kind);anchor.classList.remove('pop','cheer');void anchor.offsetWidth;anchor.classList.add('cheer');}
$('start').onclick=start;$('preview').onclick=displayPreview;$('back').onclick=stop;$('flip').onclick=()=>{previewId=1-previewId;showTarget(previewId)};tap.onclick=cheer;stage.addEventListener('pointerup',e=>{if(!e.target.closest('button')&&targetId>=0)cheer()});
window.addEventListener('pagehide',stop);

