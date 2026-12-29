import {setBrandCaption,drawBrandMark} from './brand-lettering.mjs?v=1.9';
// All poses are drawn from the existing vector mascot. The same live canvas
// is used for on-screen AR and photo/video, so interactions are captured.
export const PAD_X=160,PAD_Y=148,PAD_BOTTOM=212,ART_RES=1.5;
const W=260,H=320,NS='http://www.w3.org/2000/svg';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),sin=Math.sin;
const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a),0,1);return q*q*(3-2*q)};
// The bread leaves the hands, travels along a long falling arc, dissolves,
// then materializes at its original held position. No reverse trajectory.
export function tossState(p){
 const q=clamp((p-.10)/.63,0,1),flying=p>=.10&&p<.76;
 const opacity=p<.10?1:p<.76?1-smooth(.52,.73,p):smooth(.82,.98,p);
 const lift=sin(Math.PI*smooth(0,.32,p))*(1-smooth(.45,.82,p));
 return {flying,opacity,dx:flying?120*Math.sqrt(q):0,dy:flying?(-520*q+870*q*q):0,angle:flying?1.13*q:0,reaction:lift};
}
const configs=[
 {src:'assets/mascot-run.svg',groups:['runlegs','croissant','torso','runhead'],head:'runhead',eyes:'runeyes',pastry:'croissant',legs:'runlegs',hand:'torso',headPivot:[690,610],legPivot:[500,925],pastryPivot:[530,680],eyesPivot:[625,483],handsPivot:[520,680]},
 {src:'assets/mascot-hug.svg',groups:['legs','head','pastry','hands'],head:'head',eyes:'eyes',pastry:'pastry',legs:'legs',hand:'hands',headPivot:[720,585],legPivot:[730,790],pastryPivot:[715,745],eyesPivot:[673,537],handsPivot:[715,805]}
];
async function svgImage(root,nodes){
 const x=root.cloneNode(false),box=root.getAttribute('viewBox').split(/\s+/).map(Number);
 x.setAttribute('width',box[2]);x.setAttribute('height',box[3]);
 for(const n of nodes)x.append(n.cloneNode(true));
 const source=new XMLSerializer().serializeToString(x),image=new Image();
 image.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(source)));
 await image.decode();
 // Rasterize each vector layer once rather than re-rendering SVG paths on every frame.
 const scale=Math.min(1,640/Math.max(box[2],box[3]));const raster=document.createElement('canvas');raster.width=Math.max(1,Math.round(box[2]*scale));raster.height=Math.max(1,Math.round(box[3]*scale));raster.getContext('2d').drawImage(image,0,0,raster.width,raster.height);return raster;
}
async function loadModel(config){
 const raw=await fetch(config.src+'?v=1.7').then(r=>{if(!r.ok)throw Error('Mascot artwork unavailable');return r.text()});
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml'),root=doc.documentElement,view=root.getAttribute('viewBox').split(/\s+/).map(Number),parent=root.querySelector('g');
 const mk=(...nodes)=>{const p=parent.cloneNode(false);for(const n of nodes)p.append(n.cloneNode(true));return svgImage(root,[p])};
 const layers={},head=doc.getElementById(config.head),eyes=doc.getElementById(config.eyes);
 const headWithout=head.cloneNode(true);headWithout.querySelector('#'+config.eyes)?.remove();
 const surprise=headWithout.cloneNode(true);
 if(config.head==='runhead'){
   for(const x of surprise.querySelectorAll('path'))if(x.getAttribute('d')?.startsWith('M656 578'))x.remove();
   const mouth=doc.createElementNS(NS,'ellipse');for(const [k,v] of Object.entries({cx:685,cy:586,rx:25,ry:23,fill:'#302723',stroke:'#232638','stroke-width':6}))mouth.setAttribute(k,v);surprise.append(mouth);
   const tongue=doc.createElementNS(NS,'ellipse');for(const [k,v] of Object.entries({cx:689,cy:597,rx:12,ry:6,fill:'#d88773',stroke:'none'}))tongue.setAttribute(k,v);surprise.append(tongue);
 }else{
   const mouth=doc.createElementNS(NS,'ellipse');for(const [k,v] of Object.entries({cx:687,cy:594,rx:17,ry:19,fill:'#302638',stroke:'#232638','stroke-width':5}))mouth.setAttribute(k,v);surprise.append(mouth);
 }
 const body=doc.createElementNS(NS,'g');
 const angry=headWithout.cloneNode(true);
 const face=angry.querySelector('path');face.setAttribute('fill','#eb8186');
 for(const x of angry.querySelectorAll('path'))if(x.getAttribute('d')?.startsWith('M656 578'))x.remove();
 const details=doc.createElementNS(NS,'g');details.setAttribute('fill','none');details.setAttribute('stroke-width',config.head==='runhead'?'9':'7');
 details.innerHTML=config.head==='runhead'?'<path d="M548 438 Q563 439 580 452 M667 473 Q681 465 697 461 M661 586 Q683 565 710 588"/>':'<path d="M615 504 Q628 505 643 517 M702 530 Q717 520 732 518 M667 593 Q686 576 705 594"/>';
 angry.append(details);
 // Smooth shoulder-to-wrist silhouettes follow the red guide. The two
 // narrow inward curves define sleeves without an outline across the shoulder.
 body.innerHTML='<path d="M650 633 C626 645 610 672 599 698 C585 722 578 750 578 782 L578 808 C607 826 630 824 655 822 C719 835 790 819 845 798 C846 769 839 737 825 714 C807 684 780 649 754 631 Q700 618 650 633 Z" fill="#f7eee0"/><path d="M643 693 C641 726 643 761 642 797 M778 684 C786 713 796 756 803 783" fill="none"/>';
 const promises=config.groups.map(async id=>{const node=doc.getElementById(id);if(id===config.head)layers[id]=await mk(headWithout);else layers[id]=await mk(node)});
 promises.push(mk(eyes).then(i=>layers.eyes=i),mk(surprise).then(i=>layers.surprise=i),mk(angry).then(i=>layers.angry=i));
 if(config.head==='runhead'){
   // Reconstruct only the area hidden under the arm in the original run
   // pose. Every visible segment uses the source palette, rounded 10px
   // dark outline and original curved cream highlights. One continuous
   // silhouette closes the pastry and the curved seams meet that outline.
   const full=doc.createElementNS(NS,'g');
   const seamTop="M433 393 Q485 377 581 387", seamMid="M379 501 Q479 500 590 500";
   const seamLower="M271 697 C327 750 421 816 487 849";
   const seamTip="M177 814 C168 850 180 934 244 974";
   const top="M433 393 Q420 342 450 298 Q491 260 555 325 Q579 349 581 387";
   const upperRight="Q610 433 590 500";
   const middleRight="C614 546 633 589 629 636 C625 716 552 798 500 836 Q491 843 487 849";
   const lowerRight="C501 864 491 888 465 908 C417 944 332 975 259 974 Q250 975 244 974";
   const tip="C200 970 157 940 117 910 Q74 890 98 861 Q125 840 177 814";
   const lowerLeft="C194 762 234 723 271 697";
   const middleLeft="C251 658 261 622 281 597 Q323 545 379 501";
   const upperLeft="Q368 427 433 393";
   const outline=top+" "+upperRight+" "+middleRight+" "+lowerRight+" "+tip+" "+lowerLeft+" "+middleLeft+" "+upperLeft+" Z";
   full.innerHTML=[
    '<path fill="#c88755" stroke="none" d="'+outline+'"/>',
    '<path fill="#b86e3e" stroke="none" d="'+seamTip+' '+tip+' Z"/>',
    '<path fill="#c88450" stroke="none" d="'+seamLower+' '+lowerRight+' C180 934 168 850 177 814 '+lowerLeft+' Z"/>',
    '<path fill="#c88755" stroke="none" d="'+seamMid+' '+middleRight+' C421 816 327 750 271 697 '+middleLeft+' Z"/>',
    '<path fill="#c88450" stroke="none" d="'+seamTop+' '+upperRight+' Q479 500 379 501 '+upperLeft+' Z"/>',
    '<path fill="#c88450" stroke="none" d="'+top+' Q485 377 433 393 Z"/>',
    '<path fill="none" d="'+outline+' '+seamTop+' '+seamMid+' '+seamLower+' '+seamTip+'"/>'
   ].join('');

   const highlight=doc.getElementById(config.pastry).lastElementChild.cloneNode(true);full.append(highlight);
   promises.push(mk(full).then(i=>layers.pastryFull=i));
 }
 if(config.head==='head'){promises.push(mk(body).then(i=>layers.body=i));const hands=doc.getElementById('hands');for(let j=0;j<hands.children.length;j++){const part=hands.cloneNode(false);part.append(hands.children[j].cloneNode(true));promises.push(mk(part).then(i=>layers['hand'+j]=i));}}
 await Promise.all(promises);
 const scale=Math.min(W/view[2],H/view[3]),fit={x:(W-view[2]*scale)/2,y:(H-view[3]*scale)/2,w:view[2]*scale,h:view[3]*scale};
 const pivot=p=>[fit.x+(p[0]-view[0])*scale,fit.y+(p[1]-view[1])*scale];
 return {...config,view,fit,scale,layers,pivot,headP:pivot(config.headPivot),legP:pivot(config.legPivot),pastryP:pivot(config.pastryPivot),eyeP:pivot(config.eyesPivot),handsP:pivot(config.handsPivot)};
}
export class MascotAnimator{
 constructor(canvas,text){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.text=text;this.models=[];this.id=1;this.acting=null;this.index=0;this.taps=[];this.tapPulse=-Infinity;this.active=false;this.raf=0;this.last=0;this.canvas.width=Math.round((W+PAD_X*2)*ART_RES);this.canvas.height=Math.round((H+PAD_Y+PAD_BOTTOM)*ART_RES);this.load=Promise.all(configs.map(loadModel)).then(m=>{this.models=m;this.ready=true;this.caption('HAVE A','BUTTER DAY!');this.draw(performance.now())});}
 setTarget(id){if(id!==this.id){this.id=id;this.acting=null;this.index=0;this.taps=[];this.caption('HAVE A','BUTTER DAY!')}this.start();}
 start(){if(this.active)return;this.active=true;const loop=t=>{if(!this.active)return;const fps=this.renderRate?.()||30,interval=fps>=60?15:28;if(!this.paused?.()&&t-this.last>=interval){this.draw(t);this.last=t;}this.raf=requestAnimationFrame(loop);};this.raf=requestAnimationFrame(loop);}
 stop(){this.active=false;cancelAnimationFrame(this.raf);this.acting=null;this.taps=[];this.tapPulse=-Infinity;}
 caption(a,b){setBrandCaption(this.text,a,b)}
 action(){if(!this.ready)return '';const now=performance.now();this.tapPulse=now;this.taps=this.taps.filter(t=>now-t<900);this.taps.push(now);
 const rapid=this.taps.length>=3||this.acting?.kind==='angry';
 const kind=rapid?'angry':['toss','dance','heart'][this.index++%3];
 if(rapid)this.taps=[];
 this.acting={kind,start:now,length:kind==='angry'?3100:kind==='toss'?3400:kind==='dance'?2200:1850};
 if(kind==='angry')this.caption('HEY!', "I'M MAD!");else if(kind==='toss')this.caption('OOPS!','BUTTER UP!');else if(kind==='dance')this.caption('LET’S','BUTTER DANCE!');else this.caption('LOVE A','BUTTER DAY!');return kind;
 }

 draw(t){
 const m=this.models[this.id];if(!m)return;let x=this.ctx;x.setTransform(ART_RES,0,0,ART_RES,0,0);x.clearRect(0,0,W+PAD_X*2,H+PAD_Y+PAD_BOTTOM);x.translate(PAD_X,PAD_Y);
 let kind=this.acting?.kind||'idle',progress=this.acting?clamp((t-this.acting.start)/this.acting.length,0,1):0;
 if(this.acting&&progress>=1){this.acting=null;kind='idle';progress=0;this.caption('HAVE A','BUTTER DAY!')}
 let local=t/1000,beat=sin(local*3.1), headA=sin(local*1.6)*.035,legA=sin(local*4)*.025,handA=0,pastryY=-3*beat,pastryX=0,pastryA=.02*beat,eyeY=1,eyeX=1,bodyJ=0,bodyA=0,bodyScale=1,breadAlpha=1,flying=false,reaction=0;
 const blink=local%4.3;eyeY=blink>2.5&&blink<2.65?.12:1;
 if(kind==='toss'){const st=tossState(progress);flying=st.flying;breadAlpha=st.opacity;reaction=st.reaction;pastryX=(this.id===0?-1:1)*st.dx;pastryY=st.dy;pastryA=(this.id===0?-1:1)*st.angle;headA=-.09*reaction;legA=.05*sin(progress*Math.PI*2);bodyJ=-9*reaction;eyeX=1.15;eyeY=1.23;}

 if(kind==='angry'){const shake=sin(progress*42*Math.PI);headA=.045*shake;bodyA=.025*shake;bodyJ=-3*Math.abs(shake);legA=.035*shake;eyeY=.68;pastryA=.035*shake;}
 if(kind==='dance'){let wave=sin(progress*8*Math.PI),bounce=Math.abs(wave);bodyJ=-15*bounce;bodyA=wave*.13;bodyScale=1-.025*bounce;headA=wave*.12;legA=wave*.083;handA=wave*.09;pastryY=-7*bounce;pastryA=-wave*.08;eyeY=wave>.85?.1:1;}
 if(kind==='heart'){let hop=sin(Math.PI*progress);bodyJ=-29*hop;bodyA=.15*sin(progress*Math.PI*2);headA=.12*hop;legA=.10*hop;handA=.11*hop;pastryY=-4*hop;eyeY=progress>.30&&progress<.47?.10:1;}
 const {fit,layers}=m;const torsoRot=kind==='toss'?-.025*reaction:handA*.25;
 const layer=(img,pivot=[W/2,H/2],a=0,dx=0,dy=0,sx=1,sy=1,alpha=1)=>{if(!img||alpha<=0)return;x.save();x.globalAlpha*=alpha;x.translate(dx,dy);x.translate(...pivot);x.rotate(a);x.scale(sx,sy);x.translate(-pivot[0],-pivot[1]);x.drawImage(img,fit.x,fit.y,fit.w,fit.h);x.restore()};
 x.save();x.translate(W/2,H-3+bodyJ);x.rotate(bodyA);x.scale(bodyScale,bodyScale);x.translate(-W/2,-H+3);
 for(const id of m.groups){
  if(id===m.legs){layer(layers[id],m.legP,legA);if(layers.body&&kind==='toss'&&(flying||breadAlpha<1))layer(layers.body,[W/2,H/2],0,0,0,1,1,flying?1:1-breadAlpha);}
  else if(id===m.head){x.save();x.translate(...m.headP);x.rotate(headA);x.translate(-m.headP[0],-m.headP[1]);layer(kind==='angry'?layers.angry:kind==='toss'?layers.surprise:layers[id]);layer(layers.eyes,m.eyeP,0,0,0,eyeX,eyeY);x.restore();}
  else if(id===m.pastry){if(!flying){if(this.id===0)layer(layers[id],m.handsP,torsoRot,0,0,1,1,breadAlpha);else layer(layers[id],m.pastryP,pastryA,pastryX,pastryY,1,1,breadAlpha);}}
  else if(id===m.hand){
   if(id==='hands'){
    if(kind==='toss'){layer(layers.hand0,m.pivot([617,810]),-.13*reaction);layer(layers.hand1,m.pivot([825,802]),.14*reaction);}
    else layer(layers[id],m.pastryP,pastryA,pastryX,pastryY);
   }else layer(layers[id],m.handsP,torsoRot,0,0);
  }
  else layer(layers[id]);
 }
 if(flying)layer(layers.pastryFull||layers[m.pastry],m.pastryP,pastryA,pastryX,pastryY,1,1,breadAlpha);
 x.restore();
 if(kind==='angry'){
  const pts=this.id===0?[[548,501],[817,534]]:[[611,555],[816,566]];
  for(let side=0;side<2;side++){
   const o=m.pivot(pts[side]),sgn=side===0?-1:1;
   for(let i=0;i<3;i++){
    const q=(progress*3.5+i/3)%1;if(q<.03||q>.96)continue;
    const px=o[0]+sgn*(9+q*53),py=o[1]-q*38+sin(q*8+i)*5,r=4+q*10;
    x.save();x.globalAlpha=Math.min(1,q*10)*(1-q);x.fillStyle='#e7e2d2';x.strokeStyle='#5f5b5a';x.lineWidth=1.3;
    x.beginPath();x.moveTo(px-r,py);x.bezierCurveTo(px-r*1.5,py-r*.5,px-r*1.15,py-r*1.1,px-r*.45,py-r*.8);x.bezierCurveTo(px-r*.5,py-r*1.5,px+r*.35,py-r*1.55,px+r*.53,py-r*.91);x.bezierCurveTo(px+r*1.35,py-r*1.05,px+r*1.5,py-r*.15,px+r*.9,py+r*.15);x.bezierCurveTo(px+r*1.45,py+r*.8,px+r*.55,py+r*1.3,px,py+r*.85);x.bezierCurveTo(px-r*.45,py+r*1.5,px-r*1.45,py+r*.95,px-r,py);x.closePath();x.fill();x.stroke();x.restore();
   }
  }
 }
 const burst=(t-this.tapPulse)/480;
 if(burst>=0&&burst<1){
  for(let j=0;j<7;j++){const a=j*2*Math.PI/7,rad=40+burst*96,px=W/2+Math.cos(a)*rad,py=H*.48+Math.sin(a)*rad;
   x.save();x.globalAlpha=(1-burst)*.95;x.translate(px,py);x.rotate(a+burst);x.fillStyle=j%2?'#f7d46b':'#c64c51';x.strokeStyle='#232638';x.lineWidth=1.2;x.beginPath();for(let k=0;k<8;k++){const th=k*Math.PI/4,r=k%2?2.8:9*(1-burst*.6);const xx=Math.cos(th)*r,yy=Math.sin(th)*r;k?x.lineTo(xx,yy):x.moveTo(xx,yy)}x.closePath();x.fill();x.stroke();x.restore();}
 }
 if(kind==='toss'&&progress<.8){
  x.save();x.globalAlpha=sin(Math.PI*progress);drawBrandMark(x,'!',this.id===0?W+2:W-39,26,27);x.restore();
 }else if(kind==='heart'){
  for(let i=0;i<4;i++){let q=clamp(progress*1.5-i*.13,0,1);if(q<=0||q>=1)continue;x.save();x.globalAlpha=sin(q*Math.PI);let px=W/2+(i%2?1:-1)*(45+q*32),py=H*.37-q*105;x.font=(18+i*3)+'px system-ui';x.fillStyle='#e65e61';x.strokeStyle='#fff1d3';x.lineWidth=2;x.strokeText('♥',px,py);x.fillText('♥',px,py);x.restore();}
 }
 }
}
