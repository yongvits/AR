// The tracker bounds the connected cap/head, excluding the wordmark.
// On the reference cup the complete print is about 1.12x wider than that bound.
export function placeCupLogo(pose,w,h) {
  // Calibrated on the original cup photo, including the full wordmark.
  const scale=Math.min(pose.w*.75,(w-10)/1.65,(h-24)/(1.65*356/252));
  const y=Math.min(h-scale*1.19-10,Math.max(pose.y-pose.h*.40,scale*1.19+10));
  return {x:pose.x,y,scale};
}
