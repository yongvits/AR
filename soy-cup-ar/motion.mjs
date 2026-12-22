export const clamp01=x=>Math.max(0,Math.min(1,x));
export const smooth=(start,end,t)=>{const p=clamp01((t-start)/(end-start));return p*p*p*(p*(p*6-15)+10);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const median=(a,b,c)=>a+b+c-Math.min(a,b,c)-Math.max(a,b,c);
const keys=['x','y','w','h','ang'];
export function makePoseMotion(){
 let target=null,screen=null,candidate=null,origin=null,angleCandidate=null,recent=[],seen=-Infinity,acquired=0,frame=0;
 function reset(){target=screen=candidate=origin=null;recent=[];angleCandidate=null;seen=-Infinity;acquired=frame=0;}
 function anchor(hit,now){
  origin={...hit};target={...hit};screen={...hit};recent=[hit];angleCandidate=null;seen=acquired=frame=now;candidate=null;
 }
 function observe(hit,now){
  if(!hit||!keys.every(k=>Number.isFinite(hit[k]))||hit.w<=0||hit.h<=0)return;
  const age=now-seen;
  if(target&&age<640&&dist(hit,origin)<=Math.max(42,hit.w*.78)){
   const prev=recent.at(-1)||origin;recent.push(hit);if(recent.length>3)recent.shift();
   const fast=dist(hit,prev)>Math.max(6,hit.w*.045)||Math.abs(hit.w-prev.w)>hit.w*.045||Math.abs(hit.h-prev.h)>hit.h*.045;
   let m=hit;
   if(!fast&&recent.length===3){
    m={...hit};for(const k of keys)m[k]=median(recent[0][k],recent[1][k],recent[2][k]);
   }
   // Dead zones are expressed relative to the target size so the printed mark
   // remains steady at both close and wide camera distances. Large intentional
   // motion bypasses the median and continues following the observed logo.
   const pGate=Math.max(1.8,origin.w*.013);
   if(dist(m,origin)>pGate){origin.x=m.x;origin.y=m.y;}
   if(Math.abs(m.w-origin.w)>Math.max(1.7,origin.w*.017))origin.w=m.w;
   if(Math.abs(m.h-origin.h)>Math.max(1.7,origin.h*.017))origin.h=m.h;
   const da=m.ang-origin.ang;
   if(Math.abs(da)>.046){
     const sign=Math.sign(da);
     angleCandidate=angleCandidate?.sign===sign?{sign,count:angleCandidate.count+1}:{sign,count:1};
     if(angleCandidate.count>=2){origin.ang=m.ang;angleCandidate=null;}
   }else angleCandidate=null;
   target={...origin};seen=now;candidate=null;return;
  }
  if(!candidate||now-candidate.at>360||dist(hit,candidate.pose)>Math.max(17,hit.w*.32)){
   candidate={at:now,pose:hit,count:1};return;
  }
  candidate={at:now,pose:hit,count:candidate.count+1};
  if(candidate.count<2||(target&&age<225))return;
  anchor(hit,now);
 }
 function sample(now){
  if(!target)return null;
  const age=now-seen;
  if(age>=640){target=screen=origin=null;recent=[];return null;}
  const dt=Math.max(0,Math.min(.060,(now-frame)/1000)); frame=now;
  const move=dist(target,screen)/Math.max(40,screen.w);
  const positionTau=.22-.165*smooth(.007,.14,move);
  for(const k of keys){
   const ratio=Math.abs(target[k]-screen[k])/Math.max(1,Math.abs(screen[k]));
   const tau=k==='ang'?.21:k==='w'||k==='h'?.20-.12*smooth(.015,.12,ratio):positionTau;
   screen[k]+=(target[k]-screen[k])*(1-Math.exp(-dt/tau));
  }
  return {...screen,opacity:1-smooth(310,635,age),t:(now-acquired)/1000,locked:age<310};
 }
 return {observe,sample,reset};
}
