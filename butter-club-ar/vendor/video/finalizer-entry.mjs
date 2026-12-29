// Butter Club video finalization: local processing only, no uploads.
// Mediabunny and AAC extension, pinned and vendored with source/license notices.
import { Input, MP4, WEBM, BlobSource, Output, BufferTarget, Mp4OutputFormat, Conversion, canEncodeAudio } from 'mediabunny';
let aacRegistered=false;
async function inspect(blob){
 const input=new Input({source:new BlobSource(blob),formats:[MP4,WEBM]});
 const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack();
 if(!video)throw Error('Recording contains no video track');
 return {input,video,audio,videoCodec:await video.getCodec(),audioCodec:audio?await audio.getCodec():null,width:await video.getDisplayWidth(),height:await video.getDisplayHeight(),duration:await input.computeDuration()};
}
export async function finalizeVideo(blob,onProgress){
 const info=await inspect(blob);
 if(info.duration<=.10||!info.width||!info.height)throw Error('Recording is incomplete');
 const input=info.input;
 try{
  if(info.audio&&info.audioCodec!=='aac'&&!(await canEncodeAudio('aac'))&&!aacRegistered){
   const ext=await import('./aac-entry.mjs');ext.setupAac();aacRegistered=true;
  }
  const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
  const options={input,output,video:{codec:'avc'},audio:{codec:'aac'},showWarnings:false};
  const conversion=await Conversion.init(options);
  // Never silently discard video or sound in order to call it an iPhone MP4.
  if(!conversion.isValid||conversion.discardedTracks.length)throw Error('H.264/AAC conversion unavailable');
  conversion.onProgress=onProgress||(()=>{});
  await conversion.execute();
  const result=new Blob([output.target.buffer],{type:'video/mp4'}),check=await inspect(result);
  const verified=check.videoCodec==='avc'&&(!info.audio||check.audioCodec==='aac')&&check.width===info.width&&check.height===info.height&&check.duration>.10&&Math.abs(check.duration-info.duration)<1;
  check.input.dispose?.();
  if(!verified)throw Error('MP4 codec or duration verification failed');
  return {blob:result,compatible:true,videoCodec:'H.264',audioCodec:info.audio?'AAC':null,width:check.width,height:check.height,duration:check.duration};
 } finally {input.dispose?.();}
}
export async function inspectRecording(blob){const i=await inspect(blob);i.input.dispose?.();return {width:i.width,height:i.height,duration:i.duration,videoCodec:i.videoCodec,audioCodec:i.audioCodec,compatible:i.videoCodec==='avc'&&(!i.audio||i.audioCodec==='aac')};}
