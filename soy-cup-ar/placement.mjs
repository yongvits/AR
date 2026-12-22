// The tracker bounds the connected cap/head artwork, excluding the wordmark.
// Estimate the cup rim along the image target's local up axis. Keep the approved
// logo scale; never pull the mascot back onto the cup just to fit the viewport.
export function placeCupLogo(pose,w,h) {
  const scale=Math.min(pose.w*.75,(w-10)/1.65,(h-24)/(1.65*356/252));
  const ang=pose.ang||0;
  const halfHeight=scale*(1.65*356/252)/2;
  const halfWidth=scale*1.65/2;
  const lift=pose.h*1.32+halfHeight+scale*.14;
  const desiredX=pose.x+Math.sin(ang)*lift;
  const desiredY=pose.y-Math.cos(ang)*lift;
  const extentX=Math.abs(Math.cos(ang))*halfWidth+Math.abs(Math.sin(ang))*halfHeight;
  const extentY=Math.abs(Math.sin(ang))*halfWidth+Math.abs(Math.cos(ang))*halfHeight;
  const needsRoom=desiredY-extentY<12||desiredX-extentX<8||desiredX+extentX>w-8;
  // When a close-up has no room above the rim, show the mascot at the nearest
  // visible point at the approved size, rather than making it vanish. Framing
  // the entire cup with space above it restores the exact elevated anchor.
  const fit=(v,half,size,pad)=>half*2+pad*2>size?size/2:Math.max(half+pad,Math.min(size-half-pad,v));
  return {x:fit(desiredX,extentX,w,8),y:fit(desiredY,extentY,h,12),scale,needsRoom};
}
