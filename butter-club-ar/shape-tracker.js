// Printed-ink pattern matcher independent of the cup background.
(function(scope){
const W=24,H=20;
function smallMask(data,w,h,mode){
 const dw=120,dh=Math.round(h*dw/w),a=new Float32Array(dw*dh),s=w/dw,step=Math.max(1,Math.floor(s/3));
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
  let n=0,sum=0;for(let yy=Math.floor(y*s);yy<Math.min(h,(y+1)*s);yy+=step)for(let xx=Math.floor(x*s);xx<Math.min(w,(x+1)*s);xx+=step){
   const i=(yy*w+xx)*4,r=data[i],g=data[i+1],b=data[i+2];
   sum+=Number(mode===1?g>100&&g-r>6&&g-b>4&&g<1.48*r:r>85&&g>75&&g/r>.81&&g-b>16);n++;
  }a[y*dw+x]=sum/Math.max(1,n);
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
function scan(data,w,h){
 let candidates=[];
 for(let mode=0;mode<2;mode++){
  const m=smallMask(data,w,h,mode);
  for(const t of scope.BUTTER_SHAPES){
   if(mode===0&&t.name.startsWith('green'))continue;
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
 const chosen=[];
 for(const v of candidates){if(chosen.some(p=>p.t===v.t&&p.m===v.m&&Math.hypot(p.x-v.x,p.y-v.y)<v.w*.14))continue;chosen.push(v);if(chosen.length>=16)break}
 for(const c of chosen){const {m,t}=c;let p={...c,...calc(m,t,c,false)};
  for(const step of [1,.5,.25])for(const key of ['x','y','w','h','ang']){
   let delta=(key==='ang'?.11:key==='x'||key==='w'?p.w*.065:p.h*.065)*step;
   let result=p;for(const dir of [-1,1]){const q={...p,[key]:p[key]+dir*delta};if(q.w<16||q.h<14)continue;Object.assign(q,calc(m,t,q,false));if(q.score>result.score)result=q}p=result;
  }
  if(p.dice>(t.id===1?.61:.70)&&p.recall>(t.id===1?.43:.60)&&p.clutter<.32&&(!best||p.score>best.score))best=p;
 }
 return best?pose(best):null;
}
function pose(best){
 const {t,m}=best,ss=m.s;let width=best.w*ss,height=best.h*ss;
 let x=best.x*ss,y=best.y*ss,ang=best.ang;
 if(t.id===0){width*=1.11;height*=1.39;y-=best.h*ss*.16;}
 const [tw,th]=t.id===0?[420,359]:[393,480];
 const co=Math.cos(ang),si=Math.sin(ang),a=co*width/tw,b=-si*height/th,d=si*width/tw,e=co*height/th;
 const Hm=[a,b,x-a*tw*.5-b*th*.5,d,e,y-d*tw*.5-e*th*.5,0,0,1];
 return {id:t.id,H:Hm,confidence:best.dice,dice:best.dice,inliers:0,mode:'INK_SHAPE',shape:t.name,score:best.score,seed:{name:t.name,mode:m.mode,x:best.x,y:best.y,w:best.w,h:best.h,ang:best.ang}};
}
function track(data,w,h,old){
 if(!old?.seed)return null;
 const seed=old.seed,t=scope.BUTTER_SHAPES.find(v=>v.name===seed.name);if(!t)return null;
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
scope.ButterShape={scan,track,smallMask,calc};
})(self);
