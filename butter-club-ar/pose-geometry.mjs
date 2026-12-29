import {projectPoint} from './tracker-math.js?v=1.4';
export const ART_W=260,ART_H=320;
export const localCorners=[{x:0,y:0},{x:ART_W,y:0},{x:ART_W,y:ART_H},{x:0,y:ART_H}];
const dims=[[420,359],[393,480]];
export function artQuad(p,frame,rect){
 if(!p?.H||!frame?.w||!frame?.h)return null;
 const [tw,th]=dims[p.id],cover=Math.max(rect.width/frame.w,rect.height/frame.h),ox=(rect.width-frame.w*cover)/2,oy=(rect.height-frame.h*cover)/2;
 const scale=Math.min(tw*.87/ART_W,th*1.06/ART_H);
 // The foot is a fixed landmark on the printed logo. Never clamp the scale,
 // anchor or rotation to the screen; doing so breaks image tracking.
 const bx=tw*.5,by=th*.22,H=p.H;
 const map=(x,y)=>{const q=projectPoint(H,x,y);return {x:q.x*cover+ox,y:q.y*cover+oy}};
 // Estimate the closest similarity from the local projected tangent.
 // Uniform scale follows distance; roll follows the print, but perspective
 // squeeze/shear on the curved plastic never deforms the character.
 const o=map(bx,by),px0=map(bx-8,by),px1=map(bx+8,by),py0=map(bx,by-8),py1=map(bx,by+8);
 const ux={x:(px1.x-px0.x)*scale/16,y:(px1.y-px0.y)*scale/16};
 const uy={x:(py1.x-py0.x)*scale/16,y:(py1.y-py0.y)*scale/16};
 const a=(ux.x+uy.y)/2,b=(ux.y-uy.x)/2;
 if(![a,b,o.x,o.y].every(Number.isFinite)||Math.hypot(a,b)<.001)return null;
 return localCorners.map(q=>({x:o.x+a*(q.x-ART_W/2)-b*(q.y-ART_H),y:o.y+b*(q.x-ART_W/2)+a*(q.y-ART_H)}));
}
export function cssQuad(q){
 if(!q||q.length!==4)return null;
 // Fitting again after prediction/smoothing ensures no anisotropic scaling.
 const ux={x:(q[1].x-q[0].x+q[2].x-q[3].x)/(2*ART_W),y:(q[1].y-q[0].y+q[2].y-q[3].y)/(2*ART_W)};
 const uy={x:(q[3].x-q[0].x+q[2].x-q[1].x)/(2*ART_H),y:(q[3].y-q[0].y+q[2].y-q[1].y)/(2*ART_H)};
 const a=(ux.x+uy.y)/2,b=(ux.y-uy.x)/2;
 const ox=(q[2].x+q[3].x)/2,oy=(q[2].y+q[3].y)/2;
 const e=ox-a*ART_W/2+b*ART_H,f=oy-b*ART_W/2-a*ART_H;
 if(![a,b,e,f].every(Number.isFinite)||Math.hypot(a,b)<.001)return null;
 return 'matrix('+[a,b,-b,a,e,f].join(',')+')';
}
export function smoothQuad(current,target,dt,span){
 if(!current)return target.map(q=>({...q}));
 const distance=Math.sqrt(current.reduce((s,q,i)=>s+(target[i].x-q.x)**2+(target[i].y-q.y)**2,0)/4);
 const motion=Math.max(0,Math.min(1,(distance-1.3)/Math.max(8,span*.045)));
 const tau=.050-(.037*motion);
 const a=1-Math.exp(-Math.min(.1,Math.max(.001,dt))/tau);
 return current.map((q,i)=>({x:q.x+(target[i].x-q.x)*a,y:q.y+(target[i].y-q.y)*a}));
}

// Small, bounded prediction for the actual capture-to-display delay. It
// disappears when motion stops, and never predicts a lost target.
export function predictQuad(current,previous,now,received,captured){
 if(!previous||!current||!(captured>previous.time)||captured-previous.time>180||now-received>120)return current;
 const dt=captured-previous.time,span=Math.hypot(current[1].x-current[0].x,current[1].y-current[0].y);
 const horizon=Math.max(0,Math.min(55,now-captured+8));
 const max=Math.max(3,span*.055);
 return current.map((q,i)=>{let dx=(q.x-previous.quad[i].x)*horizon/dt,dy=(q.y-previous.quad[i].y)*horizon/dt;const n=Math.hypot(dx,dy);if(n<1.5)return q;if(n>max){dx*=max/n;dy*=max/n}return {x:q.x+dx,y:q.y+dy}});
}
