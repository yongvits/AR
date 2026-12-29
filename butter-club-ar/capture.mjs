import {CAPTION_W,CAPTION_H,CAPTION_TOP} from './brand-lettering.mjs?v=1.9';
import {PAD_X,PAD_Y,PAD_BOTTOM,ART_RES} from './mascot-animation.mjs?v=1.9';
// Record the camera plus the exact projected animated mascot, never interface,
// never microphone. Save via the iOS share menu or a normal file download.
const $=id=>document.getElementById(id);
const W=260,H=320,SW=W+PAD_X*2,SH=H+PAD_Y+PAD_BOTTOM;
const readMatrix=style=>{try{return new DOMMatrix(style&&style!=='none'?style:undefined)}catch{return new DOMMatrix()}};
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const safari=ios||(/Safari/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent));
function transformPoint(M,x,y){const p=M.transformPoint(new DOMPoint(x,y,0,1));return {x:p.x/p.w,y:p.y/p.w,w:p.w}}
function triangle(ctx,img,s0,s1,s2,d0,d1,d2){
 const den=s0.x*(s1.y-s2.y)+s1.x*(s2.y-s0.y)+s2.x*(s0.y-s1.y);if(Math.abs(den)<1e-7)return;
 const a=(d0.x*(s1.y-s2.y)+d1.x*(s2.y-s0.y)+d2.x*(s0.y-s1.y))/den;
 const b=(d0.y*(s1.y-s2.y)+d1.y*(s2.y-s0.y)+d2.y*(s0.y-s1.y))/den;
 const c=(d0.x*(s2.x-s1.x)+d1.x*(s0.x-s2.x)+d2.x*(s1.x-s0.x))/den;
 const d=(d0.y*(s2.x-s1.x)+d1.y*(s0.x-s2.x)+d2.y*(s1.x-s0.x))/den;
 const e=(d0.x*(s1.x*s2.y-s2.x*s1.y)+d1.x*(s2.x*s0.y-s0.x*s2.y)+d2.x*(s0.x*s1.y-s1.x*s0.y))/den;
 const f=(d0.y*(s1.x*s2.y-s2.x*s1.y)+d1.y*(s2.x*s0.y-s0.x*s2.y)+d2.y*(s0.x*s1.y-s1.x*s0.y))/den;
 if(![a,b,c,d,e,f].every(Number.isFinite))return;
 const cx=(d0.x+d1.x+d2.x)/3,cy=(d0.y+d1.y+d2.y)/3,expand=p=>{const dx=p.x-cx,dy=p.y-cy,mag=Math.hypot(dx,dy)||1;return {x:p.x+dx*.35/mag,y:p.y+dy*.35/mag}};
 const p=[d0,d1,d2].map(expand);ctx.save();ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.lineTo(p[1].x,p[1].y);ctx.lineTo(p[2].x,p[2].y);ctx.closePath();ctx.clip();
 ctx.setTransform(a,b,c,d,e,f);
 const sx=Math.min(s0.x,s1.x,s2.x),sy=Math.min(s0.y,s1.y,s2.y),sw=Math.max(s0.x,s1.x,s2.x)-sx,sh=Math.max(s0.y,s1.y,s2.y)-sy;
 if(sw>0&&sh>0)ctx.drawImage(img,sx,sy,sw,sh,sx,sy,sw,sh);ctx.restore();
}
export class ARCapture{
 constructor({stage,video,anchor,mascot,figure,greeting,sound}){
  Object.assign(this,{stage,video,anchor,mascot,figure,greeting,sound});
  this.dock=$('capture-dock');this.shutter=$('shutter');this.recButton=$('record-video');this.lastButton=$('last-capture');this.result=$('capture-result');this.hint=$('capture-hint');this.timer=$('rec-time');this.note=$('capture-note');
  this.output=document.createElement('canvas');this.ctx=this.output.getContext('2d',{alpha:false});
  this.sprite=document.createElement('canvas');this.sprite.width=Math.round(SW*ART_RES);this.sprite.height=Math.round(SH*ART_RES);this.spriteCtx=this.sprite.getContext('2d');
  this.live=false;this.file=null;this.rec=null;this.finalizing=false;this.press=null;this.raf=0;this.recordStart=0;this.holdTimer=0;this.parts=[];this.lastDraw=0;this.fileInfo=null;this.previewUrl=null;this.preview=$("capture-preview");
  this.setup();
 }
 enable(live){this.live=live;this.dock.hidden=!live;this.result.hidden=true;this.closePreview();this.lastButton.hidden=!this.file;this.shutter.disabled=false;this.recButton.disabled=false;}
 disable(){this.live=false;clearTimeout(this.holdTimer);this.press=null;if(this.rec)this.stop(true);this.dock.hidden=true;this.result.hidden=true;this.closePreview();}
 setup(){
  const block=e=>{if(e.cancelable)e.preventDefault();e.stopPropagation();};
  for(const type of ['contextmenu','selectstart','dragstart','dblclick'])this.dock.addEventListener(type,block,{capture:true});
  this.shutter.addEventListener('pointerdown',e=>{
   block(e);if(!this.live||this.finalizing)return;
   if(this.rec){this.stop();return;}
   this.press={id:e.pointerId,held:false};try{this.shutter.setPointerCapture(e.pointerId)}catch{}
   clearTimeout(this.holdTimer);this.holdTimer=setTimeout(()=>{if(!this.press)return;this.press.held=true;this.start();},330);
  });
  const end=(e,cancel=false)=>{
   block(e);const p=this.press;if(!p||p.id!==e.pointerId)return;this.press=null;clearTimeout(this.holdTimer);
   if(p.held){if(this.rec)this.stop();}else if(!cancel)this.photo();
  };
  this.shutter.addEventListener('pointerup',e=>end(e));this.shutter.addEventListener('pointercancel',e=>end(e,true));this.shutter.addEventListener('lostpointercapture',e=>end(e,true));
  this.shutter.addEventListener('click',e=>{block(e);if(e.detail===0&&!this.press&&!this.rec)this.photo();});
  this.recButton.addEventListener('click',e=>{e.stopPropagation();if(this.rec)this.stop();else this.start()});
  this.lastButton.addEventListener('click',e=>{e.stopPropagation();this.showSave()});
  $('close-capture').onclick=()=>{this.closePreview();this.result.hidden=true;this.dock.hidden=!this.live;};
  $('save-capture').onclick=()=>this.share();
  $('download-capture').onclick=()=>this.download();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.rec)this.stop(true)});
 }
 message(text){this.hint.textContent=text;clearTimeout(this.msgTimer);this.msgTimer=setTimeout(()=>{this.hint.textContent='Tap for photo · Hold for video'},2600)}
 setSize(video=false){
  const r=this.stage.getBoundingClientRect();if(!r.width||!r.height||!this.video.videoWidth)return false;
  if(video){const portrait=r.height>=r.width;this.output.width=portrait?720:1280;this.output.height=portrait?1280:720;return true;}
  const s=Math.min(2,1280/Math.max(r.width,r.height)),even=v=>Math.max(2,2*Math.round(v/2));this.output.width=even(r.width*s);this.output.height=even(r.height*s);return true;
 }
 drawSprite(){
  const c=this.spriteCtx;c.setTransform(ART_RES,0,0,ART_RES,0,0);c.clearRect(0,0,SW,SH);
  c.translate(PAD_X,PAD_Y);c.drawImage(this.mascot,-PAD_X,-PAD_Y,SW,SH);
  // Capture sparkles and greeting drawn in the same local coordinates as the AR DOM.
  for(const id of ['star1','star2','star3']){
   const e=$(id),s=getComputedStyle(e);if(s.visibility==='hidden')continue;
   c.save();c.globalAlpha=Number(s.opacity)||0.01;c.translate(e.offsetLeft+e.offsetWidth/2,e.offsetTop+e.offsetHeight/2);
   const m=readMatrix(s.transform);c.transform(m.a,m.b,m.c,m.d,0,0);c.font=s.fontSize+' system-ui';c.fillStyle='#fff0a2';c.textAlign='center';c.textBaseline='middle';c.fillText(e.textContent,0,0);c.restore();
  }
  const caption=this.greeting.querySelector('canvas');if(caption)c.drawImage(caption,(W-CAPTION_W)/2,CAPTION_TOP,CAPTION_W,CAPTION_H);
 }
 composite(){
  if(this.video.readyState<2||!this.video.videoWidth)return false;
  const c=this.ctx,ow=this.output.width,oh=this.output.height,r=this.stage.getBoundingClientRect();if(!r.width||!r.height||!ow||!oh)return false;
  const vw=this.video.videoWidth,vh=this.video.videoHeight,fit=Math.min(ow/r.width,oh/r.height),ox=(ow-r.width*fit)/2,oy=(oh-r.height*fit)/2,f=Math.max(r.width/vw,r.height/vh)*fit,cw=vw*f,ch=vh*f;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#000';c.fillRect(0,0,ow,oh);c.drawImage(this.video,(ow-cw)/2,(oh-ch)/2,cw,ch);
  if(!this.anchor.classList.contains('visible')||!this.mascot.width)return true;
  const ast=getComputedStyle(this.anchor),fst=getComputedStyle(this.figure),outer=readMatrix(ast.transform),inner=readMatrix(fst.transform);
  if(ast.transform==='none')return true;
  this.drawSprite();
  // Exact CSS projective homography plus actual figure bounce transform.
  const M=outer.multiply(new DOMMatrix().translate(W/2,H,0)).multiply(inner).multiply(new DOMMatrix().translate(-W/2,-H,0));
  const map=(x,y)=>{const p=transformPoint(M,x/ART_RES-PAD_X,y/ART_RES-PAD_Y);return {x:p.x*fit+ox,y:p.y*fit+oy,w:p.w}};
  const sw=this.sprite.width,sh=this.sprite.height;
  c.globalAlpha=Math.max(0,Math.min(1,(Number(ast.opacity)||0)*(Number(fst.opacity)||0)));
  const perspective=(Math.abs(M.m14)*SW+Math.abs(M.m24)*SH),n=perspective>.17?8:4;
 if(c.globalAlpha>0&&perspective<.006){
  // Frontal affine poses need only one texture draw, not a tessellated mesh.
  const a=map(0,0),b=map(sw,0),d=map(0,sh);
  c.save();c.setTransform((b.x-a.x)/sw,(b.y-a.y)/sw,(d.x-a.x)/sh,(d.y-a.y)/sh,a.x,a.y);c.drawImage(this.sprite,0,0);c.restore();
 }else if(c.globalAlpha>0)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a={x:i*sw/n,y:j*sh/n},b={x:(i+1)*sw/n,y:j*sh/n},d={x:i*sw/n,y:(j+1)*sh/n},e={x:(i+1)*sw/n,y:(j+1)*sh/n};
   const aa=map(a.x,a.y),bb=map(b.x,b.y),dd=map(d.x,d.y),ee=map(e.x,e.y);
   if([aa,bb,dd,ee].every(p=>p.w>0&&Number.isFinite(p.x)&&Number.isFinite(p.y))){triangle(c,this.sprite,a,b,e,aa,bb,ee);triangle(c,this.sprite,a,e,d,aa,ee,dd);}
  }
  c.globalAlpha=1;return true;
 }
 photo(){
  if(!this.live||this.rec||this.finalizing)return;
  if(!this.setSize()||!this.composite()){this.message('Camera is not ready');return;}
  this.stage.classList.remove('flash');void this.stage.offsetWidth;this.stage.classList.add('flash');setTimeout(()=>this.stage.classList.remove('flash'),300);
  this.output.toBlob(b=>{if(b?.size)this.hold(b,'image/jpeg');else this.message('Photo could not be saved');},'image/jpeg',.94);
 }
 start(){
  if(!this.live||this.rec||this.finalizing)return false;
  if(!this.output.captureStream||!window.MediaRecorder){this.message('Open in Safari to record');return false;}
  if(!this.setSize(true)||!this.composite()){this.message('Camera is not ready');return false;}
  this.sound?.unlock();const stream=this.output.captureStream(30),audio=this.sound?.audioTrack();if(audio)stream.addTrack(audio);
  const h264aac=['video/mp4;codecs="avc1.42E01F,mp4a.40.2"','video/mp4;codecs="avc1.42001f,mp4a.40.2"','video/mp4;codecs="avc1.4D401F,mp4a.40.2"'];
  // Prefer exact AVC/AAC codecs on iPhone. If AAC is not supported by the
  // browser, retain AVC+Opus and convert only the audio locally at stop.
  const h264opus=['video/mp4;codecs="avc1.42001f,opus"','video/mp4;codecs="avc1,opus"'];
  let mimes=audio?[...h264aac,...(safari?['video/mp4',...h264opus]:[...h264opus,'video/mp4']),'video/webm;codecs="vp8,opus"','video/webm']:['video/mp4;codecs="avc1.42001f"','video/mp4;codecs="avc1"','video/mp4','video/webm;codecs="vp8"','video/webm'];
  let chosen=null;
  for(const mimeType of mimes){
   try{if(MediaRecorder.isTypeSupported&&!MediaRecorder.isTypeSupported(mimeType))continue;const r=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4800000,audioBitsPerSecond:128000});chosen=r;break;}catch{}
  }
  if(!chosen){stream.getTracks().forEach(t=>t.stop());this.message('Video recording unsupported');return false;}
  this.rec=chosen;this.recStream=stream;this.parts=[];this.recordStart=performance.now();this.lastDraw=0;let finished=false;
  chosen.ondataavailable=e=>{if(!finished&&e.data?.size)this.parts.push(e.data)};
  chosen.onerror=()=>{if(this.rec===chosen)this.stop(true);};
  chosen.onstop=async()=>{
   if(finished)return;finished=true;clearTimeout(this.finishTimer);stream.getTracks().forEach(t=>t.stop());this.rec=null;cancelAnimationFrame(this.raf);this.finalizing=true;this.dock.classList.remove('recording');this.timer.hidden=true;this.recButton.querySelector('span').textContent='REC';this.recButton.setAttribute('aria-label','Start video recording');
   const mime=this.parts[0]?.type||chosen.mimeType||'';const blob=new Blob(this.parts,{type:mime});this.parts=[];
   this.hint.textContent='Preparing MP4…';this.shutter.disabled=true;this.recButton.disabled=true;
   try{
    if(!blob.size)throw Error('No video recorded');
    const header=new Uint8Array(await blob.slice(0,16).arrayBuffer()),mp4=String.fromCharCode(...header.slice(4,8))==='ftyp',webm=header[0]===0x1a&&header[1]===0x45&&header[2]===0xdf&&header[3]===0xa3;
    if(!mp4&&!webm)throw Error('Unknown video container');
    // Native recording may yield fMP4, VP9, or Opus even for a .mp4 MIME.
    // Validate, copy/convert as needed into a normal fast-start AVC/AAC MP4.
    try{
     const editor=await import('./vendor/video/finalizer.js?v=2.0');
     const info=await editor.finalizeVideo(blob,p=>{this.hint.textContent='Preparing MP4… '+Math.round(p*100)+'%'});
     this.hold(info.blob,'video/mp4',info);
    }catch(err){
     console.warn('MP4 normalization',err);
     // Keep the original media; never rename WebM or advertise a fallback
     // codec as a confirmed Photos-compatible H.264/AAC file.
     const editor=await import('./vendor/video/finalizer.js?v=2.0').catch(()=>null);
     const info=editor?await editor.inspectRecording(blob).catch(()=>null):null;
     if(!info||info.duration<=.1)throw Error('Recording could not be verified');
     this.hold(blob,mp4?'video/mp4':'video/webm',{...info,compatible:false,original:true});
    }
   }catch(e){this.message('Recording could not be finalized. Please try again.');console.warn(e);}
   finally{this.finalizing=false;this.shutter.disabled=false;this.recButton.disabled=false;this.hint.textContent='Tap for photo · Hold for video';}
  };
  // Record a single completed file instead of 250ms fragments. Only the real
  // stop event may deliver the result; no forced synthetic final event.
  try{chosen.start()}catch(err){this.rec=null;stream.getTracks().forEach(t=>t.stop());this.message('Video recording unsupported');return false;}
  this.dock.classList.add('recording');this.timer.hidden=false;this.timer.textContent='● 0:00';this.recButton.querySelector('span').textContent='STOP';this.recButton.setAttribute('aria-label','Stop video recording');
  let next=performance.now();const interval=1000/30;
  const tick=t=>{if(this.rec!==chosen)return;const s=Math.floor((t-this.recordStart)/1000);this.timer.textContent='● '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(t>=next-2){this.composite();next+=interval;if(next<t-interval)next=t+interval;}if(s>=60){this.stop(true);return;}this.raf=requestAnimationFrame(tick)};this.raf=requestAnimationFrame(tick);return true;
 }
 stop(force=false){
  if(!this.rec||this.finalizing)return;
  const elapsed=performance.now()-this.recordStart;
  if(!force&&elapsed<600){clearTimeout(this.delayedStop);const active=this.rec;this.delayedStop=setTimeout(()=>{if(this.rec===active)this.stop(true)},600-elapsed);return;}
  clearTimeout(this.delayedStop);const active=this.rec;this.finalizing=true;this.rec=null;cancelAnimationFrame(this.raf);
  this.dock.classList.remove('recording');this.timer.hidden=true;this.recButton.querySelector('span').textContent='REC';this.recButton.setAttribute('aria-label','Start video recording');
  this.shutter.disabled=true;this.recButton.disabled=true;this.hint.textContent='Finishing video…';
  // Safari can take several seconds to close the media file. Don't save an
  // incomplete fragment if the encoder has not fired its actual stop event.
  this.finishTimer=setTimeout(()=>{if(this.finalizing){this.message('Still finishing video…');}},4000);
  try{if(active.state!=='inactive')active.stop()}catch(e){console.warn(e);this.finalizing=false;this.shutter.disabled=false;this.recButton.disabled=false;this.recStream?.getTracks().forEach(t=>t.stop());this.message('Unable to finish video');}
 }
 hold(blob,mime,info=null){
  const ext=mime==='image/jpeg'?'jpg':mime==='video/webm'?'webm':'mp4';this.file=new File([blob],'ButterClub-AR-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext,{type:mime});this.fileInfo=info;
  this.lastButton.hidden=false;if(this.live)this.showSave();
 }
 closePreview(){if(!this.preview)return;this.preview.pause();this.preview.removeAttribute('src');this.preview.load();this.preview.hidden=true;if(this.previewUrl){URL.revokeObjectURL(this.previewUrl);this.previewUrl=null;}}
 showSave(){
  if(!this.file||!this.live)return;this.closePreview();
  const f=this.file,isVideo=f.type.startsWith('video/'),info=this.fileInfo,compatible=!isVideo||info?.compatible===true;
  $('capture-type').textContent=isVideo?'Video ready':'Photo ready';$('save-capture').hidden=!navigator.share;$('save-capture').textContent=ios&&compatible?'Save to Photos':'Share file';
  if(isVideo){this.previewUrl=URL.createObjectURL(f);this.preview.src=this.previewUrl;this.preview.hidden=false;this.preview.playsInline=true;this.preview.preload='metadata';}
  this.note.textContent=isVideo?(compatible?'MP4 · H.264'+(info.audioCodec?' + AAC':'')+' · '+info.width+'×'+info.height:'Original '+(f.type==='video/webm'?'WebM':'MP4')+' · Photos compatibility not guaranteed. Use Download.'):'';
  this.dock.hidden=true;this.result.hidden=false;
 }

 async share(){if(!this.file)return;try{const data={files:[this.file]};if(navigator.canShare&&!navigator.canShare(data)){this.note.textContent='Sharing unavailable. Use Download.';return;}await navigator.share(data);this.closePreview();this.result.hidden=true;this.dock.hidden=!this.live;}catch(e){if(e.name!=='AbortError')this.note.textContent='Use Download to save this file.';}}
 download(){if(!this.file)return;const a=document.createElement('a'),URLx=URL.createObjectURL(this.file);a.href=URLx;a.download=this.file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(URLx),60000);this.closePreview();this.result.hidden=true;this.dock.hidden=!this.live;}
}
