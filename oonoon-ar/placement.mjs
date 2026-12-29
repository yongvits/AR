import {matrix,multiply,project} from './projective.mjs?v=1.31';
// Map the approved artwork's local coordinates to the calibrated printed logo.
// Never shrink a close-up logo just because its edge leaves the viewport.
export function placeCupLogo(pose,w,h) {
 const M=matrix(pose),rw=640/433,rh=904/555,dx=-.5/433,dy=81.5/555;
 const projective=multiply(M,[rw/252,0,dx-rw/2,0,rh/356,dy-rh/2,0,0,1]);
 const center=project(projective,126,178),left=project(projective,0,178),right=project(projective,252,178),top=project(projective,126,0),bottom=project(projective,126,356);
 const fw=Math.hypot(right.x-left.x,right.y-left.y),fh=Math.hypot(bottom.x-top.x,bottom.y-top.y);
 return {x:center.x,y:center.y,scale:fw/1.65,aspect:fh/fw/(356/252),shear:pose.shear||0,projective,needsRoom:false};
}
