import {matrix,sane} from './projective.mjs?v=1.31';
const gw=26,gh=38;
export function segment(rgba,w,h){
 const mask=new Uint8Array(w*h);
 for(let i=0,j=0;i<mask.length;i++,j+=4){const r=rgba[j],g=rgba[j+1],b=rgba[j+2];
  mask[i]=+(r>54 && r>=g*1.05 && b<r*.41 && r-b>38 && g-b>24 && g/r>.46);
 }return mask;
}
export function components(mask,w,h){
 const seen=new Uint8Array(mask.length),q=new Int32Array(mask.length),out=[];
 for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;
  let a=0,b=1,x0=w,x1=0,y0=h,y1=0;q[0]=i;seen[i]=1;
  while(a<b){const u=q[a++],x=u%w,y=(u/w)|0;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const v=ny*w+nx;if(mask[v]&&!seen[v]){seen[v]=1;q[b++]=v}}
  }
  if(b>55)out.push({x0,x1,y0,y1,n:b,w:x1-x0+1,h:y1-y0+1,x:(x0+x1+1)/2,y:(y0+y1+1)/2});
 }return out.sort((a,b)=>b.n-a.n);
}
function grid(m,w,h,x,y,sx,sy,ang,shear=0){
 const c=Math.cos(ang),s=Math.sin(ang),out=new Float32Array(gw*gh);
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){let sum=0;
   for(const a of [.24,.76])for(const b of [.24,.76]){
    const u=((i+a)/gw*1.4-.7)*sx,v=((j+b)/gh*1.55-.65)*sy;
    const z=u+shear*v;
    const xx=Math.floor(x+c*z-s*v),yy=Math.floor(y+s*z+c*v);
    if(xx>=0&&xx<w&&yy>=0&&yy<h)sum+=m[yy*w+xx];
   }
   out[j*gw+i]=sum*.25;
 }return out;
}
export function train(mask,w,h,box){return {ratio:box.w/box.h,pattern:Array.from(grid(mask,w,h,box.x,box.y,box.w,box.h,0))}}
function strictDetect(data,w,h,template){
 const m=segment(data,w,h);let best=null;
 for(const b of components(m,w,h).slice(0,6)){
   if(b.w<30||b.h<39||b.n<400||b.w/b.h<.42||b.w/b.h>1.19||b.y1+b.h*.12>=h)continue;
   for(const ang of [0,-.13,.13,-.25,.25]){
    const a=Math.abs(ang), c=Math.cos(a),s=Math.sin(a);
    const sx=(b.w*c-b.h*s)/(c*c-s*s),sy=(b.h*c-b.w*s)/(c*c-s*s);
    if(sx/sy<template.ratio*.65||sx/sy>template.ratio*1.46)continue;
    for(const shift of [0,-.04,.04]){
    const g=grid(m,w,h,b.x+sx*shift,b.y,sx,sy,ang);
    let agree=0,tot=0,letter=0,letterTot=0,holes=0,holeTot=0;
    for(let i=0;i<g.length;i++){
     const t=template.pattern[i],q=g[i],row=(i/gw)|0;agree+=2*Math.min(t,q);tot+=t+q;
     if(row>=28&&t>=.5){letter+=q;letterTot++;}
     if(row>=9&&row<=26&&t<=.1){holes+=1-q;holeTot++;}
    }
    const score=agree/tot, type=letter/letterTot;
    if(score>.67&&type>.30&&holes/holeTot>.67&&(!best||score>best.score))best={x:b.x+sx*shift,y:b.y,w:sx,h:sy,ang,score};
   }}
 }if(!best)return null;
 return refineMask(m,w,h,template,{...best,shear:0,px:0,py:0,maskMode:0},false);
}
// Compare the projected image grid with the gold mask. For a previously
// confirmed target, score only the camera-visible portion, with a coverage gate.
function evaluate(m,w,h,template,p){
 const H=matrix(p);let agree=0,tot=0,covered=0,visibleGold=0,totalGold=0;
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){
  let hits=0,n=0;const t=template.pattern[j*gw+i];totalGold+=t;
  for(const a of [.24,.76])for(const b of [.24,.76]){
   const u=(i+a)/gw*1.4-.7,v=(j+b)/gh*1.55-.65,d=1+H[6]*u+H[7]*v;
   if(d<.40)continue;
   const x=Math.floor((H[0]*u+H[1]*v+H[2])/d),y=Math.floor((H[3]*u+H[4]*v+H[5])/d);
   if(x<0||x>=w||y<0||y>=h)continue;n++;hits+=m[y*w+x];
  }
  if(n){const q=hits/n,weight=n/4;agree+=weight*2*Math.min(t,q);tot+=weight*(t+q);covered+=weight;visibleGold+=weight*t;}
 }
 const coverage=Math.min(covered/(gw*gh),visibleGold/Math.max(1,totalGold));
 return {score:agree/Math.max(1,tot),coverage};
}
function refineMask(m,w,h,template,seed,tracked){
 const coarse={...seed,px:seed.px||0,py:seed.py||0,shear:seed.shear||0};
 const merit=p=>p.score-(p.coverage<.7?(.7-p.coverage)*.25:0);
 const trySeed=start=>{
  let pose={...start,...evaluate(m,w,h,template,start)};
  for(const step of tracked?[.8,.45,.22]:[1,1,.5,.5,.25]){
   const delta={x:coarse.w*.035*step,y:coarse.h*.035*step,w:coarse.w*.07*step,h:coarse.h*.07*step,ang:.08*step,shear:.07*step,px:.085*step,py:.085*step};
   for(const k of ['x','y','w','h','ang','shear','px','py']){
    let selected=pose;
    for(const dir of [-1,1]){
     const q={...pose,[k]:pose[k]+dir*delta[k]};
     if(!sane(q)||q.w/coarse.w<.79||q.w/coarse.w>1.24||q.h/coarse.h<.79||q.h/coarse.h>1.24)continue;
     Object.assign(q,evaluate(m,w,h,template,q));
     if(q.coverage>=.56&&merit(q)>merit(selected)+.0009)selected=q;
    }
    pose=selected;
   }
  }
  return pose;
 };
 let pose=trySeed(coarse);
 if(!tracked&&pose.score<.91)for(const shear of [-.10,.10]){
   const q=trySeed({...coarse,shear,ang:coarse.ang+shear*.75});if(merit(q)>merit(pose)+.002)pose=q;
 }
 if(pose.coverage<.56||pose.score<(tracked?.71:.67))return null;
 return pose;
}
// The printed ink is translucent: milk, cocoa, shadows and reflections change
// its observed chroma. Keep the precise mask for clean cards; only use broader
// color bands when the logo's head, face holes and lettering all agree.
function colorMask(data,w,h,mode){
 if(!mode)return segment(data,w,h);
 const m=new Uint8Array(w*h);
 const bands=[[48,.54,30,14,.32],[48,.62,31,17,.39],[35,.38,32,13,.32],[48,.75,27,12,.42]];
 const [lo,br,rb,gb,gr]=bands[mode-1];
 for(let i=0,j=0;i<m.length;i++,j+=4){
  const r=data[j],g=data[j+1],b=data[j+2];
  m[i]=+(r>lo&&r>=g*1.03&&b<r*br&&r-b>rb&&g-b>gb&&g/r>gr);
 }return m;
}
function structure(g,template){
 let match=0,total=0,letters=0,lt=0,holes=0,ht=0,head=0,hh=0;
 for(let i=0;i<g.length;i++){
  const t=template.pattern[i],q=g[i],row=i/gw|0;match+=2*Math.min(t,q);total+=t+q;
  if(row>=28&&t>=.5){letters+=q;lt++;}
  if(row>=9&&row<=26&&t<=.1){holes+=1-q;ht++;}
  if(row<28&&t>=.75){head+=q;hh++;}
 }
 return {score:match/Math.max(1,total),letters:letters/lt,holes:holes/ht,head:head/hh};
}
function projectedGrid(m,w,h,p){
 const H=matrix(p),out=new Float32Array(gw*gh);
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){
  let hits=0;
  for(const a of [.24,.76])for(const b of [.24,.76]){
   const u=(i+a)/gw*1.4-.7,v=(j+b)/gh*1.55-.65,d=1+H[6]*u+H[7]*v;
   const x=Math.floor((H[0]*u+H[1]*v+H[2])/d),y=Math.floor((H[3]*u+H[4]*v+H[5])/d);
   if(x>=0&&x<w&&y>=0&&y<h)hits+=m[y*w+x];
  }out[j*gw+i]=hits*.25;
 }return out;
}
function quickGrid(m,w,h,x,y,sx,sy,ang){
 const c=Math.cos(ang),s=Math.sin(ang),g=new Float32Array(gw*gh);
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){
  const u=((i+.5)/gw*1.4-.7)*sx,v=((j+.5)/gh*1.55-.65)*sy;
  const xx=Math.floor(x+c*u-s*v),yy=Math.floor(y+s*u+c*v);
  if(xx>=0&&xx<w&&yy>=0&&yy<h)g[j*gw+i]=m[yy*w+xx];
 }return g;
}
function cupDetect(data,w,h,template){
 let candidates=[];
 for(let mode=0;mode<=4;mode++){
  const m=colorMask(data,w,h,mode),blobs=components(m,w,h).slice(0,12);
  for(const b of blobs){
   if(b.w<18||b.h<20||b.n<175||b.w/b.h<.35||b.w/b.h>2.7)continue;
   // One component can contain the whole logo, or only the cap when
   // the transparent ink is split by a reflection. Seed each interpretation.
   const bases=[
    [b.x,b.y,b.w,b.h],[b.x,b.y-b.h*.11,b.w*.87,b.h*.78],
    [b.x,b.y-b.h*.14,b.w*.91,b.h*.72],
    [b.x,b.y+b.h*.74,b.w*1.08,b.h*1.9],
    [b.x,b.y+b.h*.53,b.w*1.04,b.h*1.7],
    [b.x,b.y-b.h*.47,b.w*1.1,b.h*1.75]
   ];
   for(const [x,y,bw,bh] of bases){
    if(bw<18||bh<26||bw/bh<.40||bw/bh>1.23||y<0||y+bh*.58>=h)continue;
    for(const ang of [0,-.13,.13,-.25,.25]){
     const a=Math.abs(ang),c=Math.cos(a),s=Math.sin(a),d=c*c-s*s;
     const sx=(bw*c-bh*s)/d,sy=(bh*c-bw*s)/d;
     if(sx/sy<.39||sx/sy>1.23||sx<18||sy<24)continue;
     const p={x,y,w:sx,h:sy,ang,shear:0,px:0,py:0,maskMode:mode};
     const q=structure(quickGrid(m,w,h,x,y,sx,sy,ang),template);
     if(q.score>.55&&q.holes>.56&&q.letters>.22&&q.head>.42){
      candidates.push({...p,...q,mask:m});
     }
    }
   }
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 let best=null;
 // Keep distinct candidate locations/thresholds; refine only a bounded set.
 const chosen=[];
 for(const c of candidates){
  if(chosen.some(p=>p.maskMode===c.maskMode&&Math.hypot(p.x-c.x,p.y-c.y)<Math.max(5,c.w*.15)))continue;
  chosen.push(c);if(chosen.length>=5)break;
 }
 for(const c of chosen){
  const {mask,...seed}=c;
  const p=refineMask(mask,w,h,template,seed,false);
  if(!p)continue;
  const q=structure(projectedGrid(mask,w,h,p),template);
  if(q.score<.80||q.holes<.65||q.letters<.33||q.head<.56)continue;
  if(!best||p.score>best.score)best={...p,maskMode:c.maskMode};
 }
 return best;
}
export function detect(data,w,h,template){
 const strict=strictDetect(data,w,h,template);
 if(strict&&strict.score>=.81)return strict;
 const cup=cupDetect(data,w,h,template);
 return cup&&(!strict||cup.score>strict.score+.015)?cup:strict;
}
export function refineTracked(data,w,h,template,pose){
 if(!sane(pose))return null;
 const mode=pose.maskMode||0;
 return refineMask(colorMask(data,w,h,mode),w,h,template,pose,true);
}
