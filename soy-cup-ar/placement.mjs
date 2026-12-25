// The original source coordinates are calibrated in target pixels.
 // Track horizontal and vertical scaling separately, including affine shear.
export function placeCupLogo(pose,w,h) {
 const refW=pose.w*640/433,refH=pose.h*904/555;
 const fit=Math.min(1,(w-10)/refW,(h-24)/refH);
 const scale=refW*fit/1.65,aspect=refH/refW/(356/252);
 const a=pose.ang||0,c=Math.cos(a),s=Math.sin(a),shear=pose.shear||0;
 const dy=pose.h*(81.5/555),dx=pose.w*(-.5/433)+shear*dy;
 return {x:pose.x+c*dx-s*dy,y:pose.y+s*dx+c*dy,scale,aspect,shear,needsRoom:false};
}
