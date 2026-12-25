import { unzipSync } from './fflate.js';
import * as T from './three.js';
import { WebARSession } from './series-session.js?v=plane26';
const $=id=>document.getElementById(id);
const host=$('view'), guide=$('guide'), status=$('status'), start=$('start'), play=$('play'), mute=$('mute');
const qs=new URLSearchParams(location.search), preview=qs.has('preview'), demo=qs.has('demo'), mamaOnly=qs.has('mama');
let ar, audio, renderer, cupOverlay;
class CanvasPortal {
  constructor(){this.software=true;this.domElement=document.createElement('canvas');this.ctx=this.domElement.getContext('2d');this.ratio=1;this.color=null;this.p=new T.Vector3();}
  setPixelRatio(x){this.ratio=Math.min(1.35,x);}
  getPixelRatio(){return this.ratio;}
  setClearColor(x,a=1){this.color=a?new T.Color(x).getStyle():null;}
  setSize(w,h, style=true){this.domElement.width=Math.ceil(w*this.ratio);this.domElement.height=Math.ceil(h*this.ratio);if(style){this.domElement.style.width=w+'px';this.domElement.style.height=h+'px';}}
  render(scene,camera){
    const c=this.ctx,w=this.domElement.width,h=this.domElement.height;if(!w||!h)return;
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);if(this.color&&scene.background){c.fillStyle=this.color;c.fillRect(0,0,w,h);}
    camera.updateMatrixWorld();scene.updateMatrixWorld(true);
    const p=this.p;const xy=(obj,x,y,z=0)=>{p.set(x,y,z).applyMatrix4(obj.matrixWorld).project(camera);return [(p.x+1)*w*.5,(1-p.y)*h*.5,p.z];};
    const layers=[];let portal=null;
    scene.traverseVisible(o=>{if(o.userData.portalWidth){portal=o;return;}if(o.isMesh&&o.material?.map?.image&&o.geometry.type==='PlaneGeometry')layers.push(o);});
    if(!layers.length)return;
    const shape=(points)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();};
    c.save();
    if(portal){const k=portal.userData.portalWidth*.499, r=k*.14, pp=[];
      for(const [cx,cy,base] of [[k-r,-k+r,-Math.PI/2],[k-r,k-r,0],[-k+r,k-r,Math.PI/2],[-k+r,-k+r,Math.PI]])for(let j=0;j<=5;j++){const a=base+j*Math.PI/10;pp.push(xy(portal,cx+Math.cos(a)*r,cy+Math.sin(a)*r));}
      if(pp.every(v=>v.every(Number.isFinite)&&v[2]<1.2)){shape(pp);c.clip();}
    }
    layers.sort((a,b)=>xy(b,0,0)[2]-xy(a,0,0)[2]);
    const tri=(src,p0,p1,p2,u0,v0,u1,v1,u2,v2)=>{
      for(const pt of [p0,p1,p2])if(!pt.every(Number.isFinite)||Math.abs(pt[0])>w*40||Math.abs(pt[1])>h*40)return;
      const du=u1-u0,dv=v1-v0,eu=u2-u0,ev=v2-v0,det=du*ev-dv*eu;if(!det)return;
      const a=((p1[0]-p0[0])*ev-(p2[0]-p0[0])*dv)/det,b=((p1[1]-p0[1])*ev-(p2[1]-p0[1])*dv)/det;
      const d=((p2[1]-p0[1])*du-(p1[1]-p0[1])*eu)/det,k=((p2[0]-p0[0])*du-(p1[0]-p0[0])*eu)/det;
      const mx=(p0[0]+p1[0]+p2[0])/3,my=(p0[1]+p1[1]+p2[1])/3;
      c.save();shape([p0,p1,p2].map(pt=>{let dx=pt[0]-mx,dy=pt[1]-my,m=Math.hypot(dx,dy)||1;return [pt[0]+.8*dx/m,pt[1]+.8*dy/m];}));c.clip();c.setTransform(a,b,k,d,p0[0]-a*u0-k*v0,p0[1]-b*u0-d*v0);c.drawImage(src,0,0);c.restore();
    };
    for(const o of layers){
      const src=o.material.map.image,iw=src.width,ih=src.height,g=o.geometry.parameters;
      if(!iw||!ih)continue;
      const a=xy(o,-g.width/2,g.height/2),b=xy(o,g.width/2,g.height/2),d=xy(o,-g.width/2,-g.height/2),e=xy(o,g.width/2,-g.height/2);
      if([a,b,d,e].some(pt=>pt[2]>1.2))continue;
      tri(src,a,b,e,0,0,iw,0,iw,ih);tri(src,a,e,d,0,0,iw,ih,0,ih);
    }
    c.restore();
  }
}

function report(s){status.textContent=s; guide.hidden=false;}
try {
  const spec=await fetch('./scene.json').then(r=>{if(!r.ok)throw Error('missing scene');return r.json()});
  try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,stencil:true});}catch{renderer=new CanvasPortal();}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.setClearColor(0,0); host.append(renderer.domElement);
  const world=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.001,50);
  const root=new T.Group(), stage=new T.Group(); world.add(root);root.add(stage);
  const pos=new T.Vector3(), nodes=new Map(), seq=[];
  const stencil={stencilWrite:true,stencilRef:1,stencilFunc:T.EqualStencilFunc,stencilWriteMask:0};
  const gd=new T.Shape(), w=spec.width*.499, corner=w*.14;
  gd.moveTo(-w,-w+corner);gd.quadraticCurveTo(-w,-w,-w+corner,-w);
  gd.lineTo(w-corner,-w);gd.quadraticCurveTo(w,-w,w,-w+corner);
  gd.lineTo(w,w-corner);gd.quadraticCurveTo(w,w,w-corner,w);
  gd.lineTo(-w+corner,w);gd.quadraticCurveTo(-w,w,-w,w-corner);gd.closePath();
  const mask=new T.Mesh(new T.ShapeGeometry(gd),new T.MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,side:T.DoubleSide,stencilWrite:true,
    stencilRef:1,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
  })); mask.renderOrder=-100;mask.userData.portalWidth=spec.width;root.add(mask);
  const pack=await fetch('./textures.zip').then(r=>{if(!r.ok)throw Error('missing textures');return r.arrayBuffer()}).then(b=>unzipSync(new Uint8Array(b)));
  const getPath=file=>{const b=pack[file];if(!b)throw Error('missing '+file);return URL.createObjectURL(new Blob([b],{type:'image/webp'}));};
  const loader=new T.TextureLoader(),textures=new Map(),limiter=new Map(); 
  const getTex=(file)=>{if(!textures.has(file))textures.set(file,loader.loadAsync(getPath(file)).then(x=>{x.colorSpace=T.SRGBColorSpace;x.generateMipmaps=false;x.minFilter=T.LinearFilter;return x;}));return textures.get(file);};
  const first=new Map();
  await Promise.all([...new Set(Object.values(spec.textures).map(x=>x.frames[0]))].map(async f=>first.set(f,await getTex(f))));
  const build=(n,p)=>{
    if(n.name==='TargetPlane'||n.name==='Play-loop')return;
    const s=n.texture?spec.textures[n.texture]:null;
    const o=s ? new T.Mesh(new T.PlaneGeometry(n.w,n.h),new T.MeshBasicMaterial({
       ...stencil,map:first.get(s.frames[0]),toneMapped:false,alphaTest:.012,side:T.DoubleSide
    })):new T.Group();
    const t=n.t;o.position.set(t.x??0,t.y??0,t.z??0);o.rotation.set(t.rx??0,t.ry??0,t.rz??0);
    o.scale.set(t.sx??1,t.sy??1,t.sz??1);o.name=n.name;
    if(p===stage&&s){o.renderOrder=1;}
    nodes.set(n.id,o);p.add(o);
    if(s?.frames.length>1)seq.push({o,...s,index:0});
    for(const c of n.children)build(c,o);
  };
  for(const n of spec.nodes)build(n,stage);
  const playPos=spec.nodes.find(x=>x.name==='Play-loop').t;
  const targetTexture=first.get(spec.textures[spec.nodes.find(n=>n.name==='TargetPlane').texture].frames[0]);
  const poster=new T.Mesh(new T.PlaneGeometry(spec.width,spec.width),new T.MeshBasicMaterial({map:targetTexture,side:T.DoubleSide,alphaTest:.02}));
  root.add(poster);
  play.firstElementChild.src=getPath(spec.glyph);
  audio=new Audio('./pleng-pry.m4a');audio.preload='auto';audio.setAttribute('playsinline','');
  let started=false,elapsed=0,last=performance.now(),attempt=0, userMuted=false;
  const sample=(v,t)=>{
    if(t<=v[0])return v[1];
    for(let i=0;i+7<v.length;i+=4){if(t<=v[i+4]){const d=v[i+4]-v[i],f=d>0?(t-v[i])/d:0;
      return (2*f**3-3*f*f+1)*v[i+1]+(f**3-2*f*f+f)*v[i+3]*d+(-2*f**3+3*f*f)*v[i+5]+(f**3-f*f)*v[i+6]*d;}}
    return v.at(-3);
  };
  function reset(){attempt++;audio.pause();try{audio.currentTime=0;}catch{}started=false;elapsed=0;}
  audio.addEventListener('ended',reset);
  function note(t){const n=$('notice');n.textContent=t||'';n.hidden=!t;}
  play.addEventListener('click',()=>{
    if(!preview&&!ar?.root.visible)return;
    const turn=++attempt;
    note('');elapsed=0;started=true;audio.muted=userMuted;
    window.fhyCapture?.bindAudio(audio);
    audio.play().catch(()=>{if(turn!==attempt)return;reset();note('เล่นเสียงไม่ได้ แตะปุ่มเล่นอีกครั้ง');});
  });
  mute.addEventListener('click',()=>{userMuted=!userMuted;audio.muted=userMuted;mute.setAttribute('aria-pressed',userMuted);mute.setAttribute('aria-label',userMuted?'เปิดเสียง':'ปิดเสียง');mute.textContent=userMuted?'♪̸':'♫';});
  const layout=()=>{if(preview){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.position.set(0,0,.5*Math.max(1,1/camera.aspect));camera.updateProjectionMatrix();}};
  addEventListener('resize',layout);
  addEventListener('pagehide',reset);document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  let mama=null,mamaUI=null,chosen=mamaOnly?'mama':'pleng',pending=null,hasMama=false;
  const pleng=[stage,poster,mask];
  const getMama=()=>{if(pending||mama||renderer instanceof CanvasPortal)return;pending=import('./mama.js?v=cooked-shrimp1').then(async x=>{
   const item=await x.buildMama({ar:true});mamaUI=item.bind(x.makeMamaUI());root.add(item.root);item.setVisible(false);mama=item;
  }).catch(e=>{console.error(e);note('โหลดโมเดล Mama Spicy ไม่สำเร็จ');});};
  const targetList=[{id:'pleng',url:'./target.png',physicalWidth:spec.width},{id:'mama',url:'./mama-target.png',physicalWidth:.3000000119}];
  if(preview){guide.hidden=true;$('home').hidden=false;layout();}
  else {
    root.visible=false;
    ar=new WebARSession({host,renderer,camera,controls:{enabled:false},root,world,target:mamaOnly?"./mama-target.png":"./target.png",width:spec.width,series:mamaOnly?undefined:targetList,onSeriesTarget:id=>{if(chosen!==id){reset();mama?.setVisible(false);chosen=id;note("");}if(id==="mama")getMama();},
      onState:text=>{if(ar?.active)return;if(/Preparing/.test(text))status.textContent='กำลังเปิดกล้อง…';else if(/error|failed|requires|denied|unavailable/i.test(text))report(/denied/i.test(text)?'โปรดอนุญาตใช้กล้อง แล้วแตะเปิดกล้องอีกครั้ง':text);},
      onExit:()=>{reset();guide.hidden=false;root.visible=false;start.hidden=false;start.disabled=false;}});
    if(!mamaOnly&&!demo){import('./cup-overlay.mjs?v=1.29').then(m=>m.createCupOverlay(host)).then(c=>{cupOverlay=c;renderer.cupOverlay=c;}).catch(e=>console.warn('Cup overlay unavailable',e));}
    const [,introReady] = await Promise.all([ar.ready,window.arIntroComplete]);if(mamaOnly)getMama();
    let opening=false;
    async function openCamera(){
      if(opening||ar.active||document.hidden)return;
      opening=true;start.hidden=true;start.disabled=true;
      try{await ar.start(demo?'demo':'camera');}
      finally{
        opening=false;
        if(!ar.active){
          if(status.textContent==='กำลังเปิดกล้อง…')status.textContent='เปิดกล้องไม่ได้ โปรดตรวจสิทธิ์กล้องแล้วลองอีกครั้ง';
          start.hidden=false;start.disabled=false;
        }
      }
    }
    start.addEventListener('click',openCamera);
    addEventListener('fhy-camera-frame',()=>{guide.hidden=true;});
    if(!introReady){
      status.textContent='โหลดภาพสแกนไม่ครบ แตะเพื่อเปิดกล้อง';
      start.hidden=false; start.disabled=false; start.textContent='เปิดกล้อง';
    }else if(document.hidden){
      const whenVisible=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',whenVisible);void openCamera();}};
      document.addEventListener('visibilitychange',whenVisible);
    }else void openCamera();
  }
  function tick(now){
    requestAnimationFrame(tick);
    const dt=Math.min(.1,Math.max(0,(now-last)*.001));last=now;
    if(ar?.active&&(ar.fhyHasCameraFrame||demo))guide.hidden=true;
    const found=!!(ar?.active&&root.visible), can=preview||(found&&chosen==='pleng');
    const wantMama=!preview&&found&&chosen==='mama', mamaShowing=wantMama&&!!mama;
    if(wantMama)getMama();
    if(wantMama!==hasMama){hasMama=wantMama;if(wantMama&&renderer instanceof CanvasPortal)note('ฉาก Mama Spicy ต้องใช้เบราว์เซอร์ที่รองรับ WebGL');else if(wantMama&&!mama)note('กำลังโหลดโมเดล Mama Spicy…');else note('');}
    if(mama){mama.setVisible(mamaShowing);mama.showUI(mamaUI,mamaShowing);if(mamaShowing){mama.update(dt);if(!$('notice').hidden)note('');}}
    mask.visible=can;
    if(!can&&started)reset();
    stage.visible=can&&started;poster.visible=can&&!started;
    play.hidden=!can||started;mute.hidden=!can||!started;
    if(can&&!started){
      camera.updateMatrixWorld();root.updateMatrixWorld(true);
      pos.set(playPos.x,playPos.y,playPos.z).applyMatrix4(root.matrixWorld).project(camera);
      const rect=renderer.domElement.getBoundingClientRect();play.style.left=(rect.left+(pos.x+1)*rect.width/2)+'px';play.style.top=(rect.top+(1-pos.y)*rect.height/2)+'px';
      play.style.scale=String(.86+.14*Math.sin(now/320)**2);
    }
    if(stage.visible){
      elapsed+=dt;
      const t=audio.readyState>=2&&!audio.paused?audio.currentTime:elapsed;
      for(const c of spec.motions){const phase=(t%c.loop)/c.loop*c.duration;nodes.get(c.id)?.position.set(...c.axes.map(a=>sample(a,phase)));}
      for(const a of seq){const i=Math.floor(t*a.fps)%a.frames.length;if(i!==a.index){a.index=i;getTex(a.frames[i]).then(x=>{if(a.index===i)a.o.material.map=x;}).catch(()=>{});}
        const p=(i+2)%a.frames.length;if(limiter.get(a)!==p){limiter.set(a,p);getTex(a.frames[p]).catch(()=>{});}}
    }
    renderer.render(world,camera);
    if(cupOverlay){try{cupOverlay.update(ar,now,found);}catch(e){cupOverlay.clear();console.warn('Cup frame failed',e);}}
    window.fhyCapture?.frame(ar,renderer,now);
  }
  requestAnimationFrame(tick);
  if(qs.has('test'))window.plengQA={spec,ar,root,stage,audio,seq,preview};
}catch(e){console.error(e);report('เปิดฉาก AR ไม่ได้: '+e.message);}

