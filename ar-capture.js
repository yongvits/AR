(() => {
  const home = document.documentElement;
  const host = document.getElementById('view');
  if (!host) return;
  const targetFPS=30, minRecordMs=500;
  const captureName=home.dataset?.captureName || 'Mushroom-AR';
  const layer = document.createElement('section');
  layer.className='fhy-capture'; layer.hidden=true; layer.setAttribute('aria-label','AR capture');
  layer.innerHTML='<p class="fhy-rec-time" hidden></p><div class="fhy-capture-dock" hidden><button class="fhy-shutter" type="button" aria-label="Tap for photo. Hold to record."><span></span></button><button class="fhy-video" type="button" aria-label="Start video recording"><i aria-hidden="true"></i><span>REC</span></button><button class="fhy-last" type="button" hidden>Last capture</button><p class="fhy-capture-hint">Tap for photo · Hold to record</p></div><div class="fhy-capture-result" hidden><button class="fhy-save" type="button">Save to Photos</button><button class="fhy-dismiss" type="button" aria-label="Close save prompt">×</button><span class="fhy-result-label" role="status" hidden></span></div>';
  document.body.append(layer);
  const $ = (s) => layer.querySelector(s);
  const dock=$('.fhy-capture-dock'),shutter=$('.fhy-shutter'),hint=$('.fhy-capture-hint'),timer=$('.fhy-rec-time');
  const result=$('.fhy-capture-result'),label=$('.fhy-result-label'),save=$('.fhy-save');
  const last=$('.fhy-last'),videoButton=$('.fhy-video');
  const ua=navigator.userAgent||'';
  const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const safari=ios||(/Safari/.test(ua)&&!/Chrome|Chromium|Edg|OPR/.test(ua));
  let audio=null, music=null, musicElement=null, musicDestination=null, cameraLive=false;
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
      gain.connect(musicDestination);
    }catch{}
  }
  function unlockAudio(){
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
  let hideTimer,holdTimer,press=null,pending='',work=false,file=null,rec=null,stream=null,parts=[],startTime=0,lastFrame=-Infinity,finalizing=false,aspect=0,toastTimer=0,stopTimer=0,finishTimer=0,queuedStop=false;

  const live=()=>cameraLive&&!document.hidden;
  const videoSupported=()=>typeof output.captureStream==='function'&&typeof MediaRecorder==='function';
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
    result.hidden=true;dock.hidden=true;
    saveNote('');
  }
  function showSave(){
    if(!file)return;
    const supported=typeof navigator.share==='function';
    const webm=file.type==='video/webm';
    save.hidden=!supported;
    save.textContent=ios&&!webm?'Save to Photos':'Share file';
    saveNote(supported&&(ios&&!webm||!ios)?'':supported?'This video format may not save to Photos.':'Open this page in Safari on iPhone to save to Photos.');
    layer.hidden=false;dock.hidden=true;result.hidden=false;
  }
  function holdCapture(blob){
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
  last.addEventListener('click',()=>{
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
  function stopRecording(force=false){
    if(!rec)return;
    if(!force){
      const remaining=minRecordMs-(performance.now()-startTime);
      if(remaining>0){clearTimeout(stopTimer);stopTimer=setTimeout(()=>stopRecording(true),remaining);return;}
    }
    clearTimeout(stopTimer);
    const active=rec;rec=null;finalizing=true;queuedStop=false;
    updateRecording(false);if(!document.hidden)cue('stop');
    // A broken encoder must not leave the capture UI stuck forever.
    finishTimer=setTimeout(()=>active.onstop(),3000);
    if(active.state!=='inactive'){try{active.stop();}catch{active.onstop();}}
  }
  function startRecording(now){
    if(!videoSupported()){toast('Open in Safari to record video.');return false;}
    const formats=withAudio=>safari
      ? ['video/mp4',withAudio?'video/mp4;codecs="avc1.42001f,mp4a.40.2"':'video/mp4;codecs="avc1.42001f"','']
      : [withAudio?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8','video/webm','video/mp4',''];
    try{
      stream=output.captureStream(targetFPS);
      if(!stream.getVideoTracks().some(t=>t.readyState!=='ended'))throw Error('No canvas video track');
      let chosen, track=null;
      try{
        // Record the synthetic cup sound without a microphone. Preserve the
        // legacy music path for other scenes, and fall back to silent video.
        window.fhyCupSound?.unlock();
        const cupTrack=window.fhyCupSound?.stream?.getAudioTracks()[0];
        if(cupTrack){track=cupTrack.clone();stream.addTrack(track);}
        else if(music&&musicElement&&!musicElement.paused&&!musicElement.muted&&audio?.state==='running'){
          track=musicDestination?.stream.getAudioTracks()[0]?.clone() || null;
          if(track){if(stream.addTrack)stream.addTrack(track);else{track.stop();track=null;}}
        }
      }catch{track?.stop();track=null;}
      const tryRecord=withAudio=>{
        for(const type of formats(withAudio)){
          if(type&&MediaRecorder.isTypeSupported&&!MediaRecorder.isTypeSupported(type))continue;
          try{
            const recorder=new MediaRecorder(stream,type?{mimeType:type}:undefined);
            recorder.start();return recorder;
          }catch{}
        }
        return null;
      };
      chosen=tryRecord(!!track);
      if(!chosen&&track){stream.removeTrack(track);track.stop();chosen=tryRecord(false);}
      if(!chosen)throw Error('Recorder not supported');
      const recordingStream=stream;
      let finished=false;
      rec=chosen;parts=[];startTime=now;lastFrame=now;aspect=host.clientWidth/host.clientHeight;
      chosen.ondataavailable=e=>{if(!finished&&e.data?.size)parts.push(e.data);};
      chosen.onerror=()=>{if(rec===chosen)stopRecording(true);};
      chosen.onstop=()=>{
        if(finished)return;
        finished=true;clearTimeout(finishTimer);clearTimeout(stopTimer);
        if(rec===chosen){rec=null;updateRecording(false);}
        recordingStream.getTracks().forEach(t=>t.stop());stream=null;finalizing=false;queuedStop=false;
        const mime=parts.find(b=>/^video\//i.test(b.type))?.type||chosen.mimeType||(safari?'video/mp4':'video/webm');
        const blob=new Blob(parts,{type:mime});parts=[];
        if(blob.size>0)holdCapture(blob);else toast('No video was recorded. Tap REC and try again.');
      };
      updateRecording(true);cue('start');return true;
    }catch{
      stream?.getTracks().forEach(t=>t.stop());stream=null;rec=null;queuedStop=false;
      toast('Could not start video. Try opening this link in Safari.');
      return false;
    }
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
      const factor=Math.min(2,1280/Math.max(box.width,box.height));
      const even=x=>Math.max(2,2*Math.round(x/2));
      const width=even(box.width*factor),height=even(box.height*factor);
      if(output.width!==width||output.height!==height){output.width=width;output.height=height;}
    }
    const sx=output.width/box.width,sy=output.height/box.height;
    function draw(source){
      const r=source.getBoundingClientRect();
      if(r.width>0&&r.height>0)ctx.drawImage(source,(r.left-box.left)*sx,(r.top-box.top)*sy,r.width*sx,r.height*sy);
    }
    ctx.fillStyle='#000';ctx.fillRect(0,0,output.width,output.height);
    if(renderer.cupOverlay?.active&&!renderer.cupOverlay.cameraCanvas.hidden){
      draw(renderer.cupOverlay.cameraCanvas);draw(renderer.cupOverlay.canvas);
    }else{if(!renderer.software)draw(bg);draw(top);}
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
    frame(ar,renderer,now){
      const ready=!!(ar?.active&&ar.mode==='camera'&&(ar.frameLock?ar.fhyHasCameraFrame:ar.video?.videoWidth));
      const first=ready&&!cameraLive;cameraLive=ready;
      if(first&&!document.hidden)reveal();
      if(!live()){
        if(rec)stopRecording(true);
        clearTimeout(holdTimer);press=null;pending='';queuedStop=false;dock.hidden=true;
        return;
      }
      if(!pending&&!rec)return;
      if(rec&&(now-startTime>=30000||Math.abs(host.clientWidth/host.clientHeight-aspect)>.22)){stopRecording(true);return;}
      if(rec&&now-lastFrame<32)return;
      try {
        if(!composite(ar,renderer))return;
        if(pending==='photo'){pending='';takePhoto();}
        if(pending==='video-toggle'||pending==='video'){
          const allowed=pending==='video-toggle'||press?.held||queuedStop;
          const stopAfterStart=queuedStop;
          pending='';queuedStop=false;
          if(allowed&&startRecording(now)&&stopAfterStart)stopRecording();
        }
        if(rec){
          lastFrame=now; // captureStream(30) sends painted frames without optional requestFrame().

          const seconds=Math.floor((now-startTime)/1000);timer.textContent='0:'+String(seconds).padStart(2,'0');
        }
      }catch{pending='';if(rec)stopRecording(true);else toast('Could not capture AR.');}
    }
  };
})();

