import {homography,projectPoint} from './tracker-math.js?v=1.3';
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
 const xy=localCorners.map(q=>({x:bx+(q.x-ART_W/2)*scale,y:by+(q.y-ART_H)*scale}));
 let out=xy.map(q=>map(q.x,q.y));
 const z=xy.map(q=>H[6]*q.x+H[7]*q.y+H[8]);const base=H[6]*bx+H[7]*by+H[8];
 // A far-out extrapolation on a curved cup should use the surface's local
 // tangent rather than projecting through a vanishing point.
 if(z.some(v=>!Number.isFinite(v)||v/base<.36||v/base>2.8)){
   const o=map(bx,by),px=map(bx+10,by),py=map(bx,by+10);
   out=xy.map(q=>({x:o.x+(px.x-o.x)*(q.x-bx)/10+(py.x-o.x)*(q.y-by)/10,y:o.y+(px.y-o.y)*(q.x-bx)/10+(py.y-o.y)*(q.y-by)/10}));
 }
 if(out.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y)))return null;
 return out;
}
export function cssQuad(quad){
 const H=homography(localCorners,quad);if(!H)return null;
 const [a,b,c,d,e,f,g,h,i]=H;
 return 'matrix3d('+[a,d,0,g,b,e,0,h,0,0,1,0,c,f,0,i].join(',')+')';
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
