export function projectPoint(H,x,y){const z=H[6]*x+H[7]*y+H[8];return {x:(H[0]*x+H[1]*y+H[2])/z,y:(H[3]*x+H[4]*y+H[5])/z}}
export function homography(from,to){const A=[],b=[];for(let i=0;i<4;i++){const {x,y}=from[i],u=to[i].x,v=to[i].y;A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}for(let i=0;i<8;i++){let p=i;for(let k=i+1;k<8;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];const d=A[i][i];if(Math.abs(d)<1e-9)return null;for(let j=i;j<8;j++)A[i][j]/=d;b[i]/=d;for(let k=0;k<8;k++)if(k!==i){const f=A[k][i];for(let j=i;j<8;j++)A[k][j]-=f*A[i][j];b[k]-=f*b[i]}}return [...b,1]}
export const profiles={stable:{cutoff:1,beta:.012},balanced:{cutoff:2,beta:.025},responsive:{cutoff:4,beta:.05}};
export class Stabilizer{
 constructor(){this.reset()}
 reset(){this.values=null;this.derivative=null;this.previous=null;this.time=null;this.hits=0;this.lastGood=-Infinity;this.state='SEARCHING'}
 update(corners,time,confidence=1,profile='balanced'){
 if(!corners){const age=time-this.lastGood;this.state=age<=180&&this.values?'DEGRADED':'LOST';if(age>180){this.hits=0;this.values=null;this.previous=null;this.time=null}return {state:this.state,corners:this.values?this.toCorners():null,opacity:this.values?Math.max(0,1-age/180):0}}
 if(time-this.lastGood>1500){this.values=null;this.hits=0;this.previous=null;this.time=null}
 const input=corners.flatMap(p=>[p.x,p.y]);if(this.values&&Math.hypot(...input.map((x,i)=>x-this.values[i]))/Math.sqrt(8)>90){this.values=null;this.hits=0;this.previous=null;this.time=null}
 const dt=Math.max(.001,Math.min(.2,this.time===null?1/30:(time-this.time)/1000)),p=profiles[profile]||profiles.balanced;
 if(!this.values){this.values=[...input];this.derivative=input.map(()=>0)}else for(let i=0;i<input.length;i++){const raw=(input[i]-this.previous[i])/dt,da=1/(1+1/(2*Math.PI*dt));this.derivative[i]+=da*(raw-this.derivative[i]);const cutoff=p.cutoff*(.6+.4*confidence)+p.beta*Math.abs(this.derivative[i]),a=1/(1+1/(2*Math.PI*cutoff*dt));this.values[i]+=a*(input[i]-this.values[i])}
 this.previous=input;this.time=time;this.lastGood=time;this.hits++;this.state=this.hits>=3?'TRACKING':'ACQUIRING';return {state:this.state,corners:this.toCorners(),opacity:this.state==='TRACKING'?1:0};
 }
 toCorners(){return Array.from({length:4},(_,i)=>({x:this.values[2*i],y:this.values[2*i+1]}))}
}
// Calibrated planar pose from H; initial implementation uses Gram–Schmidt, not IPPE.
export function poseFromH(H,tw,th,width,fw,fh,fov=55){const f=.5*fh/Math.tan(fov*Math.PI/360),cx=fw/2,cy=fh/2,s=tw/width;const c1=[H[0]*s,H[3]*s,H[6]*s],c2=[-H[1]*s,-H[4]*s,-H[7]*s],c3=[H[0]*tw/2+H[1]*th/2+H[2],H[3]*tw/2+H[4]*th/2+H[5],H[6]*tw/2+H[7]*th/2+H[8]];const inv=v=>[(v[0]-cx*v[2])/f,(v[1]-cy*v[2])/f,v[2]],dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),norm=a=>Math.hypot(...a),mul=(a,s)=>a.map(v=>v*s);let a=inv(c1),b=inv(c2),t=inv(c3),scale=2/(norm(a)+norm(b));if(t[2]<0)scale=-scale;t=mul(t,scale);a=mul(a,scale);b=mul(b,scale);a=mul(a,1/norm(a));const ab=dot(a,b);b=b.map((v,i)=>v-ab*a[i]);b=mul(b,1/norm(b));const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const flip=v=>[v[0],-v[1],-v[2]];if(![...a,...b,...t].every(Number.isFinite))return null;return {x:flip(a),y:flip(b),z:flip(c),position:flip(t)}}
