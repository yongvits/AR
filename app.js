import { unzipSync } from './fflate.js';
import * as T from './three.js';
import { WebARSession } from './series-session.js';
const $=id=>document.getElementById(id);
const host=$('view'), guide=$('guide'), status=$('status'), start=$('start'), play=$('play'), scan=$('scan'), mute=$('mute');
const qs=new URLSearchParams(location.search), preview=qs.has('preview'), demo=qs.has('demo');
let ar, audio, renderer;
function report(s){status.textContent=s; guide.hidden=false;}
try {
  const spec=await fetch('./scene.json').then(r=>{if(!r.ok)throw Error('missing scene');return r.json()});
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,stencil:true});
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
  })); mask.renderOrder=-100;root.add(mask);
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
    audio.play().catch(()=>{if(turn!==attempt)return;reset();note('เล่นเสียงไม่ได้ แตะปุ่มเล่นอีกครั้ง');});
  });
  mute.addEventListener('click',()=>{userMuted=!userMuted;audio.muted=userMuted;mute.setAttribute('aria-pressed',userMuted);mute.setAttribute('aria-label',userMuted?'เปิดเสียง':'ปิดเสียง');mute.textContent=userMuted?'♪̸':'♫';});
  const layout=()=>{if(preview){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.position.set(0,0,.5*Math.max(1,1/camera.aspect));camera.updateProjectionMatrix();}};
  addEventListener('resize',layout);
  addEventListener('pagehide',reset);document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  if(preview){guide.hidden=true;$('home').hidden=false;layout();}
  else {
    root.visible=false;
    ar=new WebARSession({host,renderer,camera,controls:{enabled:false},root,world,target:"./target.png",width:spec.width,
      onState:text=>{if(ar?.active)return;if(/Preparing/.test(text))status.textContent='กำลังเปิดกล้อง…';else if(/error|failed|requires|denied|unavailable/i.test(text))report(/denied/i.test(text)?'โปรดอนุญาตใช้กล้อง แล้วแตะเปิดกล้องอีกครั้ง':text);},
      onExit:()=>{reset();guide.hidden=false;scan.hidden=true;root.visible=false;}});
    await ar.ready;start.disabled=false;status.textContent='เปิดกล้องแล้วเล็งที่ภาพนี้';
    start.addEventListener('click',async()=>{start.disabled=true;await ar.start(demo?'demo':'camera');start.disabled=false;});
    addEventListener('fhy-camera-frame',()=>{guide.hidden=true;});
  }
  function tick(now){
    requestAnimationFrame(tick);
    const dt=Math.min(.1,Math.max(0,(now-last)*.001));last=now;
    if(ar?.active&&(ar.fhyHasCameraFrame||demo))guide.hidden=true;
    const can=preview||!!(ar?.active&&root.visible);
    if(!can&&started)reset();
    stage.visible=can&&started;poster.visible=can&&!started;
    play.hidden=!can||started;mute.hidden=!can||!started;scan.hidden=!(ar?.active&&guide.hidden&&!can);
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
  }
  requestAnimationFrame(tick);
  if(qs.has('test'))window.plengQA={spec,ar,root,stage,audio,seq,preview};
}catch(e){console.error(e);report('เปิดฉาก AR ไม่ได้: '+e.message);}
