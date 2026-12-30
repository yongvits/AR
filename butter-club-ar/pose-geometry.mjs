// Rigid zero-thickness AR plane, using a locally calibrated camera projection.
// The tracker estimates a homography, but the artwork is a single planar
// object with orthonormal right/down vectors and ONE uniform physical scale.
export const ART_W=260,ART_H=320;
export const localCorners=[{x:0,y:0},{x:ART_W,y:0},{x:ART_W,y:ART_H},{x:0,y:ART_H}];
const dims=[[420,359],[393,480]],clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len=a=>Math.hypot(...a);
const mul=(a,s)=>a.map(x=>x*s),add=(a,b)=>a.map((x,i)=>x+b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=len(a);return l>1e-9?mul(a,1/l):null};
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function basis(a,b){
 const n=unit(cross(a,b));if(!n||n[2]<.02)return null;
 const aa=unit(a),bb=unit(b);if(!aa||!bb)return null;
 const u=unit(add(aa,cross(bb,n)));if(!u)return null;
 const v=unit(cross(n,u));return v?{u,v,n}:null;
}
function rollBasis(u,v){
 const a=(u[0]+v[1])/2,b=(u[1]-v[0])/2,r=Math.atan2(b,a);
 return {u:[Math.cos(r),Math.sin(r),0],v:[-Math.sin(r),Math.cos(r),0],n:[0,0,1]};
}
function constrain(p){
 let r=basis(p.u,p.v);if(!r)r=rollBasis(p.u,p.v);
 const front=rollBasis(r.u,r.v),tilt=Math.acos(clamp(r.n[2],-1,1)),maxTilt=52*Math.PI/180;
 if(tilt>maxTilt){const a=maxTilt/tilt;r=basis(mix(front.u,r.u,a),mix(front.v,r.v,a))||front;}
 // The whole texture, including the extended toss and the greeting, must
 // remain in front of the camera near plane, even when a cup is very close.
 const sx=p.scale/p.f,dx=ART_W/2+160,dy=ART_H+148;
 let d=sx*(Math.abs(r.u[2])*dx+Math.abs(r.v[2])*dy);
 if(d>.55){const a=.55/d;r=basis(mix(front.u,r.u,a),mix(front.v,r.v,a))||front;}
 return {...p,...r};
}
export function artPose(p,frame,rect){
 if(!p?.H||!frame?.w||!frame?.h||!dims[p.id])return null;
 // The headline now sits above the mascot. Anchor the combined layout
 // lower on the actual printed target (no viewport clamping or axis scaling).
 const H=p.H,[tw,th]=dims[p.id],bx=tw*(p.id===1?.421:.5),by=th*(p.id===0?.78:1.06);
 const artScale=Math.min(tw*.87/ART_W,th*1.06/ART_H);
 const cover=Math.max(rect.width/frame.w,rect.height/frame.h),ox=(rect.width-frame.w*cover)/2,oy=(rect.height-frame.h*cover)/2;
 const fc=Math.max(frame.w,frame.h)*.92,cx=frame.w/2,cy=frame.h/2,f=fc*cover;
 const z=H[6]*bx+H[7]*by+H[8];if(!Number.isFinite(z)||Math.abs(z)<1e-8)return null;
 const x=(H[0]*bx+H[1]*by+H[2])/z*cover+ox,y=(H[3]*bx+H[4]*by+H[5])/z*cover+oy;
 const d1=[(H[0]-cx*H[6])/fc,(H[3]-cy*H[6])/fc,H[6]].map(v=>v/z);
 const d2=[(H[1]-cx*H[7])/fc,(H[4]-cy*H[7])/fc,H[7]].map(v=>v/z);
 const r=basis(d1,d2)||rollBasis(d1,d2),scale=(len(d1)+len(d2))*.5*artScale*f;
 if(![x,y,scale,f].every(Number.isFinite)||scale<.001)return null;
 return constrain({x,y,scale,f,cx:cx*cover+ox,cy:cy*cover+oy,...r});
}
export function planePoint(p,x,y){
 const dx=x-ART_W/2,dy=y-ART_H,s=p.scale/p.f;
 const z=1+s*(p.u[2]*dx+p.v[2]*dy);
 return {x:(p.x+p.scale*(p.u[0]*dx+p.v[0]*dy)+p.cx*(z-1))/z,y:(p.y+p.scale*(p.u[1]*dx+p.v[1]*dy)+p.cy*(z-1))/z,w:z};
}
export function cssPlane(p){
 if(!p)return null;
 const s=p.scale/p.f,u=p.u,v=p.v,n=p.n;
 const gu=s*u[2],gv=s*v[2],gn=s*n[2];
 const a=p.scale*u[0]+p.cx*gu,b=p.scale*v[0]+p.cx*gv,d=p.scale*u[1]+p.cy*gu,e=p.scale*v[1]+p.cy*gv;
 const cx=p.x-a*ART_W/2-b*ART_H,cy=p.y-d*ART_W/2-e*ART_H,w=1-gu*ART_W/2-gv*ART_H;
 if(![a,b,d,e,cx,cy,w,gu,gv].every(Number.isFinite)||w<=0)return null;
 // CSS transforms the z=0 artwork plane with a true perspective divide.
 // Z is a mathematical axis, not an extrusion or visible thickness.
 return 'matrix3d('+[a,d,0,gu,b,e,0,gv,p.scale*n[0]+p.cx*gn,p.scale*n[1]+p.cy*gn,1,gn,cx,cy,0,w].join(',')+')';
}
export function smoothPose(current,target,dt){
 if(!current)return target;
 const motion=clamp((Math.hypot(target.x-current.x,target.y-current.y)+ART_W*Math.abs(target.scale-current.scale)-1.3)/Math.max(8,target.scale*ART_W*.045),0,1);
 const a=1-Math.exp(-Math.min(.1,Math.max(.001,dt))/(.05-.037*motion));
 const r=basis(mix(current.u,target.u,a),mix(current.v,target.v,a))||target;
 return constrain({...target,x:current.x+(target.x-current.x)*a,y:current.y+(target.y-current.y)*a,scale:Math.exp(Math.log(current.scale)+(Math.log(target.scale)-Math.log(current.scale))*a),u:r.u,v:r.v});
}
export function predictPose(current,previous,now,received,captured){
 if(!previous||!current||!(captured>previous.time)||captured-previous.time>180||now-received>120)return current;
 const dt=captured-previous.time,h=clamp(now-captured+8,0,55),old=previous.pose;if(!old)return current;
 let dx=(current.x-old.x)*h/dt,dy=(current.y-old.y)*h/dt;
 const n=Math.hypot(dx,dy),max=Math.max(3,current.scale*ART_W*.055);
 if(n>max){dx*=max/n;dy*=max/n}
 const change=clamp(Math.log(current.scale/old.scale)*h/dt,-.045,.045);
 // Velocity prediction is translation/scale only to avoid unstable tilt.
 return constrain({...current,x:current.x+dx,y:current.y+dy,scale:current.scale*Math.exp(change)});
}
