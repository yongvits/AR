import {compileSeries} from './series-controller.js?v=3';
import {NativePlaneAssist} from './native-plane-flow.mjs?v=1.26';
import {planeLockProjection} from './plane-lock.js?v=0.19';
import {PoseFilter} from './pose-filter.js?v=0.19';
import {Matrix4,Color} from './three.js';
import {Stabilizer,homography,poseFromH} from './tracker-math.js?v=0.19';
const HOLD_MS=220, AR_DEPTH=.45;
export class WebARSession{
 constructor({host,renderer,camera,controls,root,world,target,width=.3,series,onSeriesTarget,onState,onExit}){Object.assign(this,{host,renderer,camera,controls,root,world,width,series,onSeriesTarget,onState,onExit});this.frameLock=true;this.assist=new NativePlaneAssist();this.lastFastShown=-Infinity;this.baseProjection=new Matrix4();this.smooth=new Stabilizer();this.poseFilter=new PoseFilter();this.lastUpdate=performance.now();this.active=false;this.tracked=false;this.epoch=0;this.sequence=0;this.capture=document.createElement('canvas');this.cc=this.capture.getContext('2d',{willReadFrequently:true});this.snapshot=document.createElement('canvas');this.sc=this.snapshot.getContext('2d');this.background=document.createElement('canvas');this.bc=this.background.getContext('2d');host.prepend(this.background);this.background.style.display='none';this.video=document.createElement('video');this.video.muted=true;this.video.playsInline=true;this.video.setAttribute('playsinline','');this.video.autoplay=true;Object.assign(this.video.style,{position:'fixed',left:'-10000px',width:'1px',height:'1px'});host.prepend(this.video);this.ready=this.compile(target);this.resizeObserver=new ResizeObserver(()=>{if(this.active)this.layout()});this.resizeObserver.observe(host);window.addEventListener('pagehide',()=>this.dispose());document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.active){this.stop();this.onState('AR paused. Press Start AR to resume.')}})}
 async compile(url){
  if(this.series){
   this.firstMarkerId=this.series[0].id;
   try{return await compileSeries(this,this.series);}
   catch(error){this.series=null;this.targetId=this.firstMarkerId;this.onSeriesTarget?.(this.firstMarkerId);this.onState('โหมดสแกนสำรอง: ภาพแรก');}
  }
  this.target=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Target image could not load'));im.src=url});
  const k=Math.min(1,640/this.target.width,640/this.target.height);
  this.tw=Math.round(this.target.width*k);this.th=Math.round(this.target.height*k);
  const c=document.createElement('canvas');c.width=this.tw;c.height=this.th;
  const cx=c.getContext('2d');cx.drawImage(this.target,0,0,c.width,c.height);
  const preferLegacy=new URLSearchParams(location.search).get('tracker')==='legacy';
  const open=(name)=>new Promise((resolve,reject)=>{
   const worker=name==='TraceAR'?new Worker('tracear-worker.js?v=0.19',{type:'module'}):new Worker('tracker-worker.js?v=0.19');
   this.worker=worker;let ready=false;
   const fail=message=>{
    if(!ready){clearTimeout(timer);worker.terminate();reject(Error(message));return}
    this.stop();this.onState('Tracker error: '+message);
   };
   const timer=setTimeout(()=>fail('Tracker initialization timed out'),12000);
   worker.onerror=e=>fail(e.message||'Worker failed to load');
   worker.onmessage=({data:r})=>{
    if(r.type==='compiled'){
     ready=true;clearTimeout(timer);this.engineName=name;
     this.onState(`Target ready · ${name}${r.features?' · '+r.features+' features':''}`);resolve(r);
    }else if(r.type==='error')fail(r.message);
    else if(r.type==='result')this.result(r);
   };
   const pixels=cx.getImageData(0,0,c.width,c.height);
   worker.postMessage({type:'compile',width:c.width,height:c.height,buffer:pixels.data.buffer},[pixels.data.buffer]);
  });
  if(!preferLegacy){try{return await open('TraceAR')}catch{this.onState('TraceAR unavailable · preparing legacy tracking')}}
  return open('Legacy');
 }
 async start(mode='camera'){this.stop();const token=this.epoch;this.onState('Preparing AR…');try{await this.ready;if(token!==this.epoch)return;if(mode==='camera'){if(!isSecureContext)throw Error('Camera requires HTTPS or localhost');if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera is unavailable in this browser');const stream=window.circusCameraWarmup?.take() || await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60,max:60}},audio:false});if(token!==this.epoch){stream.getTracks().forEach(t=>t.stop());return}this.stream=stream;this.video.srcObject=stream;this.video.style.display='block';this.video.style.opacity='0';await this.video.play();if(token!==this.epoch)return}this.mode=mode;this.fhyHasCameraFrame=false;this.active=true;this.started=performance.now();this.lastVideo=-1;this.pending=-1;this.busy=false;this.smooth.reset();this.poseFilter.reset();this.worker.postMessage({type:'reset'});this.lastPose=0;this.lastFramePose=null;this.hasAnchor=false;this.everLocked=false;this.goodFrames=0;this.lastFrameTime=null;this.lastCapture=-Infinity;this.layoutKey='';this.savedPixelRatio=this.renderer.getPixelRatio?.();this.renderer.setPixelRatio?.(Math.min(this.savedPixelRatio||1,1.25));this.controls.enabled=false;this.root.visible=false;this.root.matrixAutoUpdate=false;this.world.background=null;this.renderer.setClearColor?.(0,0);this.setCameraLayers();this.camera.position.set(0,0,0);this.camera.quaternion.identity();this.camera.fov=55;this.camera.near=.001;this.camera.far=100;this.layout();this.onState('Searching · point at the Pleng Pry target');this.raf=requestAnimationFrame(()=>this.tick())}catch(e){this.stop();this.onState(e.name==='NotAllowedError'?'Camera permission denied. Allow camera access, then press Start AR again.':e.message)}}
 stop(){this.assist?.reset();this.lastFastShown=-Infinity;this.epoch++;cancelAnimationFrame(this.raf);this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;const was=this.active;this.active=false;this.tracked=false;this.pending=-1;this.busy=false;this.root.visible=true;this.root.matrixAutoUpdate=true;this.root.matrix.identity();this.root.position.set(0,0,0);this.root.quaternion.identity();this.root.scale.set(1,1,1);this.controls.enabled=true;this.world.background=new Color('#252e34');this.renderer.setClearColor?.('#252e34',1);this.renderer.backgroundSource=null;this.background.style.display='none';this.video.style.display='none';this.poseFilter?.reset();this.lastFramePose=null;this.hasAnchor=false;this.camera.updateProjectionMatrix();if(this.savedPixelRatio)this.renderer.setPixelRatio?.(this.savedPixelRatio);Object.assign(this.renderer.domElement.style,{position:'',left:'',top:'',width:'',height:''});if(was)this.onExit?.()}
 tick(){if(!this.active)return;this.raf=requestAnimationFrame(()=>this.tick());const now=performance.now();this.update(now);this.advanceFast(now);const c=this.capture;if(this.busy||now-(this.lastCapture??-Infinity)<(window.fhyFps?15:33))return;if(this.mode==='camera'){if(this.video.readyState<2||this.lastVideo===this.video.currentTime){return}this.lastVideo=this.video.currentTime;const s=Math.min(640/this.video.videoWidth,480/this.video.videoHeight);const w=Math.round(this.video.videoWidth*s),h=Math.round(this.video.videoHeight*s);if(c.width!==w||c.height!==h){this.assist.reset();this.lastFastShown=-Infinity;c.width=w;c.height=h;this.layoutKey='';this.layout()}if(this.frameLock){
 const k=Math.min(1,1080/Math.max(this.video.videoWidth,this.video.videoHeight));
 const sw=Math.max(1,Math.round(this.video.videoWidth*k)),sh=Math.max(1,Math.round(this.video.videoHeight*k));
 if(this.snapshot.width!==sw||this.snapshot.height!==sh){this.snapshot.width=sw;this.snapshot.height=sh}
 this.sc.drawImage(this.video,0,0,sw,sh);
 this.cc.drawImage(this.snapshot,0,0,c.width,c.height);
 if(!this.fhyHasCameraFrame){this.presentFrame();if(document.documentElement.classList.contains('fhy-kiosk'))window.dispatchEvent(new Event('fhy-camera-frame'));}
 }else this.cc.drawImage(this.video,0,0,c.width,c.height)}else{if(c.width!==640||c.height!==480){c.width=640;c.height=480;this.layout()}const t=(now-this.started)/1000;this.cc.fillStyle='#374149';this.cc.fillRect(0,0,640,480);if(t%18<15){const scale=.55+Math.sin(t*.4)*.08;this.cc.save();this.cc.translate(320+Math.sin(t*.5)*55,240);this.cc.rotate(Math.sin(t*.3)*.12);this.cc.drawImage(this.target,-this.tw*scale/2,-this.th*scale/2,this.tw*scale,this.th*scale);this.cc.restore()}}const pixels=this.cc.getImageData(0,0,c.width,c.height);this.lastCapture=now;this.busy=true;this.pending=++this.sequence;this.worker.postMessage({type:'frame',id:this.pending,time:now,width:c.width,height:c.height,buffer:pixels.data.buffer},[pixels.data.buffer])}
 setCameraLayers(){
  const camera=this.mode==='camera',live=camera&&!this.frameLock;
  this.renderer.backgroundSource=live?this.video:this.background;
  this.background.style.display=live?'none':'block';
  this.video.style.display=camera?'block':'none';
  this.video.style.opacity=live?'1':'0';
  this.video.style.pointerEvents='none';
 }
 setFrameLock(on){
  if(this.frameLock===on)return;
  this.frameLock=on;this.assist.reset();this.lastFastShown=-Infinity;
  if(!this.active)return;
  // Discard the in-flight frame when changing how camera images are presented.
  this.pending=-1;this.busy=false;this.lastVideo=-1;this.lastCapture=-Infinity;
  this.worker.postMessage({type:'reset'});this.smooth.reset();this.poseFilter.reset();
  this.lastFramePose=null;this.hasAnchor=false;this.everLocked=false;this.goodFrames=0;this.lastFrameTime=null;this.tracked=false;this.root.visible=false;
  this.camera.updateProjectionMatrix();this.baseProjection.copy(this.camera.projectionMatrix);
  this.setCameraLayers();
 }
 presentFrame(source=null){
  const c=source||(this.mode==='camera'&&this.frameLock?this.snapshot:this.capture);
  if(this.background.width!==c.width||this.background.height!==c.height){this.background.width=c.width;this.background.height=c.height}
  this.bc.drawImage(c,0,0);this.fhyHasCameraFrame=true;this.presentedFrame=(this.presentedFrame||0)+1
 }
 prepareAnchor(matrix,corners){
  this.camera.updateMatrixWorld(true);
  const cam=this.camera,projection=new Matrix4();
  // Do not display an uncorrected pose when the strong-angle fit degenerates.
  if(!planeLockProjection(this.baseProjection,cam.matrixWorldInverse,matrix,this.width,this.th/this.tw,corners,this.capture.width,this.capture.height,projection))return null;
  return {matrix,corners,projection};
 }
 finishAnchor(frame){
  const {matrix,projection}=frame,cam=this.camera;
  this.root.matrix.copy(matrix);
  // Preserve the target's x/y plane and keep the original 3D editor untouched.
  // Only the depth axis is compressed to keep the portal closer to the card.
  if(this.mode==='camera')for(let i=8;i<12;i++)this.root.matrix.elements[i]*=AR_DEPTH;
  this.root.matrixWorldNeedsUpdate=true;
  cam.projectionMatrix.copy(projection);
  cam.projectionMatrixInverse.copy(projection).invert();
  this.lastFramePose=frame;
 }
 fastFresh(now){return this.frameLock&&this.mode==='camera'&&now-this.lastPose<520&&now-this.lastFastShown<115;}
 advanceFast(now){
  if(!this.active||!this.hasAnchor||!this.root.visible||!this.frameLock||this.mode!=='camera'||now-this.lastPose>520)return;
  try{
   const pair=this.assist.advance(this.video,now);if(!pair)return;
   const frame=this.prepareAnchor(pair.matrix,pair.corners);if(!frame){this.assist.reset();return;}
   this.finishAnchor(frame);this.presentFrame(pair.image);this.lastFastShown=now;
  }catch(e){this.assist.reset();if(!this.fastWarning){this.fastWarning=true;console.warn('Fast frame fallback',e);}}
 }
 presentNativeFrame(frame,now){
  try{
   // Correct the short-term flow with real TraceAR corners, but never rewind
   // the visible camera to an older worker frame if a fresh paired frame can
   // already be tracked reliably.
   const pair=this.assist.rebase(this.snapshot,frame,this.capture.width,this.capture.height,this.lastVideo,this.video,now);
   if(!pair)return;
   const corrected=pair.base?frame:this.prepareAnchor(pair.matrix,pair.corners);
   if(corrected){this.finishAnchor(corrected);this.presentFrame(pair.image);if(!pair.base)this.lastFastShown=now;return;}
   this.assist.reset();
  }catch(e){this.assist.reset();if(!this.fastWarning){this.fastWarning=true;console.warn('Fast frame fallback',e);}}
  this.finishAnchor(frame);this.presentFrame();
 }
 result(r){
  if(!this.active||r.id!==this.pending)return;
  this.busy=false;
  if(r.targetId&&this.targetId!==r.targetId){
   this.targetId=r.targetId;this.width=r.width;this.tw=r.tw;this.th=r.th;this.assist.reset();this.lastFastShown=-Infinity;
   this.smooth.reset();this.poseFilter.reset();this.lastFramePose=null;this.lastFrameTime=null;
   this.hasAnchor=false;this.everLocked=true;this.goodFrames=0;this.lastPose=0;this.root.visible=false;
   this.onSeriesTarget?.(r.targetId);
  }
  this.layout();
  const anchor=this.smooth.update(r.corners,r.time,r.confidence,'responsive');
  const lock=!!this.frameLock;
  let accepted=false,validFrame=null;
  const now=performance.now();
  if(anchor.state==='TRACKING'&&r.corners){
   const H=r.H||homography([{x:0,y:0},{x:this.tw,y:0},{x:this.tw,y:this.th},{x:0,y:this.th}],r.corners);
   const pose=H&&poseFromH(H,this.tw,this.th,this.width,this.capture.width,this.capture.height);
   if(pose){
    const {x,y,z,position:p}=pose;
    const m=new Matrix4().set(x[0],y[0],z[0],p[0],x[1],y[1],z[1],p[1],x[2],y[2],z[2],p[2],0,0,0,1);
    if(this.poseFilter.push(m,r.confidence)){
     if(lock){
      const dt=this.lastFrameTime!=null?Math.min(.1,Math.max(.016,(r.time-this.lastFrameTime)/1000)):0;
      validFrame=this.prepareAnchor(this.poseFilter.step(dt),r.corners);
      this.goodFrames=validFrame?(this.goodFrames||0)+1:0;
      accepted=!!validFrame&&(this.hasAnchor||!this.everLocked||this.goodFrames>=2);
      // Lock the pose together with its corresponding image below.
     }else{
      accepted=true;
      if(!this.hasAnchor){this.poseFilter.step(0,this.root.matrix);this.root.matrixWorldNeedsUpdate=true}
     }
     if(accepted){window.fhyFps?.pose();this.lastFrameTime=r.time;this.lastPose=now;this.hasAnchor=true;this.everLocked=true}
    }
   }
  }
  if(lock&&!validFrame)this.goodFrames=0;
  // Hold both the last correct camera frame and its pose on short losses.
  // Background and overlay must never be from different frames.
  if(lock&&!accepted&&this.hasAnchor&&(now-this.lastPose<HOLD_MS||this.fastFresh(now))){
   this.onState(`${this.mode==='demo'?'SIMULATION':'CAMERA'} · HOLD`);
   return;
  }
  if(lock&&accepted&&validFrame&&this.mode==='camera')this.presentNativeFrame(validFrame,now);
  else{if(lock&&accepted&&validFrame)this.finishAnchor(validFrame);if(lock||this.mode!=='camera')this.presentFrame();}
  this.onDebug?.(r);
  if(!accepted&&(lock||anchor.state==='LOST'||anchor.state==='ACQUIRING')){this.hasAnchor=false;this.assist.reset();this.lastFastShown=-Infinity;}
  if(anchor.state==='LOST'){this.poseFilter.reset();this.lastFramePose=null;this.lastFrameTime=null}
  this.tracked=accepted;
  this.root.visible=this.hasAnchor;
  const state=accepted?'TRACKING':anchor.state==='TRACKING'?'DEGRADED':anchor.state;
  this.onState(`${this.mode==='demo'?'SIMULATION':'CAMERA'} · ${state} · ${r.inliers||0} inliers · ${Math.round(r.ms)} ms${this.engineName?' · '+this.engineName:''}`);
 }
 update(now){
  if(!this.active)return;
  const dt=Math.max(0,(now-this.lastUpdate)/1000);this.lastUpdate=Math.max(this.lastUpdate,now);
  if(!this.hasAnchor||(now-this.lastPose>350&&!this.fastFresh(now))){this.root.visible=false;this.tracked=false;return}
  if(!this.frameLock){this.poseFilter.step(dt,this.root.matrix);this.root.matrixWorldNeedsUpdate=true}
  this.root.visible=true
 }
 layout(){const fw=this.capture.width||640,fh=this.capture.height||480,s=(this.host.dataset.fit==='cover'?Math.max:Math.min)(this.host.clientWidth/fw,this.host.clientHeight/fh),w=fw*s,h=fh*s,left=(this.host.clientWidth-w)/2,top=(this.host.clientHeight-h)/2;const key=[fw,fh,this.host.clientWidth,this.host.clientHeight].join(',');if(key===this.layoutKey)return;this.layoutKey=key;for(const c of [this.video,this.background,this.renderer.domElement])Object.assign(c.style,{position:'absolute',width:w+'px',height:h+'px',left:left+'px',top:top+'px'});this.renderer.setSize(w,h);this.camera.aspect=fw/fh;this.camera.updateProjectionMatrix();if(this.baseProjection){this.baseProjection.copy(this.camera.projectionMatrix);if(this.frameLock&&this.hasAnchor&&this.lastFramePose&&this.lastFrameSize===fw+'x'+fh){const prepared=this.prepareAnchor(this.lastFramePose.matrix,this.lastFramePose.corners);if(prepared)this.finishAnchor(prepared)}}this.lastFrameSize=fw+'x'+fh}
 dispose(){this.stop();this.worker?.terminate();this.resizeObserver.disconnect()}
}
