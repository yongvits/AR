// Local printed-logo tracking. Shape recognition only initializes / verifies
// this lock. Subsequent scale, roll and perspective are measured on real
// camera features, independent of the animation rendering or screen size.
(function(scope){
const J=scope.jsfeat,K=scope.MushroomTracker;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const proj=(H,x,y)=>{const z=H[6]*x+H[7]*y+H[8];return {x:(H[0]*x+H[1]*y+H[2])/z,y:(H[3]*x+H[4]*y+H[5])/z}};
function inverse(H){
 const [a,b,c,d,e,f,g,h,i]=H,det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);if(Math.abs(det)<1e-9)return null;
 return [e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d].map(v=>v/det);
}
const mul=(A,B)=>{let R=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)R.push(A[r*3]*B[c]+A[r*3+1]*B[c+3]+A[r*3+2]*B[c+6]);return R.map(v=>v/R[8])};
function gray(data,m,w,h){
 // Chroma contrast preserves yellow printing against green drinks.
 let g=m.data;
 for(let i=0,j=0;i<w*h;i++,j+=4){let r=data[j],gr=data[j+1],b=data[j+2];g[i]=clamp(Math.round(.72*(.299*r+.587*gr+.114*b)+.28*(128+1.6*(r-gr))),0,255)}
}
function points(m,H,id,tw,th,w,h,seed){
 const inv=inverse(H);if(!inv)return [];
 const region=seed&&scope.BUTTER_SHAPES?.find(t=>t.name===seed.name&&t.regional);
 const mascotRegion=id===1&&scope.BUTTER_SHAPES?.find(t=>t.mascotOnly&&t.part==='full'&&t.view===(region?.view||'front'));
 const inkRegion=mascotRegion||region;
 const limits=inkRegion?.norm|| (id===0?[.14,.29,.85,.91]:[.08,.06,.80,.95]);
 function onMascot(q){
   if(!mascotRegion)return true;
   const c=mascotRegion.norm,g=mascotRegion.grid,r=mascotRegion.valid;
   const ix=Math.floor((q.x/tw-c[0])/(c[2]-c[0])*24),iy=Math.floor((q.y/th-c[1])/(c[3]-c[1])*20);
   if(ix<0||ix>=24||iy<0||iy>=20||!r[iy*24+ix])return false;
   // One grid-cell tolerance for blur and glancing angles. Never seed
   // features in the masked-out text or unrelated drink/background.
   for(let yy=Math.max(0,iy-1);yy<=Math.min(19,iy+1);yy++)for(let xx=Math.max(0,ix-1);xx<=Math.min(23,ix+1);xx++)if(r[yy*24+xx]&&g[yy*24+xx]>.12)return true;
   return false;
 }
 const c=limits,cs=[[c[0],c[1]],[c[2],c[1]],[c[2],c[3]],[c[0],c[3]]].map(([x,y])=>proj(H,x*tw,y*th));
 let minX=Math.max(8,Math.floor(Math.min(...cs.map(p=>p.x)))),maxX=Math.min(w-9,Math.ceil(Math.max(...cs.map(p=>p.x))));
 let minY=Math.max(8,Math.floor(Math.min(...cs.map(p=>p.y)))),maxY=Math.min(h-9,Math.ceil(Math.max(...cs.map(p=>p.y))));
 const list=[],d=m.data,step=Math.max(2,Math.floor(Math.min(maxX-minX,maxY-minY)/65));
 for(let y=minY;y<=maxY;y+=step)for(let x=minX;x<=maxX;x+=step){
   let q=proj(inv,x,y);if(q.x<tw*c[0]||q.x>tw*c[2]||q.y<th*c[1]||q.y>th*c[3]||!onMascot(q))continue;
   let xx=0,yy=0,xy=0;
   for(let dy=-2;dy<=2;dy+=2)for(let dx=-2;dx<=2;dx+=2){const k=(y+dy)*w+x+dx,gx=d[k+1]-d[k-1],gy=d[k+w]-d[k-w];xx+=gx*gx;yy+=gy*gy;xy+=gx*gy;}
   const score=.5*(xx+yy-Math.hypot(xx-yy,2*xy));if(score>100)list.push({x,y,q,score});
 }
 list.sort((a,b)=>b.score-a.score);const result=[],sep=Math.max(6,Math.min(maxX-minX,maxY-minY)*.075),bins=new Uint8Array(16);
 for(const k of list){const ix=clamp(Math.floor(k.q.x/tw*4),0,3),iy=clamp(Math.floor(k.q.y/th*4),0,3),bin=iy*4+ix;
   if(bins[bin]>=6||result.some(p=>Math.hypot(p.x-k.x,p.y-k.y)<sep))continue;result.push(k);bins[bin]++;if(result.length>=44)break;
 }return result;
}
function simFit(before,after){
 let best=[],bestErr=Infinity;
 for(let i=0;i<before.length;i++)for(let j=i+1;j<before.length;j++){
   let x=before[j].x-before[i].x,y=before[j].y-before[i].y,u=after[j].x-after[i].x,v=after[j].y-after[i].y,D=x*x+y*y;if(D<144)continue;
   let a=(x*u+y*v)/D,b=(x*v-y*u)/D,s=Math.hypot(a,b);if(s<.65||s>1.55||Math.abs(Math.atan2(b,a))>.48)continue;
   let tx=after[i].x-a*before[i].x+b*before[i].y,ty=after[i].y-b*before[i].x-a*before[i].y,good=[],err=0;
   for(let k=0;k<before.length;k++){const q=before[k],p=after[k],e=Math.hypot(a*q.x-b*q.y+tx-p.x,b*q.x+a*q.y+ty-p.y);if(e<3.0){good.push(k);err+=e}}
   if(good.length>best.length||(good.length===best.length&&err<bestErr)){best=good;bestErr=err}
 }
 if(best.length<7||best.length<before.length*.55)return null;
 let x=0,y=0,u=0,v=0;for(const k of best){x+=before[k].x;y+=before[k].y;u+=after[k].x;v+=after[k].y}let n=best.length;x/=n;y/=n;u/=n;v/=n;
 let a=0,b=0,D=0;for(const k of best){let dx=before[k].x-x,dy=before[k].y-y,du=after[k].x-u,dv=after[k].y-v;a+=dx*du+dy*dv;b+=dx*dv-dy*du;D+=dx*dx+dy*dy;}if(D<100)return null;a/=D;b/=D;return {H:[a,-b,u-a*x+b*y,b,a,v-b*x-a*y,0,0,1],good:best,error:bestErr/n};
}
function sane(H,old,tw,th,w,h){
 if(!H?.every(Number.isFinite))return false;
 const sample=[[tw*.15,th*.2],[tw*.85,th*.2],[tw*.85,th*.9],[tw*.15,th*.9]],a=sample.map(q=>proj(old,...q)),b=sample.map(q=>proj(H,...q));
 if(b.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return false;
 const area=p=>Math.abs(p.reduce((s,z,i)=>{const n=p[(i+1)%4];return s+z.x*n.y-z.y*n.x},0))/2;
 let r=area(b)/Math.max(1,area(a));if(r<.47||r>2.2)return false;
 const da=Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x),db=Math.atan2(b[1].y-b[0].y,b[1].x-b[0].x);
 if(Math.abs(Math.atan2(Math.sin(db-da),Math.cos(db-da)))>.50)return false;
 const z=sample.map(q=>H[6]*q[0]+H[7]*q[1]+H[8]);if(Math.min(...z)/Math.max(...z)<.35)return false;
 const bcx=b.reduce((s,q)=>s+q.x,0)/4,bcy=b.reduce((s,q)=>s+q.y,0)/4;
 return bcx>-w*.15&&bcx<w*1.15&&bcy>-h*.15&&bcy<h*1.15;
}
class LocalPoseFlow{
 constructor(){this.reset()}
 reset(){this.pose=null;this.prev=null;this.pts=[];this.pair=null;this.w=0;this.h=0;this.frame=0}
 buffers(w,h){
  if(w===this.w&&h===this.h&&this.pair)return;
  this.reset();this.w=w;this.h=h;this.pair=[new J.pyramid_t(3),new J.pyramid_t(3)];for(const p of this.pair)p.allocate(w,h,J.U8_t|J.C1_t);this.matrix=new J.matrix_t(w,h,J.U8_t|J.C1_t);this.index=0;
 }
 pyr(data,w,h){this.buffers(w,h);gray(data,this.matrix,w,h);const p=this.pair[this.index];this.index=1-this.index;p.build(this.matrix,false);return p}
 seed(data,w,h,pose){const p=this.pyr(data,w,h);const [tw,th]=pose.id===0?[420,359]:[393,480];this.pts=points(this.matrix,pose.H,pose.id,tw,th,w,h,pose.seed);this.prev=p;this.pose=pose;this.frame=0;return this.pts.length;}
 step(data,w,h){
  if(!this.pose||!this.prev||w!==this.w||h!==this.h||this.pts.length<7)return null;
  const old=this.pose,[tw,th]=old.id===0?[420,359]:[393,480],p=this.pyr(data,w,h),n=this.pts.length,a=new Float32Array(n*2),b=new Float32Array(n*2),back=new Float32Array(n*2),ok=new Uint8Array(n),ok2=new Uint8Array(n);
  for(let i=0;i<n;i++){a[i*2]=this.pts[i].x;a[i*2+1]=this.pts[i].y}
  J.optical_flow_lk.track(this.prev,p,a,b,n,21,24,ok,.01,.001);J.optical_flow_lk.track(p,this.prev,b,back,n,21,24,ok2,.01,.001);
  const from=[],to=[],oldPts=[],newPts=[];
  for(let i=0;i<n;i++)if(ok[i]&&ok2[i]&&Math.hypot(a[i*2]-back[i*2],a[i*2+1]-back[i*2+1])<1.65&&b[i*2]>5&&b[i*2]<w-5&&b[i*2+1]>5&&b[i*2+1]<h-5){
   let q=this.pts[i];from.push(q.q);to.push({x:b[i*2],y:b[i*2+1]});oldPts.push({x:q.x,y:q.y});newPts.push({x:b[i*2],y:b[i*2+1],q:q.q});}
  this.prev=p;this.frame++;
  if(to.length<7){this.pts=[];return null}
  let result=K.estimate(from,to,tw,th,w,h);
  const projectiveOK=result&&sane(result.H,old.H,tw,th,w,h)&&result.inliers>=13&&result.coverage>.12;
  const sf=projectiveOK?null:simFit(oldPts,to);
  if(projectiveOK){
    this.pose={...old,H:result.H,inliers:result.inliers,confidence:result.confidence,mode:'LOCAL_PROJECTIVE'};
    this.pts=result.from.map((q,i)=>({x:result.to[i].x,y:result.to[i].y,q}));
  }else if(sf){
    const H=mul(sf.H,old.H);if(!sane(H,old.H,tw,th,w,h)){this.pts=[];return null}
    this.pose={...old,H,inliers:sf.good.length,confidence:Math.min(.94,sf.good.length/30),mode:'LOCAL_FLOW'};
    this.pts=sf.good.map(i=>newPts[i]);
  }else{this.pts=[];return null}
  // Reseed nearby current features at stable world coordinates without
  // returning to the coarse detector, avoiding periodic pose jumps.
  if(this.pts.length<15||this.frame%20===0){
   let fresh=points(this.matrix,this.pose.H,old.id,tw,th,w,h,this.pose.seed);
   if(fresh.length>=12)this.pts=fresh;
  }
  return this.pose;
 }
}
scope.LocalPoseFlow=LocalPoseFlow;
})(self);
