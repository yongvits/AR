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
function grid(m,w,h,x,y,sx,sy,ang){
 const c=Math.cos(ang),s=Math.sin(ang),out=new Float32Array(gw*gh);
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){let sum=0;
   for(const a of [.24,.76])for(const b of [.24,.76]){
    const u=((i+a)/gw*1.4-.7)*sx,v=((j+b)/gh*1.55-.65)*sy;
    const xx=Math.floor(x+c*u-s*v),yy=Math.floor(y+s*u+c*v);
    if(xx>=0&&xx<w&&yy>=0&&yy<h)sum+=m[yy*w+xx];
   }
   out[j*gw+i]=sum*.25;
 }return out;
}
export function train(mask,w,h,box){return {ratio:box.w/box.h,pattern:Array.from(grid(mask,w,h,box.x,box.y,box.w,box.h,0))}}
export function detect(data,w,h,template){
 const m=segment(data,w,h);let best=null;
 for(const b of components(m,w,h).slice(0,6)){
   if(b.w<30||b.h<39||b.n<400||b.w/b.h<.47||b.w/b.h>1.19||b.y1+b.h*.12>=h)continue;
   for(const ang of [0,-.13,.13,-.25,.25]){
    const a=Math.abs(ang), c=Math.cos(a),s=Math.sin(a);
    const sx=(b.w*c-b.h*s)/(c*c-s*s),sy=(b.h*c-b.w*s)/(c*c-s*s);
    if(sx/sy<template.ratio*.73||sx/sy>template.ratio*1.33)continue;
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
 }return best;
}
