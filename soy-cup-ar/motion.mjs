export const clamp01=x=>Math.max(0,Math.min(1,x));
export const smooth=(start,end,t)=>{const p=clamp01((t-start)/(end-start));return p*p*p*(p*(p*6-15)+10);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function makePoseMotion(){
 let target=null,screen=null,candidate=null,seen=-Infinity,acquired=0,frame=0;
 function reset(){target=screen=candidate=null;seen=-Infinity;acquired=0;frame=0;}
 function observe(hit,now){
  if(!hit)return;
  const age=now-seen;
  if(target&&age<490&&dist(hit,target)<=Math.max(42,hit.w*.78)){
   target=hit;seen=now;candidate=null;return;
  }
  if(!candidate||now-candidate.at>360||dist(hit,candidate.pose)>Math.max(17,hit.w*.32)){
   candidate={at:now,pose:hit,count:1};return;
  }
  candidate={at:now,pose:hit,count:candidate.count+1};
  if(candidate.count<2||(target&&age<225))return;
  target=hit;screen={...hit};seen=acquired=frame=now;candidate=null;
 }
 function sample(now){
  if(!target)return null;
  const age=now-seen;
  if(age>=490){target=screen=null;return null;}
  const dt=Math.max(0,Math.min(.060,(now-frame)/1000)); frame=now;
  const positionTau=.145-.087*smooth(2,42,dist(target,screen));
  for(const k of ['x','y','w','h','ang']){
   const tau=k==='ang'?.13:k==='w'||k==='h'?.11:positionTau;
   screen[k]+=(target[k]-screen[k])*(1-Math.exp(-dt/tau));
  }
  return {...screen,opacity:1-smooth(185,475,age),t:(now-acquired)/1000,locked:age<240};
 }
 return {observe,sample,reset};
}