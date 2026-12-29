// Captures only the application's already-authorized music/effect streams.
// No microphone, no device/tab audio and no uploads.
export function makePcmCapture(context, getStreams) {
 if(!context || context.state!=='running' || !context.createScriptProcessor)return null;
 const rate=context.sampleRate, node=context.createScriptProcessor(2048,2,2),
 silent=context.createGain();silent.gain.value=0;node.connect(silent);silent.connect(context.destination);
 const attached=new Map(),blocks=[],epoch=context.currentTime;let stopped=false;
 function sync(){
  for(const source of getStreams()){
   if(!source||attached.has(source))continue;
   try{source.connect(node);attached.set(source,source);}catch(e){console.warn('Audio source',e)}
  }
 }
 node.onaudioprocess=e=>{
  if(stopped)return;const b=e.inputBuffer,
   // PlaybackTime is on the audio clock; compensate one processing block.
   at=Math.round((e.playbackTime-epoch)*rate)-b.length;
  if(at<rate*35)blocks.push({at,channels:Array.from({length:Math.min(2,b.numberOfChannels)},(_,i)=>new Float32Array(b.getChannelData(i)))});
 };
 function close(){if(stopped)return;stopped=true;node.onaudioprocess=null;for(const source of attached.values())try{source.disconnect(node)}catch{};node.disconnect();silent.disconnect();}
 sync();return {sync,finish(seconds){close();const length=Math.max(1,Math.round(seconds*rate)),result=context.createBuffer(2,length,rate);
  for(const block of blocks)for(let j=0;j<2;j++){const a=block.channels[Math.min(j,block.channels.length-1)];if(!a)continue;const begin=Math.max(0,-block.at),dst=Math.max(0,block.at),n=Math.min(a.length-begin,length-dst);if(n>0)result.getChannelData(j).set(a.subarray(begin,begin+n),dst);}
  return result;
 },cancel:close};
}
