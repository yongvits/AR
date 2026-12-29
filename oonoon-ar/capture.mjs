// Record the camera plus the exact projected animated mascot, never interface,
// never microphone. Save via the iOS share menu or a normal file download.
const $=id=>document.getElementById(id);
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const safari=ios||(/Safari/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent));
export class ARCapture{
 constructor({stage,video,pairedCamera,art,sound}){
  Object.assign(this,{stage,video,pairedCamera,art,sound});
  this.dock=$('capture-dock');this.shutter=$('shutter');this.recButton=$('record-video');this.lastButton=$('last-capture');this.result=$('capture-result');this.hint=$('capture-hint');this.timer=$('rec-time');this.note=$('capture-note');
  this.output=document.createElement('canvas');this.ctx=this.output.getContext('2d',{alpha:false});
  this.cadence=[];this.live=false;this.file=null;this.rec=null;this.finalizing=false;this.press=null;this.raf=0;this.recordStart=0;this.holdTimer=0;this.parts=[];this.lastDraw=0;this.fileInfo=null;this.previewUrl=null;this.preview=$("capture-preview");
  this.setup();
 }
 enable(live){this.cadence=[];if(live)this.editorPromise=import('./vendor/video/finalizer.js?v=2.1').catch(()=>null);this.live=live;this.dock.hidden=!live;this.result.hidden=true;this.closePreview();this.lastButton.hidden=!this.file;this.shutter.disabled=false;this.recButton.disabled=false;}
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
 noteFrame(t){if(!this.live)return;this.cadence.push(t);while(this.cadence.length&&t-this.cadence[0]>1100)this.cadence.shift();}
 preferredFps(){const q=new URLSearchParams(location.search).get('fps');if(q==='60'||q==='30')return Number(q);const a=this.cadence,delta=a.length>1?a[a.length-1]-a[0]:0;return delta>=450&&(a.length-1)*1000/delta>=50?60:30;}
 message(text){this.hint.textContent=text;clearTimeout(this.msgTimer);this.msgTimer=setTimeout(()=>{this.hint.textContent='Tap for photo · Hold for video'},2600)}
 setSize(video=false){
  const r=this.stage.getBoundingClientRect();if(!r.width||!r.height||!this.video.videoWidth)return false;
  if(video){const portrait=r.height>=r.width;this.output.width=portrait?720:1280;this.output.height=portrait?1280:720;return true;}
  const s=Math.min(2,1280/Math.max(r.width,r.height)),even=v=>Math.max(2,2*Math.round(v/2));this.output.width=even(r.width*s);this.output.height=even(r.height*s);return true;
 }
 composite(){
  if(this.video.readyState<2||!this.video.videoWidth)return false;
  const c=this.ctx,ow=this.output.width,oh=this.output.height,r=this.stage.getBoundingClientRect();if(!r.width||!r.height||!ow||!oh)return false;
  const vw=this.video.videoWidth,vh=this.video.videoHeight,fit=Math.max(ow/r.width,oh/r.height),ox=(ow-r.width*fit)/2,oy=(oh-r.height*fit)/2,f=Math.max(r.width/vw,r.height/vh)*fit,cw=vw*f,ch=vh*f;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#000';c.fillRect(0,0,ow,oh);c.drawImage(this.video,(ow-cw)/2,(oh-ch)/2,cw,ch);
  // Copy the camera snapshot used for the pose and the exact existing art
  // canvas as one continuous image. No extra triangle clipping or UI pixels.
  if(!this.pairedCamera.hidden&&this.pairedCamera.width&&this.pairedCamera.height)c.drawImage(this.pairedCamera,ox,oy,r.width*fit,r.height*fit);
  if(this.art.width&&this.art.height&&getComputedStyle(this.art).display!=='none')c.drawImage(this.art,ox,oy,r.width*fit,r.height*fit);
  else {const img=this.stage.querySelector('img[data-cup-fallback]');if(img&&!img.hidden&&img.complete){const ir=img.getBoundingClientRect();c.globalAlpha=Number(getComputedStyle(img).opacity)||1;c.drawImage(img,ox+(ir.left-r.left)*fit,oy+(ir.top-r.top)*fit,ir.width*fit,ir.height*fit);c.globalAlpha=1;}}
  return true;
 }
 photo(){
  if(!this.live||this.rec||this.finalizing)return;
  if(!this.setSize()||!this.composite()){this.message('Camera is not ready');return;}
  this.stage.classList.remove('flash');void this.stage.offsetWidth;this.stage.classList.add('flash');setTimeout(()=>this.stage.classList.remove('flash'),300);
  this.output.toBlob(b=>{if(b?.size)this.hold(b,'image/jpeg');else this.message('Photo could not be saved');},'image/jpeg',.94);
 }
 start(){
  if(!this.live||this.rec||this.finalizing)return false;
  if(!this.setSize(true)||!this.composite()){this.message('Camera is not ready');return false;}
  this.sound?.unlock();
  const token={cfr:true,ready:false,stopRequested:false};
  this.rec=token;this.hint.textContent='Preparing video…';
  this.startCfr(token);return true;
 }
 async startCfr(token){
  try{
   const editor=await (this.editorPromise||import('./vendor/video/finalizer.js?v=2.1'));
   if(this.rec!==token)return;
   const cfr=await editor?.createCfrRecorder(this.output,!!this.sound?.hasAudio,this.preferredFps());
   if(this.rec!==token||!this.live){await cfr?.cancel();if(this.rec===token)this.rec=null;return}
   if(!cfr){this.rec=null;if(!token.stopRequested&&this.live)this.startNative();return}
   token.recorder=cfr;token.ready=true;this.recordStart=performance.now();this.sound?.beginRecording(this.recordStart);
   this.dock.classList.add('recording');this.timer.hidden=false;this.timer.textContent='● 0:00';this.recButton.querySelector('span').textContent='STOP';this.recButton.setAttribute('aria-label','Stop video recording');this.hint.textContent='Recording · '+cfr.fps+' FPS';
   this.composite();cfr.frame(0);
   if(token.stopRequested){this.stop();return}
   const tick=t=>{if(this.rec!==token)return;const elapsed=Math.max(0,t-this.recordStart)/1000,s=Math.floor(elapsed);this.timer.textContent='● '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
    if(cfr.needsFrame(elapsed)){this.composite();cfr.frame(elapsed);}
    if(s>=60){this.stop(true);return}this.raf=requestAnimationFrame(tick)};
   this.raf=requestAnimationFrame(tick);
  }catch(e){console.warn('CFR setup',e);if(this.rec===token){this.rec=null;if(!token.stopRequested&&this.live)this.startNative();}}
 }
 async stopCfr(token){
  this.finalizing=true;this.rec=null;cancelAnimationFrame(this.raf);
  this.dock.classList.remove('recording');this.timer.hidden=true;this.recButton.querySelector('span').textContent='REC';
  this.recButton.setAttribute('aria-label','Start video recording');this.shutter.disabled=true;this.recButton.disabled=true;
  const duration=Math.min(60,Math.max(.1,(performance.now()-this.recordStart)/1000));
  const fps=token.recorder.fps;this.hint.textContent='Preparing '+fps+' FPS MP4…';
  try{
   const frames=Math.max(1,Math.round(duration*fps)),audio=this.sound?.finishRecording(frames/fps);
   const info=await token.recorder.finish(frames,await audio);
   this.hold(info.blob,'video/mp4',info);
  }catch(e){console.warn('CFR finalization',e);await token.recorder.cancel();this.message('Recording could not be finalized. Please try again.');}
  finally{this.finalizing=false;this.shutter.disabled=false;this.recButton.disabled=false;if(this.file)this.hint.textContent='Tap for photo · Hold for video';}
 }
 startNative(){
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
  this.rec=chosen;this.recStream=stream;this.parts=[];this.recordStart=performance.now();this.recordDuration=null;this.lastDraw=0;let finished=false;
  chosen.ondataavailable=e=>{if(!finished&&e.data?.size)this.parts.push(e.data)};
  chosen.onerror=()=>{if(this.rec===chosen)this.stop(true);};
  chosen.onstop=async()=>{
   if(finished)return;finished=true;this.recordDuration??=Math.min(60,(performance.now()-this.recordStart)/1000);clearTimeout(this.finishTimer);stream.getTracks().forEach(t=>t.stop());this.rec=null;cancelAnimationFrame(this.raf);this.finalizing=true;this.dock.classList.remove('recording');this.timer.hidden=true;this.recButton.querySelector('span').textContent='REC';this.recButton.setAttribute('aria-label','Start video recording');
   const mime=this.parts[0]?.type||chosen.mimeType||'';const blob=new Blob(this.parts,{type:mime});this.parts=[];
   this.hint.textContent='Preparing MP4…';this.shutter.disabled=true;this.recButton.disabled=true;
   try{
    if(!blob.size)throw Error('No video recorded');
    const header=new Uint8Array(await blob.slice(0,16).arrayBuffer()),mp4=String.fromCharCode(...header.slice(4,8))==='ftyp',webm=header[0]===0x1a&&header[1]===0x45&&header[2]===0xdf&&header[3]===0xa3;
    if(!mp4&&!webm)throw Error('Unknown video container');
    // Native recording may yield fMP4, VP9, or Opus even for a .mp4 MIME.
    // Validate, copy/convert as needed into a normal fast-start AVC/AAC MP4.
    try{
     const editor=await import('./vendor/video/finalizer.js?v=2.1');
     const info=await editor.finalizeVideo(blob,p=>{this.hint.textContent='Preparing MP4… '+Math.round(p*100)+'%'},this.recordDuration);
     this.hold(info.blob,'video/mp4',info);
    }catch(err){
     console.warn('MP4 normalization',err);
     // Keep the original media; never rename WebM or advertise a fallback
     // codec as a confirmed Photos-compatible H.264/AAC file.
     const editor=await import('./vendor/video/finalizer.js?v=2.1').catch(()=>null);
     const info=editor?await editor.inspectRecording(blob).catch(()=>null):null;
     if(!info||info.duration<=.1||!Number.isFinite(info.duration)||Math.abs(info.duration-this.recordDuration)>Math.max(.3,this.recordDuration*.12))throw Error('Recording duration could not be verified');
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
  if(this.rec.cfr&&!this.rec.ready){this.rec.stopRequested=true;return;}
  const elapsed=performance.now()-this.recordStart;
  if(!force&&elapsed<600){clearTimeout(this.delayedStop);const active=this.rec;this.delayedStop=setTimeout(()=>{if(this.rec===active)this.stop(true)},600-elapsed);return;}
  clearTimeout(this.delayedStop);if(this.rec.cfr){this.stopCfr(this.rec);return;}this.recordDuration=Math.min(60,elapsed/1000);const active=this.rec;this.finalizing=true;this.rec=null;cancelAnimationFrame(this.raf);
  this.dock.classList.remove('recording');this.timer.hidden=true;this.recButton.querySelector('span').textContent='REC';this.recButton.setAttribute('aria-label','Start video recording');
  this.shutter.disabled=true;this.recButton.disabled=true;this.hint.textContent='Finishing video…';
  // Safari can take several seconds to close the media file. Don't save an
  // incomplete fragment if the encoder has not fired its actual stop event.
  this.finishTimer=setTimeout(()=>{if(this.finalizing){this.message('Still finishing video…');}},4000);
  try{if(active.state!=='inactive')active.stop()}catch(e){console.warn(e);this.finalizing=false;this.shutter.disabled=false;this.recButton.disabled=false;this.recStream?.getTracks().forEach(t=>t.stop());this.message('Unable to finish video');}
 }
 hold(blob,mime,info=null){
  const ext=mime==='image/jpeg'?'jpg':mime==='video/webm'?'webm':'mp4';this.file=new File([blob],'OONOON-AR-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext,{type:mime});this.fileInfo=info;
  this.lastButton.hidden=false;if(this.live)this.showSave();
 }
 closePreview(){if(!this.preview)return;this.preview.pause();this.preview.removeAttribute('src');this.preview.load();this.preview.hidden=true;if(this.previewUrl){URL.revokeObjectURL(this.previewUrl);this.previewUrl=null;}}
 showSave(){
  if(!this.file||!this.live)return;this.closePreview();
  const f=this.file,isVideo=f.type.startsWith('video/'),info=this.fileInfo,compatible=!isVideo||info?.compatible===true;
  $('capture-type').textContent=isVideo?'Video ready':'Photo ready';$('save-capture').hidden=!navigator.share;$('save-capture').textContent=ios&&compatible?'Save to Photos':'Share file';
  if(isVideo){this.previewUrl=URL.createObjectURL(f);this.preview.src=this.previewUrl;this.preview.hidden=false;this.preview.playsInline=true;this.preview.preload='metadata';}
  this.note.textContent=isVideo?(compatible?'MP4 · H.264'+(info.audioCodec?' + AAC':'')+' · '+info.width+'×'+info.height+(info.fps?' · '+info.fps+' FPS':' · Variable FPS')+' · '+info.duration.toFixed(1)+' s':'Original '+(f.type==='video/webm'?'WebM':'MP4')+' · Photos compatibility not guaranteed. Use Download.'):'';
  this.dock.hidden=true;this.result.hidden=false;
 }

 async share(){if(!this.file)return;try{const data={files:[this.file]};if(navigator.canShare&&!navigator.canShare(data)){this.note.textContent='Sharing unavailable. Use Download.';return;}await navigator.share(data);this.closePreview();this.result.hidden=true;this.dock.hidden=!this.live;}catch(e){if(e.name!=='AbortError')this.note.textContent='Use Download to save this file.';}}
 download(){if(!this.file)return;const a=document.createElement('a'),URLx=URL.createObjectURL(this.file);a.href=URLx;a.download=this.file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(URLx),60000);this.closePreview();this.result.hidden=true;this.dock.hidden=!this.live;}
}
