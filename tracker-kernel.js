/* Mushroom planar tracker v0.3. Uses JSFeat primitives (MIT); orchestration is application code. */
(function(scope){
const J=scope.jsfeat;
const keypointPool=[];
const project=(H,x,y)=>{const z=H[6]*x+H[7]*y+H[8];return {x:(H[0]*x+H[1]*y+H[2])/z,y:(H[3]*x+H[4]*y+H[5])/z}};
const pop=n=>{n-=n>>>1&0x55555555;n=(n&0x33333333)+(n>>>2&0x33333333);return ((n+(n>>>4)&0x0f0f0f0f)*0x01010101)>>>24};
function gray(rgba,w,h){const m=new J.matrix_t(w,h,J.U8_t|J.C1_t);J.imgproc.grayscale(rgba,w,h,m);return m}
function orientation(m,x,y){let a=0,b=0;const d=m.data,w=m.cols;for(let v=-12;v<=12;v++){const bound=Math.floor(Math.sqrt(144-v*v));for(let u=-bound;u<=bound;u++){const val=d[(y+v)*w+x+u];a+=u*val;b+=v*val}}return Math.atan2(b,a)}
function features(m,limit=450){const smooth=new J.matrix_t(m.cols,m.rows,J.U8_t|J.C1_t);J.imgproc.gaussian_blur(m,smooth,5);while(keypointPool.length<m.cols*m.rows)keypointPool.push(new J.keypoint_t());const pts=keypointPool;J.yape06.laplacian_threshold=22;J.yape06.min_eigen_value_threshold=20;const n=J.yape06.detect(smooth,pts,18);const sorted=pts.slice(0,n).sort((a,b)=>b.score-a.score);const bins=new Uint16Array(48),chosen=[];for(const p of sorted){const bin=Math.min(5,Math.floor(p.y/m.rows*6))*8+Math.min(7,Math.floor(p.x/m.cols*8));if(bins[bin]>=Math.ceil(limit/32))continue;bins[bin]++;const point=new J.keypoint_t(p.x,p.y,p.score);point.angle=orientation(smooth,p.x,p.y);chosen.push(point);if(chosen.length>=limit)break}const desc=new J.matrix_t(32,Math.max(1,chosen.length),J.U8_t|J.C1_t);if(chosen.length)J.orb.describe(smooth,chosen,chosen.length,desc);return {pts:chosen,desc,bins}}
function estimate(from,to,tw,th,fw,fh){const n=from.length;if(n<10)return null;const H=new J.matrix_t(3,3,J.F32_t|J.C1_t),mask=new J.matrix_t(n,1,J.U8_t|J.C1_t),kernel=new J.motion_model.homography2d();if(!J.motion_estimator.ransac(new J.ransac_params_t(4,3,.5,.995),kernel,from,to,n,H,mask,600))return null;const a=[],b=[];for(let i=0;i<n;i++)if(mask.data[i]){a.push(from[i]);b.push(to[i])}if(a.length<10||a.length/n<.3)return null;kernel.run(a,b,H,a.length);const h=Array.from(H.data).slice(0,9);if(!h.every(Number.isFinite))return null;const corners=[[0,0],[tw,0],[tw,th],[0,th]].map(p=>project(h,...p));if(corners.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<-.6*fw||p.x>1.6*fw||p.y<-.6*fh||p.y>1.6*fh))return null;let area=0,sign=0;for(let i=0;i<4;i++){const p=corners[i],q=corners[(i+1)%4],r=corners[(i+2)%4];area+=p.x*q.y-q.x*p.y;const cross=(q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x);if(sign&&Math.sign(cross)!==sign)return null;sign=Math.sign(cross)}area=Math.abs(area)/2;if(area<fw*fh*.008||area>fw*fh*1.8)return null;const xmin=Math.min(...a.map(p=>p.x)),xmax=Math.max(...a.map(p=>p.x)),ymin=Math.min(...a.map(p=>p.y)),ymax=Math.max(...a.map(p=>p.y));const coverage=(xmax-xmin)*(ymax-ymin)/(tw*th);if(coverage<.07)return null;let error=0;for(let i=0;i<a.length;i++){const p=project(h,a[i].x,a[i].y);error+=(p.x-b[i].x)**2+(p.y-b[i].y)**2}error=Math.sqrt(error/a.length);if(error>3.5)return null;const confidence=Math.min(1,a.length/45)*.4+Math.min(1,coverage/.5)*.3+Math.max(0,1-error/4)*.3;return {H:h,corners,from:a,to:b,inliers:a.length,error,coverage,confidence}}
class Tracker{
 constructor(){this.levels=[];this.prev=null;this.lock=null;this.lastDetection=-Infinity;this.frame=0}
 compile(rgba,w,h){this.w=w;this.h=h;this.levels=[];this.prev=null;this.lock=null;this.lastDetection=-Infinity;this.lastVerified=-Infinity;const base=gray(rgba,w,h);for(const scale of [1,.75,.5,.35]){const mw=Math.round(w*scale),mh=Math.round(h*scale);if(Math.min(mw,mh)<55)continue;const m=new J.matrix_t(mw,mh,J.U8_t|J.C1_t);if(scale===1)m.data.set(base.data);else J.imgproc.resample(base,m,mw,mh);const f=features(m,350);f.pts=f.pts.map(p=>({x:p.x*w/mw,y:p.y*h/mh}));this.levels.push(f)}const first=this.levels[0];const occupied=Array.from(first.bins).filter(x=>x>0).length;return {features:this.levels.reduce((a,l)=>a+l.pts.length,0),coverage:occupied/48,points:first.pts,levels:this.levels.length}}
 detect(m,fw,fh){const f=features(m,500),query=f.desc.buffer.i32;let candidates=[];for(let i=0;i<f.pts.length;i++){let best=257,second=257,bi=-1,bl=-1;for(let l=0;l<this.levels.length;l++){const level=this.levels[l],d=level.desc.buffer.i32;for(let j=0;j<level.pts.length;j++){let dist=0;for(let k=0;k<8;k++)dist+=pop(query[i*8+k]^d[j*8+k]);if(dist<best){second=best;best=dist;bi=j;bl=l}else if(dist<second)second=dist}}if(best<65&&best<second*.78)candidates.push({i,bi,bl,best})}candidates.sort((a,b)=>a.best-b.best);const used=new Set(),a=[],b=[];for(const c of candidates){const p=this.levels[c.bl].pts[c.bi],key=Math.round(p.x/5)+','+Math.round(p.y/5);if(used.has(key))continue;used.add(key);a.push(p);b.push(f.pts[c.i])}return estimate(a,b,this.w,this.h,fw,fh)}
 flow(current,fw,fh){if(!this.prev||!this.lock||this.prev.data[0].cols!==fw||this.prev.data[0].rows!==fh)return null;const old=this.lock.to,n=Math.min(90,old.length),a=new Float32Array(n*2),b=new Float32Array(n*2),back=new Float32Array(n*2),ok=new Uint8Array(n),ok2=new Uint8Array(n);for(let i=0;i<n;i++){a[2*i]=old[i].x;a[2*i+1]=old[i].y}J.optical_flow_lk.track(this.prev,current,a,b,n,21,25,ok,.01,.001);J.optical_flow_lk.track(current,this.prev,b,back,n,21,25,ok2,.01,.001);const from=[],to=[];for(let i=0;i<n;i++)if(ok[i]&&ok2[i]&&Math.hypot(a[2*i]-back[2*i],a[2*i+1]-back[2*i+1])<1.5&&b[2*i]>0&&b[2*i]<fw&&b[2*i+1]>0&&b[2*i+1]<fh){from.push(this.lock.from[i]);to.push({x:b[2*i],y:b[2*i+1]})}return estimate(from,to,this.w,this.h,fw,fh)}
 process(rgba,w,h,time){
  const start=performance.now();
  if(!this.buffers||this.bufferWidth!==w||this.bufferHeight!==h){
   this.buffers=[new J.pyramid_t(3),new J.pyramid_t(3)];
   for(const p of this.buffers)p.allocate(w,h,J.U8_t|J.C1_t);
   this.grayBuffer=new J.matrix_t(w,h,J.U8_t|J.C1_t);
   this.bufferWidth=w;this.bufferHeight=h;this.bufferIndex=0;
   this.prev=null;this.lock=null;this.lastDetection=-Infinity;this.lastVerified=-Infinity;
  }
  const m=this.grayBuffer;J.imgproc.grayscale(rgba,w,h,m);
  const pyr=this.buffers[this.bufferIndex];this.bufferIndex=1-this.bufferIndex;pyr.build(m,false);
  let result=this.flow(pyr,w,h),mode='FLOW';
  const sinceDetect=time-this.lastDetection;
  if((!result&&sinceDetect>=120)||sinceDetect>=850){
   const found=this.detect(m,w,h);this.lastDetection=time;
   if(found&&!result){result=found;mode='DETECT';this.lastVerified=time}
   else if(found){
    // Use re-detection as verification. It has integer-pixel feature positions;
    // replacing a healthy subpixel lock here causes periodic jumps.
    const delta=Math.sqrt(found.corners.reduce((sum,p,i)=>sum+(p.x-result.corners[i].x)**2+(p.y-result.corners[i].y)**2,0)/4);
    const span=Math.hypot(result.corners[0].x-result.corners[2].x,result.corners[0].y-result.corners[2].y);
    const movement=this.lock?Math.sqrt(result.corners.reduce((sum,p,i)=>sum+(p.x-this.lock.corners[i].x)**2+(p.y-this.lock.corners[i].y)**2,0)/4):0;
    if(delta<=Math.max(3,span*.035)){
     this.lastVerified=time;
     const thin=result.inliers<18||result.coverage<.18;
     if((thin&&found.inliers>=result.inliers+5&&delta<=3)||
        (movement>1.3&&found.confidence>=result.confidence-.10&&delta<=Math.max(4,span*.022))){
      result=found;mode='RESEED';
     }
    }
   }
  }
  if(result&&time-(this.lastVerified??-Infinity)>2600)result=null;
  this.prev=pyr;this.lock=result;this.frame++;
  return result?{...result,mode,ms:performance.now()-start,frame:this.frame}:{mode:'SEARCH',ms:performance.now()-start,frame:this.frame};
 }
 reset(){this.prev=null;this.lock=null;this.lastDetection=-Infinity;this.lastVerified=-Infinity;}

}
scope.MushroomTracker={Tracker,estimate,project};
})(typeof self!=='undefined'?self:globalThis);
