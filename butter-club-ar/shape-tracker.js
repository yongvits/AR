// Printed-ink pattern matcher independent of the cup background.
(function(scope){
const W=24,H=20;
function smallMask(data,w,h,mode){
 const dw=120,dh=Math.round(h*dw/w),a=new Float32Array(dw*dh),s=w/dw,step=Math.max(1,Math.floor(s/3));
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
  let n=0,sum=0;for(let yy=Math.floor(y*s);yy<Math.min(h,(y+1)*s);yy+=step)for(let xx=Math.floor(x*s);xx<Math.min(w,(x+1)*s);xx+=step){
   const i=(yy*w+xx)*4,r=data[i],g=data[i+1],b=data[i+2];
   sum+=(mode===4||mode===6)?(.299*r+.587*g+.114*b)/255:mode===5?((r+g)/2-b+255)/510:Number(mode===1?g>100&&g-r>6&&g-b>4&&g<1.48*r:mode===3?r>105&&r>g*1.025&&g-b>25&&r-b>45:mode===2?g>85&&r/g>.91&&r/g<1.18&&r-b>24&&g-b>24:r>85&&g>75&&g/r>.81&&g-b>16);n++;
  }a[y*dw+x]=sum/Math.max(1,n);
 }
 if(mode===4||mode===5||mode===6){
  const base=new Float32Array((dw+1)*(dh+1));
  for(let y=0;y<dh;y++){let row=0;for(let x=0;x<dw;x++){row+=a[y*dw+x];base[(y+1)*(dw+1)+x+1]=base[y*(dw+1)+x+1]+row}}
  const out=new Float32Array(a.length),stride=dw+1;
  function avg(x,y,r){const l=Math.max(0,x-r),t=Math.max(0,y-r),rr=Math.min(dw,x+r+1),b=Math.min(dh,y+r+1);return (base[b*stride+rr]-base[t*stride+rr]-base[b*stride+l]+base[t*stride+l])/((rr-l)*(b-t))}
  for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
   const v=a[y*dw+x],local=Math.min(avg(x,y,5),avg(x,y,11)),diff=v-local;
   out[y*dw+x]=Math.max(0,Math.min(1,(diff-(mode===5?.008:.018))/(mode===5?.030:.070)));
  }
  if(mode===6){
   // Thin printed highlights survive even when ice/glare creates a bright region.
   // Suppress the interior of those large bright regions.
   for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
    const i=y*dw+x,v=out[i];let sum=0,n=0;
    for(let yy=Math.max(0,y-2);yy<=Math.min(dh-1,y+2);yy++)for(let xx=Math.max(0,x-2);xx<=Math.min(dw-1,x+2);xx++){sum+=out[yy*dw+xx];n++}
    a[i]=v*Math.max(.12,Math.min(1,(v-sum/n+.06)*2.2));
   }
  }else a.set(out);
 }
 const integ=new Float32Array((dw+1)*(dh+1));
 for(let y=0;y<dh;y++){let row=0;for(let x=0;x<dw;x++){row+=a[y*dw+x];integ[(y+1)*(dw+1)+x+1]=integ[y*(dw+1)+x+1]+row}}
 return {a,dw,dh,s,integ,mode};
}
function sumRect(m,x0,y0,x1,y1){let {dw,dh,integ}=m;x0=Math.max(0,Math.min(dw,x0|0));x1=Math.max(0,Math.min(dw,x1|0));y0=Math.max(0,Math.min(dh,y0|0));y1=Math.max(0,Math.min(dh,y1|0));return integ[y1*(dw+1)+x1]-integ[y0*(dw+1)+x1]-integ[y1*(dw+1)+x0]+integ[y0*(dw+1)+x0]}
function calc(m,t,p,coarse){
 const {a,dw,dh}=m;const stride=coarse?2:1,si=Math.sin(p.ang||0),co=Math.cos(p.ang||0);
 let agree=0,total=0,positive=0,hit=0,negative=0,bg=0;
 for(let j=0;j<H;j+=stride)for(let i=0;i<W;i+=stride){
  if(t.valid&&!t.valid[j*W+i])continue;
  const val=t.grid[j*W+i],u=((i+.5)/W-.5)*p.w,v=((j+.5)/H-.5)*p.h;
  const xx=Math.floor(p.x+co*u-si*v),yy=Math.floor(p.y+si*u+co*v);
  if(xx<0||xx>=dw||yy<0||yy>=dh)continue;
  const dx=Math.max(.5,p.w/W*.5),dy=Math.max(.5,p.h/H*.5);
  const ax=Math.max(0,Math.floor(xx+.5-dx)),bx=Math.min(dw,Math.ceil(xx+.5+dx)),ay=Math.max(0,Math.floor(yy+.5-dy)),by=Math.min(dh,Math.ceil(yy+.5+dy));
  const q=sumRect(m,ax,ay,bx,by)/Math.max(1,(bx-ax)*(by-ay));agree+=2*Math.min(val,q);total+=val+q;positive+=val;hit+=Math.min(val,q);
  if(val<.12){negative++;bg+=q;}
 }
 const dice=agree/Math.max(1,total),recall=hit/Math.max(1,positive),clutter=bg/Math.max(1,negative);
 return {dice,recall,clutter,score:dice-.13*clutter+.035*p.w/dw};
}
// Precompute integer cell windows for each scale and angle. This avoids
// recomputing projection, clamping and division for every point in every
// candidate; the full 24x20 silhouette still verifies shortlisted matches.
function coarsePattern(t,ww,hh,ang,stride){
 const si=Math.sin(ang),co=Math.cos(ang),dx=Math.max(.5,ww/W*.5),dy=Math.max(.5,hh/H*.5),points=[];
 for(let j=0;j<H;j+=stride)for(let i=0;i<W;i+=stride){
  if(t.valid&&!t.valid[j*W+i])continue;
  const value=t.grid[j*W+i],u=((i+.5)/W-.5)*ww,v=((j+.5)/H-.5)*hh;
  const x=Math.floor(co*u-si*v),y=Math.floor(si*u+co*v);
  const l=Math.floor(x+.5-dx),r=Math.ceil(x+.5+dx),top=Math.floor(y+.5-dy),bottom=Math.ceil(y+.5+dy);
  points.push([l,r,top,bottom,1/((r-l)*(bottom-top)),value]);
 }
 return points;
}
function coarseAt(m,points,x,y){
 const a=m.integ,stride=m.dw+1;
 let agree=0,total=0,pos=0,hit=0,negative=0,bg=0;
 for(const p of points){const l=x+p[0],r=x+p[1],t=(y+p[2])*stride,b=(y+p[3])*stride;
  const q=(a[b+r]-a[t+r]-a[b+l]+a[t+l])*p[4],v=p[5],z=Math.min(v,q);
  agree+=2*z;total+=v+q;pos+=v;hit+=z;if(v<.12){negative++;bg+=q;}
 }
 const dice=agree/Math.max(1,total),recall=hit/Math.max(1,pos),clutter=bg/Math.max(1,negative);
 return {dice,recall,clutter,score:dice-.13*clutter};
}
const cache=new WeakMap();
function dens(t){let d=cache.get(t);if(d===undefined){d=t.grid.reduce((a,b)=>a+b,0)/(W*H);cache.set(t,d)}return d}
function scanMode(m,templates,angles,fast){
 const candidates=[];
 for(const t of templates){
  if(t.lineInk && !t.mascotOnly && m.mode!==6 && m.mode!==4 && m.mode!==5)continue;
  if(m.mode===6&&!t.lineInk)continue;
  if(m.mode===0&&t.name.startsWith('green'))continue;
  if((m.mode===2||m.mode===3)&&t.name.startsWith('green'))continue;
  const density=dens(t),min=t.id===0?(t.regional?18:21):t.lineInk?18:26;
  for(let ww=min;ww<m.dw*.99;ww*=1.22)for(const k of [.85,1,1.17]){
   const hh=ww/t.ratio*k;if(hh>m.dh*(t.mascotOnly?.93:.81)||hh<14)continue;
   const sx=Math.max(3,Math.round(ww*.09)),sy=Math.max(3,Math.round(hh*.1));
   for(const ang of angles){
    const c=Math.abs(Math.cos(ang)),s=Math.abs(Math.sin(ang)),bx=Math.ceil((c*ww+s*hh)/2+2),by=Math.ceil((s*ww+c*hh)/2+2);
    const pts=coarsePattern(t,ww,hh,ang,t.mascotOnly?2:3);
    for(let y=by;y<=m.dh-by;y+=sy)for(let x=bx;x<=m.dw-bx;x+=sx){
     const d=sumRect(m,x-bx+1,y-by+1,x+bx-1,y+by-1)/((2*bx-2)*(2*by-2));
     if(d<density*.30||d>density*2+.10)continue;
     const q=coarseAt(m,pts,x,y);
     if(q.dice>(t.mascotOnly?.32:t.id===1?.39:.49)&&q.recall>(t.mascotOnly?.30:t.id===1?.34:.44)&&q.clutter<.41)candidates.push({m,t,x,y,w:ww,h:hh,ang,...q,score:q.score+.035*ww/m.dw});
    }
   }
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 const chosen=[],counts=[0,0];
 for(const v of candidates){
  if(counts[v.t.id]>=24||chosen.some(p=>p.t===v.t&&Math.abs(p.ang-v.ang)<.08&&Math.hypot(p.x-v.x,p.y-v.y)<v.w*.12))continue;
  chosen.push(v);counts[v.t.id]++;if(counts.every(n=>n>=24))break;
 }
 let best=null;
 for(const c of chosen){const {m,t}=c;let p={...c,...calc(m,t,c,false)};
  for(const step of [1,.5,.25])for(const key of ['x','y','w','h','ang']){
   let delta=(key==='ang'?.13:key==='x'||key==='w'?p.w*.07:p.h*.07)*step;
   let result=p;for(const dir of [-1,1]){const q={...p,[key]:p[key]+dir*delta};if(q.w<15||q.h<13)continue;Object.assign(q,calc(m,t,q,false));if(q.score>result.score)result=q}p=result;
  }
  const contrast=m.mode>=4,th=t.mascotOnly?(t.part==='full'?.58:.60):t.lineInk?.56:contrast?(t.id===1?.70:.78):t.regional?.76:t.id===1?.64:.72;
  if(p.dice>th&&p.recall>(t.mascotOnly?.39:t.id===1?.43:.57)&&p.clutter<(t.id===0?.30:.32)){
   // Weaker logo matches must agree with another printed region at the
   // SAME placement, preventing an arbitrary long word from triggering AR.
   if(t.id===0&&p.dice<(t.regional?.80:.77)&&!supporting(m,t,p))continue;
   if(t.lineInk&&!supportingMascot(m,t,p))continue;
   if(!best||p.score>best.score)best=p;
  }
 }
 return best;
}
function supporting(m,t,p){
 const hit=pose({...p,m,t}),base=getNorm(t);
 for(const other of scope.BUTTER_SHAPES){
  if(other.id!==0||other===t||!other.regional)continue;
  const n=getNorm(other),shift=Math.abs(n[0]-base[0])+Math.abs(n[2]-base[2])+Math.abs(n[1]-base[1])+Math.abs(n[3]-base[3]);if(shift<.12)continue;
  const q=projectedSeed({...hit,seed:{...hit.seed,name:other.name}},m.dw*m.s,m.dh*m.s);
  if(!q||q.w<15||q.h<13||q.x-q.w/2<0||q.x+q.w/2>m.dw||q.y-q.h/2<0||q.y+q.h/2>m.dh)continue;
  const r=calc(m,other,q,false);if(r.dice>.68&&r.recall>.52&&r.clutter<.32)return true;
 }return false;
}
function supportingMascot(m,t,p){
 const hit=pose({...p,m,t}),parts=new Set();
 for(const other of scope.BUTTER_SHAPES){
  if(!other.lineInk||other===t||other.part===t.part||(t.mascotOnly&&(!other.mascotOnly||other.view!==t.view)))continue;
  const q=projectedSeed({...hit,seed:{...hit.seed,name:other.name}},m.dw*m.s,m.dh*m.s);
  if(!q||q.w<13||q.h<13||q.x-q.w/2<0||q.x+q.w/2>m.dw||q.y-q.h/2<0||q.y+q.h/2>m.dh)continue;
  // Small local adjustments compensate for cylindrical foreshortening.
  for(const dx of [-.045,0,.045])for(const dy of [-.045,0,.045]){
   const z=calc(m,other,{...q,x:q.x+q.w*dx,y:q.y+q.h*dy},false);
   if(z.dice>(t.mascotOnly?.47:.56)&&z.recall>(t.mascotOnly?.38:.45)&&z.clutter<.24){if(!t.mascotOnly)return true;parts.add(other.part);}
  }
 }
 return t.mascotOnly?(t.part==='full'?parts.has('head')&&parts.has('body'):parts.has(t.part==='head'?'body':'head')||parts.has('full')):false;
}
function scanMascot(data,w,h,phase=null){
 const all=scope.BUTTER_SHAPES.filter(t=>t.mascotOnly);
 const primary=all.filter(t=>t.part==='full');
 // One bounded pass per camera frame. Alternate contrast and rotation
 // instead of blocking the worker on an exhaustive scan.
 const passes=[[primary,[0],[1,6]],[primary,[-.22,.22],[1,6]],[primary,[0],[4,5]],[primary,[-.22,.22],[4,5]],[primary,[0],[0,2,3]],[all.filter(t=>t.part!=='full'),[0],[1,6]],[all.filter(t=>t.part!=='full'),[0,-.22,.22],[4,5]]];
 for(const [templates,angles,modes] of (phase===null?passes:[passes[phase%passes.length]]))for(const mode of modes){
  const m=smallMask(data,w,h,mode),r=scanMode(m,templates,angles,false);
  if(r)return pose(r);
 }
 return null;
}
function scan(data,w,h,fast=false,contrast=false){
 const templates=scope.BUTTER_SHAPES.filter(t=>!t.lineInk&&(!fast||t.regional||t.name==='front'||t.name==='greenmascot4'||t.name==='mascot'));
 let best=null;
 // Yellow, pale green, and neutral ink, plus relative luminance and
 // yellow-channel contrast for milk/clear cups and changed illumination.
 const modes=contrast?[4,5]:fast?[3,1,0]:[3,1,0,2];
 for(const mode of modes){
  const m=smallMask(data,w,h,mode),r=scanMode(m,templates,fast?[0]:[0,-.24,.24],fast);
  if(r&&(!best||r.score>best.score))best=r;
  if(best&&best.dice>=(best.t.id===0?.86:.80))return pose(best);
 }
 return best?pose(best):null;
}
function getNorm(t){return t.norm||(t.id===0?[.05,.255,.95,.975]:[0,0,1,1])}
function projectedSeed(pose,w,h){
 const seed=pose.seed;if(!seed)return null;const t=scope.BUTTER_SHAPES.find(v=>v.name===seed.name);if(!t)return null;
 const n=getNorm(t),[tw,th]=t.id===0?[420,359]:[393,480],H=pose.H,scale=w/120;
 const pr=(x,y)=>{let z=H[6]*x+H[7]*y+H[8];return {x:(H[0]*x+H[1]*y+H[2])/z/scale,y:(H[3]*x+H[4]*y+H[5])/z/scale}};
 const a=pr(n[0]*tw,n[1]*th),b=pr(n[2]*tw,n[1]*th),c=pr(n[2]*tw,n[3]*th),d=pr(n[0]*tw,n[3]*th);
 return {...seed,x:(a.x+b.x+c.x+d.x)/4,y:(a.y+b.y+c.y+d.y)/4,w:(Math.hypot(b.x-a.x,b.y-a.y)+Math.hypot(c.x-d.x,c.y-d.y))/2,h:(Math.hypot(d.x-a.x,d.y-a.y)+Math.hypot(c.x-b.x,c.y-b.y))/2,ang:Math.atan2(b.y-a.y+c.y-d.y,b.x-a.x+c.x-d.x)};
}
function confirm(data,w,h,pose){
 const seed=projectedSeed(pose,w,h);if(!seed)return null;
 const t=scope.BUTTER_SHAPES.find(v=>v.name===seed.name);if(!t)return null;
 // Change masks during tracking if drink color/reflection changes.
 const modes=t.id===0?[seed.mode,...[3,1,0,2,4,5].filter(x=>x!==seed.mode)]:[seed.mode,...[1,0,3,2,4,5,6].filter(x=>x!==seed.mode)];
 for(const mode of modes){
  const m=smallMask(data,w,h,mode),q=calc(m,t,seed,false);
  if(q.dice>=(t.mascotOnly?.43:t.lineInk?.49:t.id===1?.49:.57)&&q.recall>=(t.id===1?.36:.46)&&q.clutter<=.38){if(t.lineInk&&!supportingMascot(m,t,{...seed,...q}))continue;return {...q,seed:{...seed,mode}};}
 }
 return null;
}
function pose(best){
 const {t,m}=best,ss=m.s;let width=best.w*ss,height=best.h*ss;
 let x=best.x*ss,y=best.y*ss,ang=best.ang;
 const [tw,th]=t.id===0?[420,359]:[393,480],norm=getNorm(t);
 const rw=(norm[2]-norm[0])*tw,rh=(norm[3]-norm[1])*th,cx=(norm[0]+norm[2])*tw*.5,cy=(norm[1]+norm[3])*th*.5;
 const co=Math.cos(ang),si=Math.sin(ang),a=co*width/rw,b=-si*height/rh,d=si*width/rw,e=co*height/rh;
 const Hm=[a,b,x-a*cx-b*cy,d,e,y-d*cx-e*cy,0,0,1];
 return {id:t.id,H:Hm,confidence:best.dice,dice:best.dice,inliers:0,mode:'INK_SHAPE',shape:t.name,score:best.score,seed:{name:t.name,mode:m.mode,x:best.x,y:best.y,w:best.w,h:best.h,ang:best.ang}};
}
function track(data,w,h,old){
 if(!old?.seed)return null;
 const seed=projectedSeed(old,w,h)||old.seed,t=scope.BUTTER_SHAPES.find(v=>v.name===seed.name);if(!t)return null;
 const m=smallMask(data,w,h,seed.mode);let best=null;
 for(const dx of [-.14,-.07,0,.07,.14])for(const dy of [-.14,-.07,0,.07,.14])for(const sc of [.9,1,1.1]){
  const p={...seed,x:seed.x+dx*seed.w,y:seed.y+dy*seed.h,w:seed.w*sc,h:seed.h*sc};
  Object.assign(p,calc(m,t,p,true));if(!best||p.score>best.score)best=p;
 }
 let p={...best,...calc(m,t,best,false)};
 for(const step of [1,.5,.25])for(const key of ['x','y','w','h','ang']){
  let delta=(key==='ang'?.08:key==='x'||key==='w'?p.w*.05:p.h*.05)*step;
  let result=p;for(const dir of [-1,1]){const q={...p,[key]:p[key]+dir*delta};if(q.w<24||q.h<14)continue;Object.assign(q,calc(m,t,q,false));if(q.score>result.score)result=q}p=result;
 }
 if(p.dice<(t.mascotOnly?.46:t.lineInk?.52:t.id===1?.57:.63)||p.recall<(t.id===1?.40:.52)||p.clutter>.33||(t.lineInk&&!supportingMascot(m,t,p))){
  if(t.id!==0&&!t.lineInk)return null;
  let alt=null;
  for(const mode of [3,1,0,2,4,5,6].filter(x=>x!==seed.mode)){
   const mm=smallMask(data,w,h,mode);
   for(const dx of [-.07,0,.07])for(const dy of [-.07,0,.07]){
    const q={...seed,x:seed.x+dx*seed.w,y:seed.y+dy*seed.h},z=calc(mm,t,q,false);
    if(z.dice>(t.mascotOnly?.46:t.lineInk?.52:.66)&&z.recall>(t.lineInk?.42:.54)&&z.clutter<.32&&(!alt||z.score>alt.score))alt={...q,...z,t,m:mm};
   }
  }
  return alt&&(!t.lineInk||supportingMascot(alt.m,t,alt))?pose(alt):null;
 }
 return pose({...p,t,m});
}
scope.ButterShape={scan,scanMascot,track,confirm,projectedSeed,smallMask,calc};
})(self);
