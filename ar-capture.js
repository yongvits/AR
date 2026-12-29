(() => {
  const home = document.documentElement;
  const host = document.getElementById('view');
  if (!host) return;
  const targetFPS=30, minRecordMs=500;
  const requestedFps=new URLSearchParams(location.search).get('fps');
  let cadence=[],lastRender=0,cameraRate=0;
  function desiredFps(){if(requestedFps==='30')return 30;if(requestedFps==='60')return 60;return cadence.length>=20&&cadence.reduce((a,b)=>a+b,0)/cadence.length<=20&&(cameraRate===0||cameraRate>=50)?60:30;}
  const base=new URL('./',document.currentScript.src);
  const loadEditor=()=>import(new URL('capture-core-v21/finalizer.js?v=21',base));
  const loadPcm=()=>import(new URL('pcm-capture.mjs?v=21',base));
  let editorPromise,pcmPromise;
  function prepare(){editorPromise ||= loadEditor();pcmPromise ||= loadPcm();}
  const captureName=home.dataset?.captureName || 'Mushroom-AR';
  const layer = document.createElement('section');
  layer.className='fhy-capture'; layer.hidden=true; layer.setAttribute('aria-label','AR capture');
  layer.innerHTML='<p class="fhy-rec-time" hidden></p><div class="fhy-capture-dock" hidden><button class="fhy-shutter" type="button" aria-label="Tap for photo. Hold to record."><span></span></button><button class="fhy-video" type="button" aria-label="Start video recording"><i aria-hidden="true"></i><span>REC</span></button><button class="fhy-last" type="button" hidden>Last capture</button><p class="fhy-capture-hint">Tap for photo · Hold to record</p></div><div class="fhy-capture-result" hidden><video class="fhy-video-preview" hidden playsinline controls preload="metadata"></video><button class="fhy-save" type="button">Save to Photos</button><button class="fhy-download" type="button">Download</button><button class="fhy-dismiss" type="button" aria-label="Close save prompt">×</button><span class="fhy-result-label" role="status" hidden></span></div>';
  document.body.append(layer);
  const $ = (s) => layer.querySelector(s);
  const dock=$('.fhy-capture-dock'),shutter=$('.fhy-shutter'),hint=$('.fhy-capture-hint'),timer=$('.fhy-rec-time');
  const result=$('.fhy-capture-result'),label=$('.fhy-result-label'),save=$('.fhy-save');
  const last=$('.fhy-last'),videoButton=$('.fhy-video'),preview=$('.fhy-video-preview'),download=$('.fhy-download');
  const ua=navigator.userAgent||'';
  const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const safari=ios||(/Safari/.test(ua)&&!/Chrome|Chromium|Edg|OPR/.test(ua));
  let audio=null, music=null, musicElement=null, musicDestination=null,musicGain=null, cameraLive=false;
  // Same-origin effect audio only. No microphone request and no capture of other tabs.
  function audioDestination(){
    if(audio&&!musicDestination)musicDestination=audio.createMediaStreamDestination?.() || null;
    return musicDestination;
  }
  function bindAudio(element){
    if(!element||music)return;
    try{
      if(!element.src||new URL(element.src,location.href).origin!==location.origin)return;
      unlockAudio();
      if(!audio?.createMediaElementSource||!audioDestination())return;
      const gain=audio.createGain();
      const source=audio.createMediaElementSource(element);
      source.connect(gain);gain.connect(audio.destination);
      const update=()=>{gain.gain.value=element.muted?0:element.volume;};
      update();element.addEventListener('volumechange',update);music=source;musicElement=element;
      gain.connect(musicDestination);musicGain=gain;
    }catch{}
  }
  function unlockAudio(){
    prepare();
    window.fhyCupSound?.unlock();
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      audio ||= new Audio();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function cue(kind){
    if(!audio||audio.state!=='running')return;
    try{
      const pattern=kind==='photo'?[[1450,0,.027],[580,.035,.045]]:kind==='start'?[[650,0,.085],[930,.085,.12]]:[[930,0,.065],[540,.07,.12]];
      for(const [hz,delay,duration] of pattern){
        const t=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
        osc.type=kind==='photo'?'triangle':'sine';osc.frequency.setValueAtTime(hz,t);
        gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.16,t+.007);
        gain.gain.exponentialRampToValueAtTime(.001,t+duration);
        osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration);
      }
    }catch{}
  }
  const output=document.createElement('canvas'),ctx=output.getContext('2d',{alpha:false});
  const photoHint='Tap for photo · Hold to record';
  let hideTimer,holdTimer,press=null,pending='',work=false,file=null,rec=null,stream=null,parts=[],startTime=0,lastFrame=-Infinity,finalizing=false,aspect=0,toastTimer=0,stopTimer=0,finishTimer=0,queuedStop=false,fileInfo=null,previewUrl=null,recordDuration=0,pcm=null;

  const live=()=>cameraLive&&!document.hidden;
  const videoSupported=()=>typeof VideoEncoder==='function'||(typeof output.captureStream==='function'&&typeof MediaRecorder==='function');
  function reveal(){
    if(!live()||!result.hidden||rec||finalizing)return;
    layer.hidden=false;dock.hidden=false;
    clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(!press&&!rec&&!pending&&!work)dock.hidden=true;},3800);
  }
  function toast(text){
    hint.textContent=text;hint.hidden=false;layer.hidden=false;dock.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>{hint.textContent=photoHint;if(!press&&!rec&&!pending&&!work)dock.hidden=true;},2750);
  }
  function saveNote(message){
    label.textContent=message;label.hidden=!message;
  }
  function closeSave(){
    preview.pause();preview.removeAttribute('src');preview.load();preview.hidden=true;if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
    result.hidden=true;dock.hidden=true;
    saveNote('');
  }
  function showSave(){
    if(!file)return;
    const supported=typeof navigator.share==='function';
    const webm=file.type==='video/webm';
    save.hidden=!supported;
    const video=file.type.startsWith('video'),compatible=!video||fileInfo?.compatible;
    save.textContent=ios&&compatible?'Save to Photos':'Share file';
    if(video){if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);preview.src=previewUrl;preview.hidden=false;}
    const info=fileInfo;
    saveNote(video?(compatible?'MP4 · H.264'+(info.audioCodec?' + AAC':'')+' · '+info.width+'×'+info.height+(info.fps?' · '+info.fps+' FPS':' · Variable FPS')+' · '+info.duration.toFixed(1)+' s'+(info.renderFps?' · render ~'+info.renderFps+' FPS':''):'Original video · Photos compatibility not guaranteed'):(!supported?'Download or open in Safari to save.':''));
    layer.hidden=false;dock.hidden=true;result.hidden=false;
  }
  function holdCapture(blob,info=null){
    fileInfo=info;
    const mime=blob.type.split(';')[0]||'video/mp4';
    const ext=mime==='image/png'?'png':mime==='image/jpeg'?'jpg':mime==='video/webm'?'webm':'mp4';
    const name=captureName+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext;
    try{file=new File([blob],name,{type:mime});}catch{file=null;toast('Could not prepare the file.');return;}
    last.hidden=false;showSave();
  }
  save.addEventListener('click',async()=>{
    const capture=file;
    if(!capture)return;
    const data={files:[capture]};
    try{
      if(typeof navigator.canShare==='function'&&!navigator.canShare(data)){
        saveNote('This browser cannot share this capture.');return;
      }
      if(ios&&capture.type!=='video/webm')saveNote(capture.type.startsWith('image/')?'Choose Save Image in the iPhone menu.':'Choose Save Video in the iPhone menu.');
      await navigator.share(data);
      if(file===capture)closeSave();
    }catch(e){if(file===capture&&e.name!=='AbortError')saveNote('Could not open the save menu. Tap again to retry.');}
  });
  download.addEventListener('click',()=>{if(!file)return;const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);});
  last.addEventListener('click' ,()=>{
    if(!file||!live()||press||pending||work||rec||finalizing)return;
    clearTimeout(hideTimer);showSave();
  });
  $('.fhy-dismiss').addEventListener('click',closeSave);
  function updateRecording(on){
    layer.classList.toggle('is-recording',on);timer.hidden=!on;
    hint.hidden=on;
    last.hidden=on||!file;
    videoButton.setAttribute('aria-label',on?'Stop video recording':'Start video recording');
    videoButton.lastElementChild.textContent=on?'STOP':'REC';
    if(on){timer.textContent='0:00';dock.hidden=false;layer.hidden=false;}
  }
  function getAppStreams(){
    const streams=[];window.fhyCupSound?.unlock();const cup=window.fhyCupSound?.stream;if(cup)streams.push(cup);
    const music=audioDestination()?.stream;if(music)streams.push(music);return streams;
  }
  function stopRecording(force=false){
    if(!rec)return;
    if(rec.preparing){rec.stopRequested=true;return;}
    const elapsed=performance.now()-startTime;
    if(!force&&elapsed<minRecordMs){clearTimeout(stopTimer);stopTimer=setTimeout(()=>stopRecording(true),minRecordMs-elapsed);return;}
    clearTimeout(stopTimer);const active=rec;rec=null;finalizing=true;queuedStop=false;recordDuration=Math.min(30,Math.max(.1,elapsed/1000));
    updateRecording(false);if(!document.hidden)cue('stop');
    hint.hidden=false;hint.textContent='Preparing MP4…';dock.hidden=false;
    if(active.cfr){finishCfr(active);return;}
    // Only real encoder completion may deliver a clip.
    finishTimer=setTimeout(()=>{if(finalizing)toast('Still finishing video…');},4000);
    try{if(active.state!=='inactive')active.stop();}catch(e){console.warn(e);stream?.getTracks().forEach(t=>t.stop());stream=null;finalizing=false;toast('Could not finish recording.');}
  }
  async function finishCfr(active){
    try{
      const fps=active.cfr.fps,frames=Math.max(1,Math.round(recordDuration*fps)),duration=frames/fps,buffer=pcm?.finish(duration)||null;pcm=null;
      const cup=await window.fhyCupSound?.finishRecording?.(duration);
      if(buffer&&cup){for(let j=0;j<buffer.numberOfChannels;j++){const out=buffer.getChannelData(j),src=cup.getChannelData(Math.min(j,cup.numberOfChannels-1)),ratio=cup.sampleRate/buffer.sampleRate;for(let i=0;i<out.length;i++){const x=i*ratio,k=Math.floor(x);if(k<src.length)out[i]=Math.max(-1,Math.min(1,out[i]+src[k]*(1-(x-k))+(src[k+1]||0)*(x-k)));}}}

      const info=await active.cfr.finish(frames,buffer||cup);info.renderFps=Math.min(fps,Math.round((active.rendered||1)/duration));
      holdCapture(info.blob,info);
    }catch(e){console.warn('Capture finalization',e);pcm?.cancel();pcm=null;await active.cfr.cancel();toast('Recording could not be finalized. Try again.');}
    finally{finalizing=false;hint.textContent=photoHint;}
  }
  function startRecording(now){
    if(!videoSupported()){toast('Open in Safari to record video.');return false;}
    const token={preparing:true,stopRequested:false};rec=token;aspect=host.clientWidth/host.clientHeight;
    updateRecording(true);timer.textContent='Preparing…';cue('start');prepare();
    (async()=>{
      try{
        const [editor,pm]=await Promise.all([editorPromise,pcmPromise]);
        if(rec!==token)return;
        if(!live()){rec=null;updateRecording(false);return;}
        const includeAudio=!!(audio&&audio.state==='running'&&audio.createScriptProcessor);
        const cfr=await editor.createCfrRecorder(output,includeAudio,desiredFps());
        if(rec!==token||!live()){await cfr?.cancel();if(rec===token){rec=null;updateRecording(false);}return;}
        if(!cfr){rec=null;if(startNativeRecording()&&token.stopRequested)stopRecording();return;}
        token.cfr=cfr;token.preparing=false;startTime=performance.now();lastFrame=-Infinity;
        if(includeAudio)pcm=pm.makePcmCapture(audio,()=>musicGain?[musicGain]:[]);
        window.fhyCupSound?.beginRecording?.(startTime);
        if(includeAudio&&!pcm)throw Error('Audio capture unavailable');
        cfr.frame(0);token.rendered=1;timer.textContent='0:00';
        if(token.stopRequested)stopRecording();
      }catch(e){console.warn('30 FPS setup',e);await token.cfr?.cancel();pcm?.cancel();pcm=null;if(rec===token){rec=null;if(startNativeRecording()&&token.stopRequested)stopRecording();}}
    })();return true;
  }
  function startNativeRecording(){
    try{
      stream=output.captureStream(targetFPS);const tracks=getAppStreams().map(s=>s.getAudioTracks()[0]).filter(Boolean);
      // Native fallback preserves one active app audio track (same behaviour as earlier versions).
      const track=tracks[0]?.clone();if(track)stream.addTrack(track);
      const formats=track?['video/mp4;codecs="avc1.42E01F,mp4a.40.2"','video/mp4;codecs="avc1.42001f,mp4a.40.2"','video/mp4;codecs="avc1,opus"','video/mp4','video/webm;codecs="vp8,opus"','video/webm']:['video/mp4;codecs="avc1.42001f"','video/mp4','video/webm;codecs="vp8"','video/webm'];
      let chosen;for(const type of formats){if(MediaRecorder.isTypeSupported&&!MediaRecorder.isTypeSupported(type))continue;try{const r=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:4800000,audioBitsPerSecond:128000});r.start();chosen=r;break}catch{}}
      if(!chosen)throw Error('Recorder unsupported');
      const recordingStream=stream;let finished=false;rec=chosen;parts=[];startTime=performance.now();lastFrame=-Infinity;recordDuration=0;
      chosen.ondataavailable=e=>{if(!finished&&e.data?.size)parts.push(e.data)};
      chosen.onerror=()=>{if(rec===chosen)stopRecording(true)};
      chosen.onstop=async()=>{
       if(finished)return;finished=true;clearTimeout(finishTimer);clearTimeout(stopTimer);
       if(rec===chosen){rec=null;updateRecording(false);}
       recordingStream.getTracks().forEach(t=>t.stop());stream=null;finalizing=true;queuedStop=false;
       const duration=recordDuration||Math.min(30,(performance.now()-startTime)/1000);
       const blob=new Blob(parts,{type:parts[0]?.type||chosen.mimeType});parts=[];
       try{const editor=await editorPromise;const info=await editor.finalizeVideo(blob,p=>{hint.textContent='Preparing MP4… '+Math.round(p*100)+'%'},duration);holdCapture(info.blob,info);}
       catch(e){console.warn('Native capture rejected',e);toast('Recording could not be verified. Please try again.');}
       finally{finalizing=false;hint.textContent=photoHint;}
      };updateRecording(true);return true;
    }catch(e){console.warn(e);stream?.getTracks().forEach(t=>t.stop());stream=null;rec=null;queuedStop=false;updateRecording(false);toast('Could not start video. Open in Safari.');return false;}
  }
  function takePhoto(){
    work=true;
    output.toBlob(blob=>{work=false;if(blob?.size){cue('photo');holdCapture(blob);}else toast('Could not take the photo.');},ios?'image/jpeg':'image/png',0.95);
  }
  function composite(ar,renderer){
    const box=host.getBoundingClientRect(),top=renderer.domElement;
    if(!box.width||!box.height||!top.width||!top.height)return false;
    const bg=ar.frameLock?ar.background:ar.video;
    // Wait until the paired camera buffer has a frame from this AR session.
    if(ar.frameLock?!ar.fhyHasCameraFrame:!bg?.videoWidth)return false;
    if(!bg||!(bg.width||bg.videoWidth)||!(bg.height||bg.videoHeight))return false;
    if(!rec){
      const video=pending==='video'||pending==='video-toggle';
      const factor=Math.min(2,1280/Math.max(box.width,box.height));
      const even=x=>Math.max(2,2*Math.round(x/2));
      const portrait=box.height>=box.width;
      const width=video?(portrait?720:1280):even(box.width*factor),height=video?(portrait?1280:720):even(box.height*factor);
      if(output.width!==width||output.height!==height){output.width=width;output.height=height;}
    }
    const sx=Math.min(output.width/box.width,output.height/box.height),sy=sx,ox=(output.width-box.width*sx)/2,oy=(output.height-box.height*sy)/2;
    function draw(source){
      const r=source.getBoundingClientRect();
      if(r.width>0&&r.height>0)ctx.drawImage(source,(r.left-box.left)*sx+ox,(r.top-box.top)*sy+oy,r.width*sx,r.height*sy);
    }
    ctx.fillStyle='#000';ctx.fillRect(0,0,output.width,output.height);
    if(renderer.cupOverlay?.active&&!renderer.cupOverlay.cameraCanvas.hidden){
      draw(renderer.cupOverlay.cameraCanvas);draw(renderer.cupOverlay.canvas);
    }else{draw(bg);draw(top);}
    return true;
  }
  host.addEventListener('click',()=>{if(live()){unlockAudio();reveal();}});
  // Safari may issue native selection/callout gestures on a long press even
  // when the parent has user-select:none. Own the gesture on the actual dock.
  let suppressClickUntil=0;
  const blockNative=e=>{if(e.cancelable)e.preventDefault();e.stopPropagation();};
  for(const type of ['contextmenu','selectstart','dragstart','dblclick']){
    dock.addEventListener(type,blockNative,{capture:true});
  }
  function gesture(e){
    blockNative(e);
    suppressClickUntil=performance.now()+900;
    const selection=window.getSelection?.();
    if(selection?.anchorNode&&dock.contains(selection.anchorNode))selection.removeAllRanges();
  }
  function toggleVideo(){
    if(!live()||finalizing||work||press)return;
    unlockAudio();clearTimeout(hideTimer);clearTimeout(toastTimer);
    if(rec){stopRecording();return;}
    if(!pending){pending='video-toggle';queuedStop=false;}
  }
  function markHeld(){
    if(!press||press.held||!live())return;
    press.held=true;
    if(videoSupported())pending='video';
    else toast('Open in Safari to record video.');
  }
  function beginShutter(id){
    if(!live()||press||pending||work||finalizing)return;
    unlockAudio();clearTimeout(hideTimer);clearTimeout(toastTimer);
    press={id,held:!!rec,started:performance.now()};
    if(!rec)holdTimer=setTimeout(markHeld,360);
  }
  function releaseShutter(id,cancelled=false){
    if(!press||press.id!==id)return;
    clearTimeout(holdTimer);
    // A busy frame can delay the hold timer; an elapsed long press must never
    // turn into a still photo just because pointerup arrived first.
    if(!cancelled&&performance.now()-press.started>=360)markHeld();
    const was=press;press=null;
    if(rec){stopRecording();return;}
    if(finalizing)return;
    if(cancelled){pending='';queuedStop=false;reveal();return;}
    if(!was.held)pending='photo';
    else if(pending==='video')queuedStop=true;
  }
  function bindCaptureButton(button,isShutter){
    // Touch events handle iOS directly, rather than waiting for a synthetic
    // click or depending on pointer capture during Safari's long-press gesture.
    let activeTouch=null;
    button.addEventListener('touchstart',e=>{
      gesture(e);
      if(activeTouch!==null||e.touches.length!==1)return;
      const t=e.changedTouches[0];if(!t)return;
      activeTouch=t.identifier;
      if(isShutter)beginShutter('t'+activeTouch);else toggleVideo();
    },{passive:false});
    button.addEventListener('touchmove',gesture,{passive:false});
    for(const type of ['touchend','touchcancel']){
      button.addEventListener(type,e=>{
        gesture(e);
        if(activeTouch===null)return;
        if(!Array.from(e.changedTouches).some(t=>t.identifier===activeTouch))return;
        const id=activeTouch;activeTouch=null;
        if(isShutter)releaseShutter('t'+id,type==='touchcancel');
      },{passive:false});
    }
    button.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'||e.button!==0)return;
      gesture(e);
      if(isShutter){
        beginShutter('p'+e.pointerId);
        try{button.setPointerCapture(e.pointerId);}catch{}
      }else toggleVideo();
    });
    if(isShutter){
      for(const type of ['pointerup','pointercancel','lostpointercapture']){
        button.addEventListener(type,e=>{
          if(e.pointerType==='touch')return;
          gesture(e);releaseShutter('p'+e.pointerId,type!=='pointerup');
        });
      }
    }
    button.addEventListener('click',e=>{
      blockNative(e);
      // Touch and mouse are already handled above. Only a genuine keyboard or
      // assistive-technology activation should fall back to click.
      if(performance.now()<suppressClickUntil||e.detail!==0)return;
      if(!isShutter){toggleVideo();return;}
      unlockAudio();
      if(rec){stopRecording();return;}
      if(live()&&!press&&!pending&&!work&&!finalizing)pending='photo';
    });
    // Explicit keyboard activation remains available after a touch interaction.
    button.addEventListener('keydown',e=>{
      if(e.key!=='Enter'&&e.key!==' ')return;
      blockNative(e);
      if(e.repeat)return;
      suppressClickUntil=performance.now()+900;
      if(!isShutter){toggleVideo();return;}
      unlockAudio();
      if(rec){stopRecording();return;}
      if(live()&&!press&&!pending&&!work&&!finalizing)pending='photo';
    });
  }
  bindCaptureButton(shutter,true);
  bindCaptureButton(videoButton,false);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return;clearTimeout(holdTimer);press=null;pending='';queuedStop=false;stopRecording(true);dock.hidden=true;
  });
  window.addEventListener('pagehide',()=>{stopRecording(true);});
  window.fhyCapture={
    bindAudio,
    get finalizing(){return finalizing;},
    frame(ar,renderer,now){
      const ready=!!(ar?.active&&ar.mode==='camera'&&(ar.frameLock?ar.fhyHasCameraFrame:ar.video?.videoWidth));
      const first=ready&&!cameraLive;cameraLive=ready;
      if(first&&!document.hidden)reveal();
      if(!live()){
        if(rec)stopRecording(true);
        cadence=[];lastRender=0;cameraRate=0;clearTimeout(holdTimer);press=null;pending='';queuedStop=false;dock.hidden=true;
        return;
      }
      const delta=now-lastRender;if(lastRender&&delta>0&&delta<1000){cadence.push(delta);if(cadence.length>60)cadence.shift();}lastRender=now;
      const measured=ar.video?.srcObject?.getVideoTracks?.()[0]?.getSettings?.().frameRate;
      if(Number.isFinite(measured)&&measured>0)cameraRate=measured;
      if(!pending&&!rec)return;
      if(rec?.preparing)return;
      if(rec&&(now-startTime>=30000||Math.abs(host.clientWidth/host.clientHeight-aspect)>.22)){stopRecording(true);return;}
      if(rec?.cfr&&!rec.cfr.needsFrame((now-startTime)/1000))return;
      if(rec&&!rec.cfr&&now-lastFrame<32)return;
      try {
        if(!composite(ar,renderer))return;
        if(pending==='photo'){pending='';takePhoto();}
        if(pending==='video-toggle'||pending==='video'){
          const allowed=pending==='video-toggle'||press?.held||queuedStop;
          const stopAfterStart=queuedStop;
          pending='';queuedStop=false;
          if(allowed&&startRecording(now)&&stopAfterStart)stopRecording();
        }
        if(rec&&!rec.preparing){
          lastFrame=now;
          if(rec.cfr){pcm?.sync();rec.cfr.frame(Math.max(0,(now-startTime)/1000));rec.rendered++;}

          const seconds=Math.floor((now-startTime)/1000);timer.textContent='0:'+String(seconds).padStart(2,'0');
        }
      }catch{pending='';if(rec)stopRecording(true);else toast('Could not capture AR.');}
    }
  };
})();

