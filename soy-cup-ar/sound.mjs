// Short original, non-musical toy sound effects. No microphone, audio files,
// background music. Auto-start when permitted; Safari may require a gesture.
export function makeCupSound(host,{fixed=false}={}){
 let context=null,bus=null,record=null,active=!fixed,lastAngry=-Infinity,lastPop=-Infinity,pendingPop=false;
 function unlock(){
  if(!active)return;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   if(!context){
    context=new Audio();bus=context.createGain();bus.gain.value=.56;bus.connect(context.destination);
    record=context.createMediaStreamDestination?.()||null;if(record)bus.connect(record);
   }
   if(context.state==='suspended')context.resume().then(()=>{if(active&&pendingPop){pendingPop=false;play('pop');}}).catch(()=>{});
   else if(active&&pendingPop){pendingPop=false;play('pop');}
  }catch{}
 }
 // Safari may require a genuine gesture to resume Web Audio.
 document.addEventListener('pointerup',unlock,{passive:true,capture:true});
 document.addEventListener('click',unlock,{passive:true,capture:true});
 function tone(start,end,duration,volume,delay=0,type='sine'){
  const t=context.currentTime+delay,o=context.createOscillator(),g=context.createGain();
  o.type=type;o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g);g.connect(bus);o.start(t);o.stop(t+duration+.015);
 }
 function puff(){
  const len=Math.floor(context.sampleRate*.22),buffer=context.createBuffer(1,len,context.sampleRate),data=buffer.getChannelData(0);
  let z=0;for(let i=0;i<len;i++){z=.72*z+.28*(Math.random()*2-1);data[i]=z;}
  const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),t=context.currentTime;
  src.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(1500,t);filter.frequency.exponentialRampToValueAtTime(370,t+.22);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.21,t+.022);gain.gain.exponentialRampToValueAtTime(.0001,t+.23);
  src.connect(filter);filter.connect(gain);gain.connect(bus);src.start(t);
 }
 function play(kind){
  if(!active||document.hidden)return;
  if(!context||context.state!=='running'){if(kind==='pop')pendingPop=true;return;}
  const now=performance.now();
  try{
   if(kind==='angry'){if(now-lastAngry<2800)return;lastAngry=now;puff();tone(205,100,.16,.11,0,'triangle');}
   else if(kind==='smile'){tone(410,820,.13,.12,0,'sine');tone(560,960,.09,.055,.045,'sine');}
   else {if(now-lastPop<1200)return;lastPop=now;tone(320,670,.10,.15);tone(210,130,.07,.055);}
  }catch{}
 }
 function setActive(on){if(active===on)return;active=on;if(on){unlock();play('pop');}else pendingPop=false;}
 if(active){pendingPop=true;unlock();}
 return {setActive,play,unlock,get stream(){return active&&context?.state==='running'?record?.stream:null;}};
}
