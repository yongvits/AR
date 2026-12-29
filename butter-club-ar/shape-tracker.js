// Printed-ink pattern matcher independent of the cup background.
(function(scope){
const W=24,H=20;
function smallMask(data,w,h,mode){
 const dw=120,dh=Math.round(h*dw/w),a=new Float32Array(dw*dh),s=w/dw,step=Math.max(1,Math.floor(s/3));
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
  let n=0,sum=0;for(let yy=Math.floor(y*s);yy<Math.min(h,(y+1)*s);yy+=step)for(let xx=Math.floor(x*s);xx<Math.min(w,(x+1)*s);xx+=step){
   const i=(yy*w+xx)*4,r=data[i],g=data[i+1],b=data[i+2];
   sum+=mode===4?(.299*r+.587*g+.114*b)/255:Number(mode===1?g>100&&g-r>6&&g-b>4&&g<1.48*r:mode===3?r>105&&r>g*1.025&&g-b>25&&r-b>45:mode===2?g>85&&r/g>.91&&r/g<1.18&&r-b>24&&g-b>24:r>85&&g>75&&g/r>.81&&g-b>16);n++;
  }a[y*dw+x]=sum/Math.max(1,n);
 }
 if(mode===4){
  const base=new Float32Array((dw+1)*(dh+1));
  for(let y=0;y<dh;y++){let row=0;for(let x=0;x<dw;x++){row+=a[y*dw+x];base[(y+1)*(dw+1)+x+1]=base[y*(dw+1)+x+1]+row}}
  const out=new Float32Array(a.length),stride=dw+1;
  function avg(x,y,r){const l=Math.max(0,x-r),t=Math.max(0,y-r),rr=Math.min(dw,x+r+1),b=Math.min(dh,y+r+1);return (base[b*stride+rr]-base[t*stride+rr]-base[b*stride+l]+base[t*stride+l])/((rr-l)*(b-t))}
  for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
   const v=a[y*dw+x],local=Math.min(avg(x,y,5),avg(x,y,11)),diff=v-local;
   out[y*dw+x]=Math.max(0,Math.min(1,(diff-.025)/.085));
  }
  a.set(out);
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
function scan(data,w,h,fast=false,contrast=false){
 let candidates=[];
 for(const mode of (contrast?[4]:fast?[3,1]:[0,1,2,3])){
  const m=smallMask(data,w,h,mode);
  for(const t of scope.BUTTER_SHAPES){
   if((fast||contrast)&&!(t.regional||t.name==='front'||t.name==='greenmascot4'||t.name==='mascot'))continue; if(mode===0&&t.name.startsWith('green'))continue; if((mode===2||mode===3)&&t.name.startsWith('green'))continue;
   const dens=t.grid.reduce((a,b)=>a+b,0)/(W*H);
   for(let ww=26;ww<m.dw*.99;ww*=1.19)for(const k of [.86,1,1.16]){
    const hh=ww/t.ratio*k;if(hh>m.dh*.74)continue;
    const sx=Math.max(3,ww*.09),sy=Math.max(3,hh*.10);
    for(let y=hh*.5;y<m.dh-hh*.5;y+=sy)for(let x=ww*.5;x<m.dw-ww*.5;x+=sx){
     const d=sumRect(m,x-ww*.5,y-hh*.5,x+ww*.5,y+hh*.5)/(ww*hh);
     if(d<dens*.37||d>dens*1.8+.08)continue;
     const p={x,y,w:ww,h:hh,ang:0},q=calc(m,t,p,true);
     if(q.dice>(t.id===1?.40:.53)&&q.recall>(t.id===1?.35:.48)&&q.clutter<.38)candidates.push({m,t,...p,...q});
    }
   }
  }
 }
 candidates.sort((a,b)=>b.score-a.score);let best=null;
 const chosen=[],counts=[0,0];
 for(const v of candidates){if(counts[v.t.id]>=16||chosen.some(p=>p.t===v.t&&p.m===v.m&&Math.hypot(p.x-v.x,p.y-v.y)<v.w*.14))continue;chosen.push(v);counts[v.t.id]++;if(counts.every(n=>n>=16))break}
 for(const c of chosen){const {m,t}=c;let p={...c,...calc(m,t,c,false)};
  for(const step of [1,.5,.25])for(const key of ['x','y','w','h','ang']){
   let delta=(key==='ang'?.11:key==='x'||key==='w'?p.w*.065:p.h*.065)*step;
   let result=p;for(const dir of [-1,1]){const q={...p,[key]:p[key]+dir*delta};if(q.w<16||q.h<14)continue;Object.assign(q,calc(m,t,q,false));if(q.score>result.score)result=q}p=result;
  }
  if(p.dice>(m.mode===4?(t.id===1?.70:.80):t.regional?.79:t.id===1?.61:.74)&&p.recall>(t.id===1?.43:.60)&&p.clutter<.32&&(!best||p.score>best.score))best=p;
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
 const t=scope.BUTTER_SHAPES.find(v=>v.name===seed.name),m=smallMask(data,w,h,seed.mode);
 const q=calc(m,t,seed,false);
 if(q.dice<(t.id===1?.49:.59)||q.recall<(t.id===1?.36:.48)||q.clutter>.38)return null;
 return {...q,seed};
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
 if(p.dice<(t.id===1?.57:.66)||p.recall<(t.id===1?.40:.55)||p.clutter>.33)return null;
 return pose({...p,t,m});
}
scope.ButterShape={scan,track,confirm,projectedSeed,smallMask,calc};
})(self);
