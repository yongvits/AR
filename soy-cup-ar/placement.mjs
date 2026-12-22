// The detector fits the connected hat/head, while the complete artwork includes
// the wordmark below. Use the calibrated center of the entire printed logo,
// not a screen-fixed offset or a floating point above the cup.
export function placeCupLogo(pose,w,h) {
  const scale=Math.min(pose.w*.75,(w-10)/1.65,(h-24)/(1.65*356/252));
  const a=pose.ang||0,c=Math.cos(a),s=Math.sin(a);
  const dx=pose.w*.04,dy=pose.h*.15;
  return {x:pose.x+c*dx-s*dy,y:pose.y+s*dx+c*dy,scale,needsRoom:false};
}
