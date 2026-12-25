// The calibrated image is a plane. Normalized target coordinates (u,v) map
// through a homography rather than a screen-space rotation/stretch.
export function matrix(p){
 const c=Math.cos(p.ang||0),s=Math.sin(p.ang||0),k=p.shear||0,px=p.px||0,py=p.py||0;
 return [c*p.w+p.x*px,(c*k-s)*p.h+p.x*py,p.x,s*p.w+p.y*px,(s*k+c)*p.h+p.y*py,p.y,px,py,1];
}
export function project(m,u,v){
 const d=m[6]*u+m[7]*v+m[8];return {x:(m[0]*u+m[1]*v+m[2])/d,y:(m[3]*u+m[4]*v+m[5])/d};
}
export function inverse(m,x,y){
 const a=m[0]-x*m[6],b=m[1]-x*m[7],c=x*m[8]-m[2],d=m[3]-y*m[6],e=m[4]-y*m[7],f=y*m[8]-m[5],det=a*e-b*d;
 return Math.abs(det)<1e-8?null:{u:(c*e-b*f)/det,v:(a*f-c*d)/det};
}
export function multiply(a,b){return Array.from({length:9},(_,i)=>{const r=i/3|0,c=i%3;return a[r*3]*b[c]+a[r*3+1]*b[c+3]+a[r*3+2]*b[c+6]});}
export function decompose(m){
 const d=m[8];if(!Number.isFinite(d)||Math.abs(d)<1e-6)return null;
 m=m.map(x=>x/d);const x=m[2],y=m[5],px=m[6],py=m[7],a=m[0]-x*px,b=m[3]-y*px,c=m[1]-x*py,e=m[4]-y*py;
 const w=Math.hypot(a,b),h=(a*e-b*c)/w,ang=Math.atan2(b,a),shear=(a*c+b*e)/(w*h);
 const p={x,y,w,h,ang,shear,px,py};return Object.values(p).every(Number.isFinite)&&w>0&&h>0?p:null;
}
export function sane(p){
 return !!p&&p.w>=18&&p.h>=24&&Math.abs(p.shear||0)<.42&&Math.abs(p.ang||0)<1.2&&Math.abs(p.px||0)*.75+Math.abs(p.py||0)*.97<.48&&p.w/p.h>.35&&p.w/p.h<1.45;
}
// Fit a regularized projective update to the optical flow's robust consensus;
// prefer the simpler similarity update if the extra terms are unsupported.
function least(rows,n){
 const a=Array.from({length:n},()=>Array(n+1).fill(0));
 for(const r of rows)for(let i=0;i<n;i++){for(let j=0;j<n;j++)a[i][j]+=r[i]*r[j];a[i][n]+=r[i]*r[n];}
 for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;
  if(Math.abs(a[k][i])<1e-8)return null;[a[i],a[k]]=[a[k],a[i]];
  let z=a[i][i];for(let j=i;j<=n;j++)a[i][j]/=z;
  for(let k=0;k<n;k++)if(k!==i){z=a[k][i];for(let j=i;j<=n;j++)a[k][j]-=z*a[i][j];}
 }return a.map(r=>r[n]);
}
export function flowMatrix(matches,tf,pose){
 const sim=[tf.a,-tf.b,tf.tx,tf.b,tf.a,tf.ty,0,0,1],old=matrix(pose);
 if(matches.length<8)return multiply(sim,old);
 const inliers=matches.filter(p=>{const q=project(sim,p.x,p.y);return Math.hypot(q.x-p.u,q.y-p.v)<2.25});
 if(inliers.length<8)return multiply(sim,old);
 const cx=pose.x,cy=pose.y,s=Math.max(pose.w,pose.h,35),rows=[];
 for(const p of inliers){
  const x=(p.x-cx)/s,y=(p.y-cy)/s,u=(p.u-cx)/s,v=(p.v-cy)/s;
  rows.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);
 }
 // A light prior stabilizes poorly distributed feature sets.
 rows.push([0,0,0,0,0,0,.08,0,0],[0,0,0,0,0,0,0,.08,0]);
 const h=least(rows,8);if(!h)return multiply(sim,old);
 const A=[s,0,cx,0,s,cy,0,0,1],B=[1/s,0,-cx/s,0,1/s,-cy/s,0,0,1];
 const H=multiply(A,multiply([...h,1],B)),next=multiply(H,old),p=decompose(next);
 if(!sane(p)||p.w/pose.w<.80||p.w/pose.w>1.24||p.h/pose.h<.80||p.h/pose.h>1.24||Math.abs(p.ang-pose.ang)>.22||Math.abs(p.px-(pose.px||0))>.10||Math.abs(p.py-(pose.py||0))>.10)return multiply(sim,old);
 const err=m=>inliers.reduce((z,q)=>{const v=project(m,q.x,q.y);return z+Math.min(5,Math.hypot(v.x-q.u,v.y-q.v));},0);
 return err(H)<err(sim)*.92?next:multiply(sim,old);
}
