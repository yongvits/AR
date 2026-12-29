import {makeCupFrameTracker} from './flow-tracker.mjs?v=1.32';
// A single camera snapshot feeds both the visible background and the pose
// calculation. Cup tracking does not wait for another target's worker.
export function makeCupFrameSource(template,cameraCanvas){
 const cc=cameraCanvas.getContext('2d',{alpha:false}),sample=document.createElement('canvas'),sc=sample.getContext('2d',{willReadFrequently:true});
 const tracker=makeCupFrameTracker(template);
 let lastVideo=-1,lastRead=-Infinity,screenW=0,screenH=0,ww=0,hh=0;
 function reset(){tracker.reset();lastVideo=-1;lastRead=-Infinity;screenW=screenH=ww=hh=0;cameraCanvas.hidden=true;}
 function scaled(p,w,h){return p&&ww&&hh?{...p,x:p.x*w/ww,y:p.y*h/hh,w:p.w*w/ww,h:p.h*h/hh}:null;}
 function read(video,w,h,now){
  if(!video?.videoWidth||!video.videoHeight||video.readyState<2||!w||!h)return null;
  const old=tracker.sample(now);
  if(screenW!==w||screenH!==h){reset();screenW=w;screenH=h;}
  if(video.currentTime===lastVideo||(old?.opacity>0&&now-lastRead<14))return scaled(tracker.sample(now),w,h);
  lastVideo=video.currentTime;
  const vw=video.videoWidth,vh=video.videoHeight,cover=Math.max(w/vw,h/vh),sw=w/cover,sh=h/cover;
  const r=Math.min(devicePixelRatio||1,1.5,1080/Math.max(w,h));
  const cw=Math.max(1,Math.round(w*r)),ch=Math.max(1,Math.round(h*r));
  if(cameraCanvas.width!==cw||cameraCanvas.height!==ch){cameraCanvas.width=cw;cameraCanvas.height=ch;}
  cc.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,cw,ch);cameraCanvas.hidden=false;
  if(!old?.opacity&&now-lastRead<60)return scaled(tracker.sample(now),w,h);
  lastRead=now;
  const factor=420/Math.max(w,h);
  ww=Math.max(1,Math.round(w*factor));hh=Math.max(1,Math.round(h*factor));
  if(sample.width!==ww||sample.height!==hh){sample.width=ww;sample.height=hh;}
  sc.drawImage(cameraCanvas,0,0,ww,hh);
  return scaled(tracker.process(sc.getImageData(0,0,ww,hh).data,ww,hh,now),w,h);
 }
 return {read,reset};
}
