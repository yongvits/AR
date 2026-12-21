// The tracker bounds the connected cap/head artwork, excluding the wordmark.
// Estimate the cup rim along the image target's local up axis. Keep the approved
// logo scale; never pull the mascot back onto the cup just to fit the viewport.
export function placeCupLogo(pose,w,h) {
  const scale=Math.min(pose.w*.75,(w-10)/1.65,(h-24)/(1.65*356/252));
  const ang=pose.ang||0;
  const halfHeight=scale*(1.65*356/252)/2;
  const halfWidth=scale*1.65/2;
  const lift=pose.h*1.32+halfHeight+scale*.14;
  const x=pose.x+Math.sin(ang)*lift;
  const y=pose.y-Math.cos(ang)*lift;
  const extentX=Math.abs(Math.cos(ang))*halfWidth+Math.abs(Math.sin(ang))*halfHeight;
  const extentY=Math.abs(Math.sin(ang))*halfWidth+Math.abs(Math.cos(ang))*halfHeight;
  return {x,y,scale,needsRoom:y-extentY<12||x-extentX<8||x+extentX>w-8};
}
