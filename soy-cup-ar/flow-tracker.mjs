import {detect,refineTracked} from './tracker.mjs?v=1.32';
import {matrix,project,inverse,decompose,flowMatrix,sane} from './projective.mjs?v=1.31';
import {smooth} from './motion.mjs?v=1.21';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const keys=['x','y','w','h','ang','shear','px','py'];
const valid=p=>p&&keys.every(k=>Number.isFinite(p[k]))&&p.w>0&&p.h>0;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function gray(data,w,h){
 const a=new Uint8Array(w*h);for(let i=0,j=0;i<a.length;i++,j+=4)a[i]=(77*data[j]+150*data[j+1]+29*data[j+2])>>8;return a;
}
const offsets=[-3,-1,0,1,3];
export function pickPoints(g,w,h,p,accept=null){
 const M=matrix(p),corners=[[-.58,-.57],[.58,-.57],[-.68,.83],[.68,.83]].map(([u,v])=>project(M,u,v));
 const list=[],x0=Math.max(5,Math.floor(Math.min(...corners.map(q=>q.x)))),x1=Math.min(w-6,Math.ceil(Math.max(...corners.map(q=>q.x)))),y0=Math.max(5,Math.floor(Math.min(...corners.map(q=>q.y)))),y1=Math.min(h-6,Math.ceil(Math.max(...corners.map(q=>q.y))));

 for(let y=y0;y<=y1;y+=3)for(let x=x0;x<=x1;x+=3){
  if(accept&&!accept(x,y))continue;
  const q=inverse(M,x,y);if(!q||q.v<-.55||q.v>.82||Math.abs(q.u)>(q.v>.49?.68:.54))continue;
  let xx=0,yy=0,xy=0;
  for(const dy of [-2,0,2])for(const dx of [-2,0,2]){
   const k=(y+dy)*w+x+dx,gx=g[k+1]-g[k-1],gy=g[k+w]-g[k-w];
   xx+=gx*gx;yy+=gy*gy;xy+=gx*gy;
  }
  const score=.5*(xx+yy-Math.hypot(xx-yy,2*xy));if(score>85)list.push({x,y,score});
 }
 list.sort((a,b)=>b.score-a.score);
 const points=[],sep=Math.max(5.5,p.w*.085);
 for(const k of list){if(points.every(q=>distance(k,q)>=sep)){points.push(k);if(points.length>=20)break;}}
 return points;
}
export function matchPoint(a,b,w,h,p,vx,vy,r=5){
 const x=Math.round(p.x),y=Math.round(p.y);
 if(x<4||x>=w-4||y<4||y>=h-4)return null;
 const vals=[];let mean=0,ss=0;
 for(const dy of offsets)for(const dx of offsets){const z=a[(y+dy)*w+x+dx];vals.push(z);mean+=z;ss+=z*z;}
 mean/=25;if(ss/25-mean*mean<90)return null;
 function cost(cx,cy){
  if(cx<3||cy<3||cx>=w-3||cy>=h-3)return Infinity;
  let sum=0,i=0,err=0;for(const dy of offsets)for(const dx of offsets)sum+=b[(cy+dy)*w+cx+dx];const avg=sum/25;
  for(const dy of offsets)for(const dx of offsets)err+=Math.abs((vals[i++]-mean)-(b[(cy+dy)*w+cx+dx]-avg));
  return err/25;
 }
 const ex=Math.round(x+vx),ey=Math.round(y+vy);let best=Infinity,bx=ex,by=ey;
 for(let cy=ey-r;cy<=ey+r;cy++)for(let cx=ex-r;cx<=ex+r;cx++){
  const z=cost(cx,cy);if(z<best){best=z;bx=cx;by=cy;}
 }
 if(best>17||Math.abs(bx-ex)===r||Math.abs(by-ey)===r)return null;
 function sub(l,c,r){const d=l-2*c+r;return Number.isFinite(d)&&d>.01?clamp(.5*(l-r)/d,-.5,.5):0;}
 return {x:p.x,y:p.y,u:bx+sub(cost(bx-1,by),best,cost(bx+1,by))+(p.x-x),
   v:by+sub(cost(bx,by-1),best,cost(bx,by+1))+(p.y-y),cost:best};
}
function fromPair(p,q){
 const dx=q.x-p.x,dy=q.y-p.y,du=q.u-p.u,dv=q.v-p.v,d=dx*dx+dy*dy;if(d<81)return null;
 const a=(du*dx+dv*dy)/d,b=(dv*dx-du*dy)/d;const s=Math.hypot(a,b);
 if(s<.84||s>1.19||Math.abs(Math.atan2(b,a))>.24)return null;
 return {a,b,tx:p.u-a*p.x+b*p.y,ty:p.v-b*p.x-a*p.y};
}
export const map=(m,x,y)=>({x:m.a*x-m.b*y+m.tx,y:m.b*x+m.a*y+m.ty});
export function fit(matches){
 let best=[],err=Infinity;
 for(let i=0;i<matches.length;i++)for(let j=i+1;j<matches.length;j++){
  const m=fromPair(matches[i],matches[j]);if(!m)continue;
  const inliers=[];let e=0;for(const p of matches){const q=map(m,p.x,p.y),d=Math.hypot(q.x-p.u,q.y-p.v);if(d<1.65){inliers.push(p);e+=d;}}
  if(inliers.length>best.length||(inliers.length===best.length&&e<err)){best=inliers;err=e;}
 }
 if(best.length<5||best.length<matches.length*.48)return null;
 let x=0,y=0,u=0,v=0;
 for(const p of best){x+=p.x;y+=p.y;u+=p.u;v+=p.v;}
 x/=best.length;y/=best.length;u/=best.length;v/=best.length;
 let aa=0,bb=0,d=0;
 for(const p of best){const dx=p.x-x,dy=p.y-y,du=p.u-u,dv=p.v-v;aa+=dx*du+dy*dv;bb+=dx*dv-dy*du;d+=dx*dx+dy*dy;}
 if(d<50)return null;const a=aa/d,b=bb/d,s=Math.hypot(a,b);
 if(s<.84||s>1.19||Math.abs(Math.atan2(b,a))>.24)return null;
 return {a,b,tx:u-a*x+b*y,ty:v-b*x-a*y,points:best.map(p=>({x:p.u,y:p.v})),inliers:best.length};
}
export function makeCupFrameTracker(template){
 let prev=null,points=[],pose=null,shown=null,candidate=null,serial=0,lastColor=-Infinity,lastCoarse=-Infinity,lastSeen=-Infinity,lastVerified=-Infinity,start=0,vx=0,vy=0,width=0,height=0,quality=0;
 function reset(){prev=pose=shown=candidate=null;points=[];serial=0;lastColor=lastCoarse=lastSeen=lastVerified=-Infinity;vx=vy=quality=0;width=height=0;}
 function setPose(p,g,w,h,now){pose={...p};shown={...p};prev=g;points=pickPoints(g,w,h,p);vx=vy=0;lastVerified=lastSeen=start=now;candidate=null;}
 function process(data,w,h,now){
  if(width!==w||height!==h){reset();width=w;height=h;}
  const g=gray(data,w,h);serial++;
  if(pose&&now-lastSeen>640){pose=shown=null;points=[];prev=null;candidate=null;}
  let flowed=false;
  if(pose&&prev&&points.length>=5&&now-lastVerified<650){
   const matches=points.map(p=>matchPoint(prev,g,w,h,p,clamp(vx,-8,8),clamp(vy,-8,8))).filter(Boolean);
   const tf=matches.length>=5?fit(matches):null;
   if(tf){
    const next=decompose(flowMatrix(matches,tf,pose));
    if(sane(next)){vx=next.x-pose.x;vy=next.y-pose.y;pose={...pose,...next};}
    else {const center=map(tf,pose.x,pose.y),s=Math.hypot(tf.a,tf.b);vx=center.x-pose.x;vy=center.y-pose.y;pose={...pose,x:center.x,y:center.y,w:pose.w*s,h:pose.h*s,ang:clamp(pose.ang+Math.atan2(tf.b,tf.a),-.9,.9)};}
    points=tf.points;quality=tf.inliers;flowed=true;lastSeen=now;
   }
  }
  // Periodic logo recognition corrects optical-flow drift, and immediately
  // recovers when too many feature points are obscured by glare.
  if(!flowed||now-lastColor>=100){
   lastColor=now;
   const prior=pose&&now-lastVerified<750?refineTracked(data,w,h,template,pose):null;
   let c=prior;
   if((!prior||prior.score<.79||(prior.coverage>.91&&now-lastCoarse>450)) && now-lastCoarse>=180){
    lastCoarse=now;const fresh=detect(data,w,h,template);
    if(fresh&&(!prior||(fresh.score>prior.score+.009&&fresh.coverage>.90)))c=fresh;
   }
   if(valid(c)){
    if(!pose){
     if(candidate&&now-candidate.at<1600&&distance(c,candidate.pose)<Math.max(12,c.w*.34))setPose(c,g,w,h,now);
     else candidate={pose:c,at:now};
    }else if(!flowed){
     // Color-only fallback must agree with the last good anchor (or twice
     // confirm a substantially different position).
     if(distance(c,pose)<Math.max(18,c.w*.55) || (candidate&&now-candidate.at<1600&&distance(c,candidate.pose)<Math.max(12,c.w*.34))){
      const old=pose;pose={...c};
      vx=clamp(pose.x-old.x,-8,8);vy=clamp(pose.y-old.y,-8,8);points=pickPoints(g,w,h,pose);lastSeen=lastVerified=now;candidate=null;quality=0;
     }else candidate={pose:c,at:now};
    }else if(distance(c,pose)<Math.max(12,c.w*.28)){
     const d=distance(c,pose),mix=c.score>.86?.58:d>4?.35:.16;
     for(const k of ['x','y'])pose[k]+=(c[k]-pose[k])*mix;
     for(const k of ['w','h','shear','px','py'])pose[k]+=(c[k]-pose[k])*(c.score>.80?.76:mix);
     if(Math.abs(c.ang-pose.ang)>.028)pose.ang+=(c.ang-pose.ang)*(c.score>.80?.54:.12);
     pose.maskMode=c.maskMode||0;lastVerified=now;
    }
   }
  }
  if(pose&&(flowed||lastSeen===now)){
   if(points.length<10||serial%9===0||!flowed)points=pickPoints(g,w,h,pose);
   if(!shown)shown={...pose};
   // Subpixel quiet zone only; no temporal delay while the image moves.
   if(distance(shown,pose)>.35){shown.x=pose.x;shown.y=pose.y;}
   if(Math.abs(shown.w-pose.w)>.45)shown.w=pose.w;
   if(Math.abs(shown.h-pose.h)>.45)shown.h=pose.h;
   if(Math.abs(shown.ang-pose.ang)>.006)shown.ang=pose.ang;
   for(const k of ['shear','px','py'])if(Math.abs(shown[k]-pose[k])>.004)shown[k]=pose[k];
  }else if(!flowed)points=[];
  prev=g;
  return sample(now);
 }
 function sample(now){
  if(!shown||now-lastSeen>=640)return null;
  const age=now-lastSeen;return {...shown,opacity:1-smooth(290,635,age),locked:age<290,t:(now-start)/1000,quality};
 }
 return {process,sample,reset};
}
