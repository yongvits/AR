import {makePlaneRenderer} from './plane-render.mjs?v=record7';
import {inverse} from './projective.mjs?v=1.31';
import {makeBeanField,projectBeans} from './soy-beans.mjs?v=1.28';
import {smooth} from './motion.mjs?v=1.21';
export const smileEnvelope=age=>smooth(0,.24,age)*(1-smooth(1.65,2.48,age));
// Local animation only: the cream sticker base stays locked to the image target.
const pulse=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t));
export function logoPlayMotion(t,smileAge=Infinity,still=false){
 if(still)return {capY:0,capRoll:0,capSize:1,wordY:0,wordRoll:0,wordSize:1,blink:0};
 const phase=((t%6.4)+6.4)%6.4, settle=smooth(0,.75,t);
 const capPop=pulse(.55,.86,.98,1.54,phase);
 const capReturn=pulse(1.37,1.53,1.60,1.85,phase);
 const lettering=pulse(.95,1.24,1.40,1.96,phase);
 const letterReturn=pulse(1.78,1.94,2.03,2.27,phase);
 const react=pulse(0,.18,.34,.90,smileAge);
 const wordReact=pulse(.10,.34,.47,1.02,smileAge);
 const blink=Math.max(pulse(2.55,2.61,2.66,2.75,phase),
                       pulse(2.84,2.90,2.95,3.04,phase),
                       pulse(5.08,5.14,5.20,5.31,phase))*settle;
 return {
  capY:(-.45*Math.sin(t*2.15)-3.8*capPop+.9*capReturn-2.9*react)*settle,
  capRoll:(.017*capPop-.006*capReturn+.013*react)*settle,
  capSize:1+.008*capPop+.006*react,
  wordY:(-.4*Math.sin(t*1.99)-2.7*lettering+.75*letterReturn-2.2*wordReact)*settle,
  wordRoll:(-.014*lettering+.012*wordReact)*settle,
  wordSize:1+.014*lettering+.009*wordReact,
  blink
 };
}
export function localLogoPoint(p,x,y){
 if(!p||!p.fw||!p.fh)return null;
 if(p.projective)return inverse(p.projective,x,y);
 const dx=x-p.x,dy=y-p.y,cr=Math.cos(p.roll),sr=Math.sin(p.roll),cy=Math.cos(p.yaw);
 const localY=-sr*dx+cr*dy;
 const xx=(cr*dx+sr*dy-(p.shear||0)*localY)/cy;
 const yy=(localY-Math.sin(p.pitch)*Math.sin(p.yaw)*xx)/Math.cos(p.pitch);
 return {u:126+xx*252/p.fw,v:178+yy*356/p.fh};
}
export function faceHit(p,x,y){const q=localLogoPoint(p,x,y);return !!q&&((q.u-143)/40)**2+((q.v-218)/36)**2<=1;}

// Art is partitioned from the original isolated print, not redrawn.
export function makeScene(canvas){
 const screen=canvas.getContext('2d',{alpha:true});let ctx=screen;
 if(!screen)throw Error('Canvas unavailable');
 let plane=null,local=null;const margin=72,lw=252+2*margin,lh=356+2*margin;
 const dpr=Math.min(devicePixelRatio||1,1.8), reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const img=new Image(), names=['shell','head','hat','eyeL','eyeR','wordmark'];
 let strips={},ready=false,viewW=0,viewH=0,hit=null,plate=null,livePlate=null,steamSprite=null,hitMask=null,faceBlush=null;
 function interpolation(x,p){
  if(x<p[0][0])return p[0][1];
  for(let j=1;j<p.length;j++){const [u,v]=p[j];if(x<=u){const [a,b]=p[j-1];return b+(v-b)*(x-a)/(u-a);}}
  return p.at(-1)[1];
 }
 const hatLine=[[0,144],[65,144],[90,151],[130,151],[160,143],[181,130],[252,124]];
 // Classify whole connected ink shapes instead of cutting through letters or the chin.
 function regions(alpha,w,h){
  const ids=new Uint8Array(w*h),queue=new Int32Array(w*h),beanSeed=Math.floor(h*93/356)*w+Math.floor(w*110/252);
  for(let i=0;i<alpha.length;i++){
   if(ids[i]||alpha[i]<.30)continue;
   let count=1,top=h,left=w,right=0,bean=false;
   ids[i]=255;queue[0]=i;
   for(let n=0;n<count;n++){
    const j=queue[n],x=j%w,y=(j/w)|0;
    top=Math.min(top,y);left=Math.min(left,x);right=Math.max(right,x);if(j===beanSeed)bean=true;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const k=j+dy*w+dx;
     if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h||ids[k]||alpha[k]<.30)continue;
     ids[k]=255;queue[count++]=k;
    }
   }
   const y=top*356/h,x=(left+right)*126/w;
   const region=count<8?255:bean?5:y<150?1:y>=225?4:y>=180?(x<143?2:3):1;
   for(let n=0;n<count;n++)ids[queue[n]]=region;
  }
  return ids;
 }
 // Match the current printed brand colors. Keep the tracking bitmap unchanged.
 const gold=[211,166,49],goldRim=[156,116,25];
 const ink=[31,31,30],inkRim=[13,14,14];
 function fullCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 img.onload=()=>{
  const w=img.naturalWidth,h=img.naturalHeight,src=fullCanvas(w,h),s=src.getContext('2d',{willReadFrequently:true});
  s.drawImage(img,0,0);
  const rgba=s.getImageData(0,0,w,h).data,alpha=new Float32Array(w*h);
  for(let i=0;i<alpha.length;i++)alpha[i]=Math.min(1,Math.max(0,(245-Math.min(rgba[i*4],rgba[i*4+1],rgba[i*4+2]))/150));
  const ids=regions(alpha,w,h);
  // Solid die-cut backing fills the face, hat ring and letter counters so the
  // printed mark underneath is never visible through the animated eyes/text.
  // It follows the outline of the real logo, with a small cream border.
  const unit=w/252,pad=Math.round(26*unit),radius=Math.round(8*unit),pw=w+pad*2,ph=h+pad*2;
  const left=new Int16Array(h),right=new Int16Array(h);
  for(let y=0;y<h;y++){
   left[y]=w;right[y]=-1;
   for(let x=0;x<w;x++){const i=y*w+x;if(ids[i]>0&&ids[i]!==255&&alpha[i]>.30){left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x);}}
  }
  const silhouette=(r,fill)=>{
   const c=fullCanvas(pw,ph),g=c.getContext('2d');
   g.fillStyle=fill(g);
   // Circular dilation of the complete outer silhouette (no interior holes).
   for(let y=0;y<ph;y++){
    let lo=pw,hi=-1;
    for(let dy=-r;dy<=r;dy++){
     const yy=y-pad+dy;if(yy<0||yy>=h||right[yy]<0)continue;
     const d=Math.sqrt(r*r-dy*dy);lo=Math.min(lo,left[yy]+pad-d);hi=Math.max(hi,right[yy]+pad+d);
    }
    if(hi>=lo)g.fillRect(lo,y,hi-lo+1,1);
   }
   return c;
  };
  const edge=silhouette(radius+Math.ceil(unit),()=> '#b5afa2');
  const fillCream=g=>{const col=g.createLinearGradient(0,pad,0,h+pad);col.addColorStop(0,'#ffffff');col.addColorStop(.58,'#ffffff');col.addColorStop(1,'#f2f0ea');return col;};
  const cream=silhouette(radius,fillCream);
  // Hit test the exact opaque die-cut silhouette, including the hat, face and
  // wordmark. The shadow and the detached soybeans are not interactive targets.
  hitMask={data:cream.getContext('2d').getImageData(0,0,pw,ph).data,w:pw,h:ph,pad,artW:w,artH:h};
  // Flood the real negative-space face from a known interior point. Fill the
  // enclosed eye gaps row by row so replaced expressions never reveal cream
  // spots. The blush is drawn behind the gold hair, preserving its exact edge.
  const faceArea=new Uint8Array(w*h),q=new Int32Array(w*h);
  const xMin=Math.floor(w*100/252),xMax=Math.ceil(w*182/252),yMin=Math.floor(h*164/356),yMax=Math.ceil(h*245/356);
  const sx=Math.floor(w*145/252),sy=Math.floor(h*225/356),seed=sy*w+sx;
  let count=1;q[0]=seed;faceArea[seed]=1;
  for(let i=0;i<count;i++){
   const k=q[i],x=k%w,y=(k/w)|0;
   for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const nx=x+dx,ny=y+dy,j=ny*w+nx;
    if(nx<xMin||nx>=xMax||ny<yMin||ny>=yMax||faceArea[j]||alpha[j]>.38)continue;
    faceArea[j]=1;q[count++]=j;
   }
  }
  faceBlush=fullCanvas(w,h);const blush=faceBlush.getContext('2d');
  const rose=blush.createLinearGradient(0,h*180/356,0,h*261/356);
  rose.addColorStop(0,'#ffc6ad');rose.addColorStop(.56,'#ffad96');rose.addColorStop(1,'#ee7e75');
  blush.fillStyle=rose;
  for(let y=yMin;y<yMax;y++){
   let min=w,max=-1;
   for(let x=xMin;x<xMax;x++)if(faceArea[y*w+x]){min=Math.min(min,x);max=Math.max(max,x);}
   if(max>=min)blush.fillRect(min-1,y,max-min+3,1);
  }
  blush.globalCompositeOperation='source-atop';
  for(const [cx,cy] of [[120,218],[166,216]]){
   const x=cx*w/252,y=cy*h/356,r=17*w/252;
   const g=blush.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba(225,62,77,.82)');g.addColorStop(.55,'rgba(236,91,89,.52)');g.addColorStop(1,'rgba(240,117,106,0)');
   blush.fillStyle=g;blush.fillRect(x-r,y-r,r*2,r*2);
  }
  blush.globalCompositeOperation='source-over';
  // Cache the shadow and beveled edge at image-load time, not on every camera frame.
  plate=fullCanvas(pw,ph);const pg=plate.getContext('2d');
  pg.shadowColor='rgba(25,25,23,.30)';pg.shadowBlur=8*unit;pg.shadowOffsetY=4*unit;
  pg.drawImage(edge,0,3*unit);pg.shadowColor='transparent';pg.shadowBlur=0;
  pg.drawImage(edge,0,0);pg.drawImage(cream,0,0);
  plate.pad=pad;plate.logicalScale=1/unit;
  // Slightly extend the stationary matte only in the camera view to cover
  // subpixel registration errors and the printed edge during cap motion.
  livePlate=fullCanvas(pw,ph);const lg=livePlate.getContext('2d');
  const liveRadius=Math.round(12*unit);
  lg.drawImage(silhouette(liveRadius+Math.ceil(unit),()=> '#b5afa2'),0,0);
  lg.drawImage(silhouette(liveRadius,fillCream),0,0);
  livePlate.pad=pad;livePlate.logicalScale=1/unit;
  const paths=Object.fromEntries(names.map(name=>[name,{face:s.createImageData(w,h),rim:s.createImageData(w,h)}]));
  // The approved colored artwork provides the exact color and contours.
  // Remove only its white background; preserve black and gold pixels.
  const fill=(layer,i,a,brightness,colorWeight=0)=>{
   if(a===0)return;
   const f=layer.face.data,r=layer.rim.data;
   const opacity=Math.max(.01,a/255);
   for(let k=0;k<3;k++){
    const v=rgba[i+k];
    f[i+k]=opacity>.995?v:Math.max(0,Math.min(255,(v-255*(1-opacity))/opacity));
    r[i+k]=Math.round(f[i+k]*.65);
   }
   f[i+3]=r[i+3]=a;
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,px=x*252/w,py=y*356/h;
   function sample(dx,dy){return alpha[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))];}
   const soft=(sample(-1,-1)+sample(1,-1)+sample(-1,1)+sample(1,1)+2*(sample(-1,0)+sample(1,0)+sample(0,1)+sample(0,-1))+4*alpha[i])/16;
   const a=Math.round(255*Math.max(0,Math.min(1,(soft-.12)/.76)));
   const shine=Math.max(0,Math.min(21,(soft-(sample(0,-1)+sample(-1,0))*.5)*66));
   if(!a)continue;
   let id=ids[i],best=Infinity;
   if(!id)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const nx=x+dx,ny=y+dy,d2=dx*dx+dy*dy;
    if(nx<0||nx>=w||ny<0||ny>=h||d2>=best)continue;
    const v=ids[ny*w+nx];if(v){id=v;best=d2;}
   }
   if(!id||id===255)continue;
   if(id!==1&&id!==5){fill(paths[id===2?'eyeL':id===3?'eyeR':'wordmark'],i*4,a,shine);continue;}
   const bean=id===5?1:0;
   fill(paths.shell,i*4,a,shine,bean);
   // Same original ink on both sides of the hidden seam. There is no sidewall
   // on that internal cut, only on the complete original silhouette.
   const seam=interpolation(px,hatLine);
   const taper=smooth(42,68,px)*(1-smooth(175,193,px));
   if(id===1&&py>=seam-(1+7*taper))fill(paths.head,i*4,a,shine);
   if(id===5||py<seam)fill(paths.hat,i*4,a,shine,bean);

  }
  for(const name of names){
   const f=fullCanvas(w,h),r=fullCanvas(w,h);
   f.getContext('2d').putImageData(paths[name].face,0,0);r.getContext('2d').putImageData(paths[name].rim,0,0);
   strips[name]={face:f,rim:r};
  }
  const pathSprite=(path,faceColor,rimColor,line=0)=>{
   const raster=color=>{
    const c=fullCanvas(504,712),g=c.getContext('2d');g.scale(2,2);
    g.fillStyle=g.strokeStyle=color;g.lineWidth=line;g.lineCap=g.lineJoin='round';
    if(line)g.stroke(path);else g.fill(path);
    return c;
   };
   return {face:raster(faceColor),rim:raster(rimColor)};
  };
  for(const [name,x,y] of [['happyL',127,204],['happyR',163,202]]){
   const path=new Path2D();path.moveTo(x-7,y+2);path.quadraticCurveTo(x,y-7,x+7,y+2);
   strips[name]=pathSprite(path,`rgb(${ink.join(',')})`,`rgb(${inkRim.join(',')})`,3.3);
  }
  strips.mouth=pathSprite(new Path2D('M122 215 Q145 222 166 213 C161 239 129 239 122 215Z'),`rgb(${ink.join(',')})`,`rgb(${inkRim.join(',')})`);
  // Original small gold shapes, not emoji overlays; all expressions retain relief.
  for(const [name,x,y,side] of [['angryL',127,204,1],['angryR',163,202,-1]]){
   const path=new Path2D();
   path.moveTo(x-8,y-10-4*side);path.lineTo(x+8,y-10+4*side);
   path.moveTo(x-7,y-1-2*side);path.quadraticCurveTo(x,y+3,x+7,y-1+2*side);
   strips[name]=pathSprite(path,`rgb(${ink.join(',')})`,`rgb(${inkRim.join(',')})`,4.2);
  }
  strips.angryMouth=pathSprite(new Path2D('M128 223 Q145 211 159 223'),`rgb(${ink.join(',')})`,`rgb(${inkRim.join(',')})`,4.8);
  // Bake one soft, shaded steam cloud; reuse it for each rising puff.
  steamSprite=fullCanvas(128,104);const sg=steamSprite.getContext('2d');
  for(const [cx,cy,r] of [[40,61,34],[65,39,36],[91,60,31],[62,73,29]]){
   const grad=sg.createRadialGradient(cx-5,cy-7,r*.1,cx,cy,r);
   grad.addColorStop(0,'rgba(255,255,251,.98)');grad.addColorStop(.58,'rgba(250,246,235,.86)');grad.addColorStop(.82,'rgba(219,209,197,.52)');grad.addColorStop(1,'rgba(210,201,190,0)');
   sg.fillStyle=grad;sg.beginPath();sg.arc(cx,cy,r,0,Math.PI*2);sg.fill();
  }
  ready=true;
 };
 img.src=new URL('./mascot-art.webp?v=1.29',import.meta.url).href;
 const beanField=makeBeanField();
 function steam(age,still){
  if(!steamSprite||!Number.isFinite(age)||age<0||age>=2.8)return;
  for(const side of [-1,1])for(let i=0;i<3;i++){
   const start=.06+i*.47+(side===1?.13:0);
   const p=still?.40:(age-start)/1.40;
   if(p<=0||p>=1)continue;
   const a=smooth(0,.14,p)*(1-smooth(.60,1,p))*(1-smooth(2.35,2.8,age));
   const width=42+51*p,xx=126+side*(103+32*p+Math.sin(p*5+i)*4),yy=102-105*p;
   ctx.save();ctx.globalAlpha*=a*.88;ctx.translate(xx,yy);ctx.rotate(side*(-.12+.20*p));
   ctx.drawImage(steamSprite,-width/2,-width*.41,width,width*.82);ctx.restore();
  }
 }
 function draw({w,h,x,y,scale,aspect=1,shear=0,projective=null,ang,t,visible,live,yaw=0,pitch=0,opacity=1,dt=16.7,smileAge=Infinity,tapAge=Infinity,angerAge=Infinity}){
  ctx=screen;
  if(w!==viewW||h!==viewH){viewW=w;viewH=h;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(!ready||!visible){hit=null;if(canvas.dataset.smile!=='off')canvas.dataset.smile='off';return;}
  const still=reduce.matches,p=still?1:smooth(0,.92,t),sway=still||live?0:Math.sin(t*1.60)*.019*p;
  const over=still?0:smooth(.24,.56,t)*(1-smooth(.56,1.18,t));
  const grow=live?1:.76+.24*p+.048*over;
  const fw=scale*1.65*grow,fh=fw*356/252*(live?aspect:1),lift=still||live?0:(1-p)*scale*.35+Math.sin(t*1.84)*scale*.030*p;
  const atY=(live?y:Math.max(y,fh*.5+10))+lift;
  hit=opacity>.4?{x,y:atY,roll:ang+sway,yaw,pitch,fw,fh,shear:live?shear:0,projective:live?projective:null}:null;
  const angry=Number.isFinite(angerAge)&&angerAge>=0&&angerAge<2.5;
  const grin=angry?0:smileEnvelope(smileAge);
  const smileState=grin>.015?'on':'off';if(canvas.dataset.smile!==smileState)canvas.dataset.smile=smileState;
  canvas.dataset.expression=angry?'angry':grin>.015?'smile':'neutral';
  const particles=projectBeans(still?1.85:t,fw,fh,x,atY,ang+sway,yaw,pitch,live).map(p=>({...p,alpha:p.alpha*opacity}));
  beanField.draw(ctx,w,h,particles,false);
  const warped=live&&projective;
  if(warped){
   if(!local){local=fullCanvas(Math.round(lw*1.5),Math.round(lh*1.5));plane=makePlaneRenderer();}
   ctx=local.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,local.width,local.height);
   ctx.setTransform(local.width/lw,0,0,local.height/lh,margin*local.width/lw,margin*local.height/lh);
   ctx.save();ctx.globalAlpha=opacity;
  }else{
   ctx.save();ctx.globalAlpha=opacity;ctx.translate(x,atY);ctx.rotate(ang+sway);
   if(live)ctx.transform(1,0,shear,1,0,0);
   const cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
   ctx.transform(cy,sp*Math.sin(yaw),0,cp,0,0);
   ctx.scale(fw/252,fh/356);ctx.translate(-126,-178);
  }
  const cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  function layer(name,{x=126,y=178,dy=0,rot=0,sy=1,size=1,depth=0,thickness=0,front=true,opacityScale=1,cap=false}={}){
   const v=strips[name];ctx.save();ctx.globalAlpha*=opacityScale;
   const dx0=Math.tan(yaw)*depth,dy0=-Math.tan(pitch)*depth/cy;
   const dxz=cap?Math.max(-1.2,Math.min(1.2,dx0)):dx0,dyz=cap?Math.max(-.9,Math.min(.9,dy0)):dy0;
   ctx.translate(x+dxz,y+dy+dyz);ctx.rotate(rot);const relief=size*(1+depth*.0016);
   ctx.scale(relief,sy*relief);ctx.translate(-x,-y);
   if(thickness){
    // Subpixel projection steps leave a continuous sidewall even at steep turns.
    const dx=-Math.tan(yaw)+.13,dy=Math.tan(pitch)/cy+.24;
    const steps=Math.max(1,Math.ceil(thickness*Math.hypot(cy*dx,sp*Math.sin(yaw)*dx+cp*dy)*(fw/252)*dpr/.64));
    for(let j=steps;j>0;j--){
     const z=thickness*j/steps;
     ctx.drawImage(v.rim,dx*z,dy*z,252,356);
    }
   }
   if(front)ctx.drawImage(v.face,0,0,252,356);ctx.restore();
  }
  steam(angerAge,still);
  const backing=live?livePlate:plate;
  if(backing)ctx.drawImage(backing,-backing.pad*backing.logicalScale,-backing.pad*backing.logicalScale,backing.width*backing.logicalScale,backing.height*backing.logicalScale);
  // Keep the cream backing exactly on the tracked print, so the gentle bounce
  // of the golden foreground cannot reveal or duplicate the original logo.
  const jump=still?0:-6.2*pulse(0,.15,.19,.36,tapAge)+1.8*pulse(.29,.40,.44,.58,tapAge)-.65*pulse(.50,.57,.61,.70,tapAge);
  const shake=still||!angry?0:1.5*Math.sin(angerAge*32)*(1-smooth(.20,.58,angerAge));
  ctx.save();ctx.translate(shake,jump);
  layer('shell',{thickness:5,front:false});
  if(angry&&faceBlush){ctx.save();ctx.globalAlpha*=still?1:smooth(0,.17,angerAge)*(1-smooth(2.1,2.46,angerAge));ctx.drawImage(faceBlush,0,0,252,356);ctx.restore();}
  layer('head');
  const play=logoPlayMotion(t,angry?Infinity:smileAge,still);
  layer('hat',{x:126,y:145,dy:play.capY,rot:play.capRoll,size:play.capSize,depth:1,cap:true});
  const blink=play.blink, eye=1-.88*blink;
  if(!angry&&grin<.995){
   const sy=eye*(1-.8*grin),opacityScale=1-grin,thickness=blink<.34?2:0;
   layer('eyeL',{x:127,y:204,sy,thickness,depth:4,opacityScale});
   layer('eyeR',{x:163,y:202,sy,thickness,depth:4,opacityScale});
  }
  if(!angry&&grin>.002){
   const depth=4.6+.8*grin,opacityScale=grin;
   layer('happyL',{x:127,y:204,depth,thickness:2.4,opacityScale});
   layer('happyR',{x:163,y:202,depth,thickness:2.4,opacityScale});
   layer('mouth',{x:145,y:220,depth,thickness:2.7,opacityScale,size:still?1:.72+.28*grin});
  }
  if(angry){
   const pop=still?1:.90+.10*smooth(0,.16,angerAge);
   layer('angryL',{x:127,y:204,depth:4.2,thickness:2.4,size:pop});
   layer('angryR',{x:163,y:202,depth:4.2,thickness:2.4,size:pop});
   layer('angryMouth',{x:145,y:220,depth:5.3,thickness:2.7,size:pop});
  }
  layer('wordmark',{x:126,y:277,dy:play.wordY,rot:play.wordRoll,size:play.wordSize,depth:3.1+.9*over,thickness:3.7});
  ctx.restore();
  ctx.restore();
  if(warped){ctx=screen;plane.draw(ctx,local,projective,w,h,margin,lw,lh);}
  beanField.draw(ctx,w,h,particles,true);
  if(particles.length&&canvas.dataset.beanRenderer!==beanField.mode)canvas.dataset.beanRenderer=beanField.mode;
 }
 function hitLogo(x,y){
  const q=localLogoPoint(hit,x,y);if(!q||!hitMask)return false;
  const u=Math.round(q.u*hitMask.artW/252+hitMask.pad),v=Math.round(q.v*hitMask.artH/356+hitMask.pad);
  if(u<0||v<0||u>=hitMask.w||v>=hitMask.h)return false;
  return hitMask.data[(v*hitMask.w+u)*4+3]>75;
 }
 return {draw,hitLogo,hitFace:(x,y)=>faceHit(hit,x,y)};
}
