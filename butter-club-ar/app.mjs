const $=id=>document.getElementById(id);
const stage=$('stage'),intro=$('welcome'),video=$('camera'),anchor=$('anchor'),mascot=$('mascot'),status=$('status'),scan=$('scan'),tap=$('tap');
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
let worker,ready=false,busy=false,stream=null,live=false,preview=false,session=0,lastSend=0,lastSeen=0,lastPose=null,shown=null,targetId=-1,raf=0,frameSize=null,previewId=0,clickCount=0,clickTime=0;
const poses=['assets/mascot-run.svg','assets/mascot-hug.svg'];
const dims=[[420,359],[393,480]];
async function pixels(src,w,h){
 const image=new Image();image.src=src;await image.decode();const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,w,h);return x.getImageData(0,0,w,h).data;
}
async function init(){
 if(worker&&ready)return;
 if(worker)worker.terminate();
 worker=new Worker('./tracker-worker.js?v=1.1');ready=false;
 worker.onmessage=e=>{
  const d=e.data;
  if(d.type==='ready'){ready=true;if(live)status.textContent='ส่องโลโก้ด้านใดด้านหนึ่งของแก้ว';}
  else if(d.type==='result'){busy=false;if(!live||preview)return;if(d.pose){lastPose=d.pose;lastSeen=performance.now();showTarget(d.pose.id);status.textContent=d.pose.id===0?'Have a Butter Day! ✦':'Butter Up! ✦';scan.hidden=true;tap.hidden=false;}}
  else if(d.type==='error'){busy=false;console.warn('tracker',d.message);}
 };
 worker.onerror=e=>{busy=false;ready=false;status.textContent='ระบบสแกนขัดข้อง ลองเปิดใหม่อีกครั้ง';console.error(e.message)};
 const targets=await Promise.all(dims.map(async([w,h],i)=>({w,h,raw:await pixels('assets/target-'+i+'.jpg',w,h),mask:await pixels('assets/mask-'+i+'.png',w,h)})));
 worker.postMessage({type:'init',targets});
}
function showTarget(id){
 if(targetId===id&&anchor.classList.contains('visible'))return;
 targetId=id;mascot.src=poses[id];anchor.classList.remove('pop','cheer');void anchor.offsetWidth;anchor.classList.add('visible','pop');
}
function hideTarget(){targetId=-1;anchor.classList.remove('visible','pop','cheer');tap.hidden=true;shown=null;}
function project(H,x,y){let z=H[6]*x+H[7]*y+H[8];return {x:(H[0]*x+H[1]*y+H[2])/z,y:(H[3]*x+H[4]*y+H[5])/z};}
function place(p){
 if(!p||!frameSize)return;
 const [tw,th]=dims[p.id],{w,h}=frameSize,rect=stage.getBoundingClientRect();
 const factor=Math.max(rect.width/w,rect.height/h),ox=(rect.width-w*factor)/2,oy=(rect.height-h*factor)/2;
 const map=y=>({x:y.x*factor+ox,y:y.y*factor+oy});
 let top=map(project(p.H,tw/2,-th*.38)),center=map(project(p.H,tw/2,th*.12));
 let l=map(project(p.H,0,0)),r=map(project(p.H,tw,0)),bottom=map(project(p.H,tw/2,th));
 let span=Math.hypot(r.x-l.x,r.y-l.y),bh=Math.hypot(bottom.x-center.x,bottom.y-center.y);
 let height=Math.max(105,Math.min(rect.height*.44,span*1.03,bh*1.18)),scale=height/320;
 // Prefer the rim, but keep the little character visible if the cup fills the camera.
 const baseY=Math.min(rect.height-105,Math.max(70+height,top.y,center.y-height*.14));
 const x=Math.max(height*.28,Math.min(rect.width-height*.28,center.x)),angle=Math.atan2(r.y-l.y,r.x-l.x)*180/Math.PI;
 const goal={x,y:baseY,scale,angle};
 if(!Object.values(goal).every(Number.isFinite))return;
 if(!shown)shown=goal;else{const a=.34;for(let k of Object.keys(goal))shown[k]+=(goal[k]-shown[k])*a}
 anchor.style.transform='translate3d('+shown.x+'px,'+shown.y+'px,0) rotate('+shown.angle+'deg) scale('+shown.scale+') translate(-130px,-320px)';
}
function tick(t){
 if(!live)return;
 if(preview){raf=requestAnimationFrame(tick);return;}
 if(video.readyState>=2&&ready&&!busy&&t-lastSend>=75){
  let vw=video.videoWidth,vh=video.videoHeight;
  let f=540/Math.max(1,Math.min(vw,vh)),w=Math.min(720,Math.round(vw*f)),h=Math.min(960,Math.round(vh*f));
  // Preserve aspect ratio for any orientation, capped at 960px.
  const s=Math.min(540/Math.min(vw,vh),960/Math.max(vw,vh));w=Math.max(1,Math.round(vw*s));h=Math.max(1,Math.round(vh*s));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;worker.postMessage({type:'reset'});lastPose=null;hideTarget();}
  frameSize={w,h};ctx.drawImage(video,0,0,w,h);
  const frame=ctx.getImageData(0,0,w,h);busy=true;lastSend=t;
  worker.postMessage({type:'frame',data:frame.data.buffer,w,h,time:t},[frame.data.buffer]);
 }
 if(lastPose&&t-lastSeen<1100)place(lastPose);
 else if(lastPose){lastPose=null;hideTarget();scan.hidden=false;status.textContent='ส่องโลโก้บนแก้วอีกครั้ง';}
 raf=requestAnimationFrame(tick);
}
function enter(isPreview){session++;intro.hidden=true;stage.hidden=false;live=true;preview=isPreview;stage.classList.toggle('preview-bg',preview);video.hidden=preview;scan.hidden=preview;$('flip').hidden=!preview;status.textContent=preview?'Preview animation · แตะเพื่อกระโดด':'กำลังเปิดกล้อง...';}
function displayPreview(){
 enter(true);previewId=1;showTarget(previewId);tap.hidden=false;
 function update(){if(!preview||!live)return;const w=stage.clientWidth,h=stage.clientHeight,s=Math.min(w*.72/260,h*.53/320);anchor.style.transform='translate3d('+w*.5+'px,'+h*.69+'px,0) scale('+s+') translate(-130px,-320px)';}
 update();window.addEventListener('resize',update,{once:true}); 
}
async function start(){
 enter(false);const token=session;
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera unavailable: HTTPS required');
  const result=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
  if(token!==session||!live||preview){result.getTracks().forEach(t=>t.stop());return;}
  stream=result;video.srcObject=stream;await video.play();status.textContent='กำลังเตรียม Image Target...';await init();
  if(token===session&&live)raf=requestAnimationFrame(tick);
 }catch(e){status.textContent='เปิดกล้องไม่ได้ ลองอนุญาตกล้องแล้วเริ่มใหม่';console.warn(e);}
}
function stop(){session++;live=false;preview=false;ready=false;busy=false;cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;if(worker)worker.terminate();worker=null;lastPose=null;hideTarget();intro.hidden=false;stage.hidden=true;}
function cheer(){if(targetId<0)return;anchor.classList.remove('pop','cheer');void anchor.offsetWidth;anchor.classList.add('cheer');}
$('start').onclick=start;$('preview').onclick=displayPreview;$('back').onclick=stop;$('flip').onclick=()=>{previewId=1-previewId;showTarget(previewId)};tap.onclick=cheer;stage.addEventListener('pointerup',e=>{if(!e.target.closest('button')&&targetId>=0)cheer()});
window.addEventListener('pagehide',stop);
