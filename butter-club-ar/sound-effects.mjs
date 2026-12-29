// Original local non-musical sound effects. No microphone or external audio.
export class ButterSounds {
 constructor(){this.ctx=null;this.bus=null;this.recording=null}
 unlock(){
  try{
   if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.bus=this.ctx.createGain();this.bus.gain.value=.68;this.bus.connect(this.ctx.destination);this.recording=this.ctx.createMediaStreamDestination();this.bus.connect(this.recording)}
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }catch{}
 }
 audioTrack(){try{return this.recording?.stream.getAudioTracks()[0]?.clone()||null}catch{return null}}
 play(kind){this.unlock();const c=this.ctx;if(!c||!this.bus)return;try{
   const now=c.currentTime;
   const osc=c.createOscillator(),g=c.createGain();osc.type='sine';osc.frequency.setValueAtTime(kind==='angry'?180:540,now);osc.frequency.exponentialRampToValueAtTime(kind==='angry'?68:170,now+.10);
   g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.58,now+.009);g.gain.exponentialRampToValueAtTime(.001,now+.14);osc.connect(g);g.connect(this.bus);osc.start(now);osc.stop(now+.16);
   // Two airy puffs when the character gets angry; tiny filtered click otherwise.
   const duration=kind==='angry'?.84:.12,buf=c.createBuffer(1,Math.round(c.sampleRate*duration),c.sampleRate),data=buf.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   const noise=c.createBufferSource(),filter=c.createBiquadFilter(),ng=c.createGain();noise.buffer=buf;filter.type='bandpass';filter.frequency.value=kind==='angry'?1650:2600;filter.Q.value=.7;
   ng.gain.setValueAtTime(.001,now);ng.gain.linearRampToValueAtTime(kind==='angry'?.55:.22,now+.016);ng.gain.exponentialRampToValueAtTime(.001,now+duration);
   if(kind==='angry'){ng.gain.linearRampToValueAtTime(.40,now+.39);ng.gain.exponentialRampToValueAtTime(.001,now+duration)}
   noise.connect(filter);filter.connect(ng);ng.connect(this.bus);noise.start(now);noise.stop(now+duration)
  }catch{}
 }
}
