// Original local toy sound effects, not music; no microphone or external media.
export class ButterSounds {
 constructor(){this.ctx=null;this.bus=null;this.recording=null}
 unlock(){
  try{
   if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.bus=this.ctx.createGain();this.bus.gain.value=.72;this.bus.connect(this.ctx.destination);this.recording=this.ctx.createMediaStreamDestination();this.bus.connect(this.recording)}
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }catch{}
 }
 audioTrack(){try{return this.recording?.stream.getAudioTracks()[0]?.clone()||null}catch{return null}}
 tone(t,d,f0,f1,peak=.5,type='sine'){
  const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;
  o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(35,f1),t+d*.76);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+Math.min(.015,d*.22));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);g.connect(this.bus);o.start(t);o.stop(t+d+.01);
 }
 puff(t,d,frequency,gain=.24,type='bandpass'){
  const c=this.ctx,buf=c.createBuffer(1,Math.round(c.sampleRate*d),c.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const n=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain();n.buffer=buf;filter.type=type;filter.frequency.value=frequency;filter.Q.value=.65;
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+Math.min(.03,d*.2));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  n.connect(filter);filter.connect(g);g.connect(this.bus);n.start(t);n.stop(t+d+.01)
 }
 beginRecording(start){this.take={start,events:[]}}
 async finishRecording(duration){
  const take=this.take;this.take=null;
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Offline||!take)return null;
  const rate=48000,ctx=new Offline(1,Math.max(1,Math.round(duration*rate)),rate),fx=new ButterSounds();
  fx.ctx=ctx;fx.bus=ctx.createGain();fx.bus.gain.value=.72;fx.bus.connect(ctx.destination);
  for(const event of take.events)if(event.time<duration)fx.playAt(event.kind,Math.max(0,event.time));
  return ctx.startRendering();
 }
 play(kind){this.unlock();if(!this.ctx||!this.bus)return;
  if(this.take)this.take.events.push({kind,time:(performance.now()-this.take.start)/1000});
  this.playAt(kind,this.ctx.currentTime);
 }
 playAt(kind,now){try{
  if(kind==='toss'){
   // Elastic "boing": bounce up, then a pitch slide down, with a soft pop.
   this.tone(now,.16,220,760,.46,'triangle');this.tone(now+.13,.23,750,170,.40);this.puff(now,.09,1800,.16);
  }else if(kind==='dance'){
   // Two distinct playful wooden clicks, no melody.
   this.tone(now,.105,480,170,.55,'triangle');this.puff(now,.08,1600,.18);
   this.tone(now+.14,.15,360,145,.49,'triangle');this.puff(now+.14,.09,2300,.20);
  }else if(kind==='heart'){
   // Soft glissando/sparkle with an airy shimmer.
   this.tone(now,.36,620,2100,.31);this.puff(now+.055,.36,5000,.15,'highpass');
  }else if(kind==='angry'){
   // Comical little grumble then two audible steam bursts.
   this.tone(now,.20,180,70,.35,'triangle');this.puff(now+.035,.48,1800,.65);this.puff(now+.37,.46,1450,.43);
  }else{this.tone(now,.13,520,150,.55);this.puff(now,.075,2400,.16);}
 }catch{}}
}
