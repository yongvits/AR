// All poses are drawn from the existing vector mascot. The same live canvas
// is used for on-screen AR and photo/video, so interactions are captured.
export const PAD_X=160,PAD_Y=126,PAD_BOTTOM=212,ART_RES=1.5;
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
 const raw=await fetch(config.src).then(r=>{if(!r.ok)throw Error('Mascot artwork unavailable');return r.text()});
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml'),root=doc.documentElement,view=root.getAttribute('viewBox').split(/\s+/).map(Number),parent=root.querySelector('g');
 const mk=(...nodes)=>{const p=parent.cloneNode(false);for(const n of nodes)p.append(n.cloneNode(true));return svgImage(root,[p])};
 const layers={},head=doc.getElementById(config.head),eyes=doc.getElementById(config.eyes);
 const headWithout=head.cloneNode(true);headWithout.querySelector('#'+config.eyes)?.remove();
 const surprise=headWithout.cloneNode(true);
 if(config.head==='runhead'){
   for(const x of surprise.querySelectorAll('path'))if(x.getAttribute('d')?.startsWith('M656 578'))x.remove();
   const mouth=doc.createElementNS(NS,'ellipse');for(const [k,v] of Object.entries({cx:685,cy:586,rx:25,ry:23,fill:'#302723',stroke:'#292722','stroke-width':6}))mouth.setAttribute(k,v);surprise.append(mouth);
   const tongue=doc.createElementNS(NS,'ellipse');for(const [k,v] of Object.entries({cx:689,cy:597,rx:12,ry:6,fill:'#d88773',stroke:'none'}))tongue.setAttribute(k,v);surprise.append(tongue);
 }else{
   const mouth=doc.createElementNS(NS,'ellipse');for(const [k,v] of Object.entries({cx:687,cy:594,rx:17,ry:19,fill:'#302638',stroke:'#232638','stroke-width':5}))mouth.setAttribute(k,v);surprise.append(mouth);
 }
 const body=doc.createElementNS(NS,'g');
 // One closed outline for the cream shirt and both sleeves: no shoulder seam.
 body.innerHTML='<path d="M625 638 Q674 616 723 626 Q773 625 803 650 Q851 642 883 687 Q907 716 894 746 Q885 768 866 778 Q850 782 837 765 L845 795 Q742 832 640 816 L607 805 L612 768 Q595 786 576 785 Q537 784 521 748 Q506 706 536 676 Q563 653 597 655 Q607 643 625 638 Z" fill="#f7eee0"/>';

 const promises=config.groups.map(async id=>{const node=doc.getElementById(id);if(id===config.head)layers[id]=await mk(headWithout);else layers[id]=await mk(node)});
 promises.push(mk(eyes).then(i=>layers.eyes=i),mk(surprise).then(i=>layers.surprise=i));
 if(config.head==='runhead'){
   // Reconstruct only the area hidden under the arm in the original run
   // pose. Every visible segment uses the source palette, rounded 10px
   // dark outline and original curved cream highlights. One continuous
   // silhouette closes the pastry and the curved seams meet that outline.
   const full=doc.createElementNS(NS,'g');
   full.innerHTML='<path fill="#ca8230" d="M433 393 Q420 342 450 298 Q491 260 555 325 Q579 349 581 387 Q610 433 590 500 Q614 579 622 654 Q591 752 487 849 L479 895 Q388 889 229 957 Q174 937 117 910 Q74 890 98 861 Q125 840 177 814 Q199 737 271 697 Q251 645 281 597 Q323 545 379 501 Q368 427 433 393 Z"/><path fill="#bc7027" stroke="none" d="M177 814 Q125 840 98 861 Q74 890 117 910 Q174 937 229 957 Q183 912 177 814 Z"/><path fill="#bf7427" stroke="none" d="M177 814 Q199 737 271 697 Q353 765 487 849 L479 895 Q388 889 229 957 Q183 912 177 814 Z"/><path fill="#ce8734" stroke="none" d="M281 597 Q323 545 379 501 Q479 500 590 500 Q614 579 622 654 Q591 752 487 849 Q353 765 271 697 Q251 645 281 597 Z"/><path fill="#c67c2d" stroke="none" d="M379 501 Q368 427 433 393 Q485 377 581 387 Q610 433 590 500 Q479 500 379 501 Z"/><path fill="#c67c2d" stroke="none" d="M433 393 Q420 342 450 298 Q491 260 555 325 Q579 349 581 387 Q485 377 433 393 Z"/><path fill="none" d="M433 393 Q420 342 450 298 Q491 260 555 325 Q579 349 581 387 Q610 433 590 500 Q614 579 622 654 Q591 752 487 849 L479 895 Q388 889 229 957 Q174 937 117 910 Q74 890 98 861 Q125 840 177 814 Q199 737 271 697 Q251 645 281 597 Q323 545 379 501 Q368 427 433 393 Z M433 393 Q485 377 581 387 M379 501 Q479 500 590 500 M271 697 Q353 765 487 849 M177 814 Q183 912 229 957"/>';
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
 constructor(canvas,text){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.text=text;this.models=[];this.id=1;this.acting=null;this.index=0;this.active=false;this.raf=0;this.last=0;this.canvas.width=Math.round((W+PAD_X*2)*ART_RES);this.canvas.height=Math.round((H+PAD_Y+PAD_BOTTOM)*ART_RES);this.load=Promise.all(configs.map(loadModel)).then(m=>{this.models=m;this.ready=true;this.draw(performance.now())});}
 setTarget(id){if(id!==this.id){this.id=id;this.acting=null;this.index=0;this.caption('HAVE A','BUTTER DAY!')}this.start();}
 start(){if(this.active)return;this.active=true;const loop=t=>{if(!this.active)return;if(t-this.last>=28){this.draw(t);this.last=t;}this.raf=requestAnimationFrame(loop);};this.raf=requestAnimationFrame(loop);}
 stop(){this.active=false;cancelAnimationFrame(this.raf);this.acting=null;}
 caption(a,b){if(this.text){this.text.replaceChildren(document.createTextNode(a),document.createElement('br'),document.createTextNode(b))}}
 action(){if(!this.ready)return '';const kind=['toss','dance','heart'][this.index++%3];this.acting={kind,start:performance.now(),length:kind==='toss'?3400:kind==='dance'?2200:1850};
 if(kind==='toss')this.caption('OOPS!','BUTTER UP!');else if(kind==='dance')this.caption('LET’S','BUTTER DANCE!');else this.caption('LOVE A','BUTTER DAY!');return kind;}
 draw(t){
 const m=this.models[this.id];if(!m)return;let x=this.ctx;x.setTransform(ART_RES,0,0,ART_RES,0,0);x.clearRect(0,0,W+PAD_X*2,H+PAD_Y+PAD_BOTTOM);x.translate(PAD_X,PAD_Y);
 let kind=this.acting?.kind||'idle',progress=this.acting?clamp((t-this.acting.start)/this.acting.length,0,1):0;
 if(this.acting&&progress>=1){this.acting=null;kind='idle';progress=0;this.caption('HAVE A','BUTTER DAY!')}
 let local=t/1000,beat=sin(local*3.1), headA=sin(local*1.6)*.035,legA=sin(local*4)*.025,handA=0,pastryY=-3*beat,pastryX=0,pastryA=.02*beat,eyeY=1,eyeX=1,bodyJ=0,bodyA=0,bodyScale=1,breadAlpha=1,flying=false,reaction=0;
 const blink=local%4.3;eyeY=blink>2.5&&blink<2.65?.12:1;
 if(kind==='toss'){const st=tossState(progress);flying=st.flying;breadAlpha=st.opacity;reaction=st.reaction;pastryX=(this.id===0?-1:1)*st.dx;pastryY=st.dy;pastryA=(this.id===0?-1:1)*st.angle;headA=-.09*reaction;legA=.05*sin(progress*Math.PI*2);bodyJ=-9*reaction;eyeX=1.15;eyeY=1.23;}

 if(kind==='dance'){let wave=sin(progress*8*Math.PI),bounce=Math.abs(wave);bodyJ=-15*bounce;bodyA=wave*.13;bodyScale=1-.025*bounce;headA=wave*.12;legA=wave*.083;handA=wave*.09;pastryY=-7*bounce;pastryA=-wave*.08;eyeY=wave>.85?.1:1;}
 if(kind==='heart'){let hop=sin(Math.PI*progress);bodyJ=-29*hop;bodyA=.15*sin(progress*Math.PI*2);headA=.12*hop;legA=.10*hop;handA=.11*hop;pastryY=-4*hop;eyeY=progress>.30&&progress<.47?.10:1;}
 const {fit,layers}=m;
 const layer=(img,pivot=[W/2,H/2],a=0,dx=0,dy=0,sx=1,sy=1,alpha=1)=>{if(!img||alpha<=0)return;x.save();x.globalAlpha*=alpha;x.translate(dx,dy);x.translate(...pivot);x.rotate(a);x.scale(sx,sy);x.translate(-pivot[0],-pivot[1]);x.drawImage(img,fit.x,fit.y,fit.w,fit.h);x.restore()};
 x.save();x.translate(W/2,H-3+bodyJ);x.rotate(bodyA);x.scale(bodyScale,bodyScale);x.translate(-W/2,-H+3);
 for(const id of m.groups){
  if(id===m.legs){layer(layers[id],m.legP,legA);if(layers.body&&kind==='toss'&&(flying||breadAlpha<1))layer(layers.body,[W/2,H/2],0,0,0,1,1,flying?1:1-breadAlpha);}
  else if(id===m.head){x.save();x.translate(...m.headP);x.rotate(headA);x.translate(-m.headP[0],-m.headP[1]);layer(kind==='toss'?layers.surprise:layers[id]);layer(layers.eyes,m.eyeP,0,0,0,eyeX,eyeY);x.restore();}
  else if(id===m.pastry){if(!flying)layer(layers[id],m.pastryP,pastryA,pastryX,pastryY,1,1,breadAlpha);}
  else if(id===m.hand){
   if(id==='hands'){
    if(kind==='toss'){layer(layers.hand0,m.pivot([617,810]),-.13*reaction);layer(layers.hand1,m.pivot([825,802]),.14*reaction);}
    else layer(layers[id],m.pastryP,pastryA,pastryX,pastryY);
   }else layer(layers[id],m.handsP,kind==='toss'?-.025*reaction:handA*.25,0,0);
  }
  else layer(layers[id]);
 }
 if(flying)layer(layers.pastryFull||layers[m.pastry],m.pastryP,pastryA,pastryX,pastryY,1,1,breadAlpha);
 x.restore();
 if(kind==='toss'&&progress<.8){
  x.save();x.globalAlpha=sin(Math.PI*progress);x.font='bold 24px system-ui';x.fillStyle='#fdeeaa';x.strokeStyle='#282638';x.lineWidth=2;x.strokeText('!',W-38,47);x.fillText('!',W-38,47);x.restore();
 }else if(kind==='heart'){
  for(let i=0;i<4;i++){let q=clamp(progress*1.5-i*.13,0,1);if(q<=0||q>=1)continue;x.save();x.globalAlpha=sin(q*Math.PI);let px=W/2+(i%2?1:-1)*(45+q*32),py=H*.37-q*105;x.font=(18+i*3)+'px system-ui';x.fillStyle='#e65e61';x.strokeStyle='#fff1d3';x.lineWidth=2;x.strokeText('♥',px,py);x.fillText('♥',px,py);x.restore();}
 }
 }
}
