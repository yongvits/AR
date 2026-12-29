// Original OONOON toy sound effects. No microphone or uploaded audio.
// Record only the events actually heard, and render them to the exact
// wall-clock recording duration for fixed-rate MP4 audio.
function tone(context,bus,t,start,end,duration,volume,delay=0,type='sine'){
 t+=delay;const o=context.createOscillator(),g=context.createGain();
 o.type=type;o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 o.connect(g);g.connect(bus);o.start(t);o.stop(t+duration+.015);
}
function puff(context,bus,t,seed){
 const len=Math.floor(context.sampleRate*.22),buffer=context.createBuffer(1,len,context.sampleRate),data=buffer.getChannelData(0);
 let z=0;for(let i=0;i<len;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;z=.72*z+.28*(seed/4294967296*2-1);data[i]=z;}
 const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
 src.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(1500,t);filter.frequency.exponentialRampToValueAtTime(370,t+.22);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.21,t+.022);gain.gain.exponentialRampToValueAtTime(.0001,t+.23);
 src.connect(filter);filter.connect(gain);gain.connect(bus);src.start(t);
}
function schedule(context,bus,t,kind,seed){
 if(kind==='angry'){puff(context,bus,t,seed);tone(context,bus,t,205,100,.16,.11,0,'triangle');}
 else if(kind==='smile'){tone(context,bus,t,410,820,.13,.12,0,'sine');tone(context,bus,t,560,960,.09,.055,.045,'sine');}
 else{tone(context,bus,t,320,670,.10,.15);tone(context,bus,t,210,130,.07,.055);}
}
export function makeCupSound(host,{fixed=false}={}){
 let context=null,bus=null,record=null,active=!fixed,lastAngry=-Infinity,lastPop=-Infinity,pendingPop=false,take=null;
 function unlock(){
  if(!active)return;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   if(!context){context=new Audio();bus=context.createGain();bus.gain.value=.56;bus.connect(context.destination);record=context.createMediaStreamDestination?.()||null;if(record)bus.connect(record);}
   if(context.state==='suspended')context.resume().then(()=>{if(active&&pendingPop){pendingPop=false;play('pop');}}).catch(()=>{});
   else if(active&&pendingPop){pendingPop=false;play('pop');}
  }catch{}
 }
 document.addEventListener('pointerup',unlock,{passive:true,capture:true});document.addEventListener('click',unlock,{passive:true,capture:true});
 function play(kind){
  if(!active||document.hidden)return;
  if(!context||context.state!=='running'){if(kind==='pop')pendingPop=true;return;}
  const now=performance.now();
  try{
   if(kind==='angry'){if(now-lastAngry<2800)return;lastAngry=now;}
   else if(kind!=='smile'){if(now-lastPop<1200)return;lastPop=now;}
   const seed=(Math.random()*4294967296)>>>0;schedule(context,bus,context.currentTime,kind,seed);
   if(take)take.events.push({kind,seed,time:Math.max(0,(now-take.start)/1000)});
  }catch{}
 }
 function setActive(on){if(active===on)return;active=on;if(on){unlock();play('pop');}else pendingPop=false;}
 function beginRecording(start){take={start,events:[]}}
 async function finishRecording(duration){
  const shot=take;take=null;if(!shot)return null;
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!Offline)return null;
  const rate=48000,c=new Offline(1,Math.max(1,Math.round(duration*rate)),rate),g=c.createGain();g.gain.value=.56;g.connect(c.destination);
  for(const e of shot.events)if(e.time<duration)schedule(c,g,e.time,e.kind,e.seed);
  return c.startRendering();
 }
 if(active){pendingPop=true;unlock();}
 return {setActive,play,unlock,beginRecording,finishRecording,get hasAudio(){return !!context;},audioTrack(){return active&&context?.state==='running'?record?.stream?.getAudioTracks()[0]?.clone():null;},get stream(){return active&&context?.state==='running'?record?.stream:null;}};
}
