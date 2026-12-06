import * as T from './three.js';
import {OrbitControls} from './OrbitControls.js';
import {buildMama,makeMamaUI} from './mama.js?v=cooked-shrimp1';
const host=document.getElementById('view'),state=document.getElementById('preview-status');
function addZoomControls(change, reset){
 const bar=document.createElement('div');
 bar.setAttribute('role','group');
 bar.setAttribute('aria-label','ควบคุมการซูม');
 Object.assign(bar.style,{position:'fixed',right:'max(12px,env(safe-area-inset-right))',top:'max(118px,calc(env(safe-area-inset-top) + 104px))',zIndex:'6',display:'grid',gap:'8px'});
 for(const [label,name,act] of [['+','ซูมเข้า',()=>change(1.22)],['−','ซูมออก',()=>change(1/1.22)],['↺','คืนมุมเริ่มต้น',reset]]){
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.title=name;button.setAttribute('aria-label',name);
  Object.assign(button.style,{width:'44px',height:'44px',borderRadius:'50%',border:'1px solid #f5ebd88c',color:'#fff1d6',background:'#21160fe6',fontSize:'23px',cursor:'pointer',touchAction:'manipulation'});
  button.addEventListener('click',act);bar.append(button);
 }
 document.body.append(bar);
}
try{
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.outputColorSpace=T.SRGBColorSpace;host.append(renderer.domElement);
 const world=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.001,50),mama=await buildMama(),ui=mama.bind(makeMamaUI());world.add(mama.root);mama.setVisible(true);
 // Fit only visible product geometry, not the dormant steam sprites or ingredients.
 const box=new T.Box3(),meshBox=new T.Box3();
 mama.model.updateMatrixWorld(true);
 mama.model.traverseVisible(o=>{if(o.isMesh)box.union(meshBox.setFromObject(o,true));});
 if(box.isEmpty())box.setFromCenterAndSize(new T.Vector3(0,.025,0),new T.Vector3(.1,.11,.1));
 const center=box.getCenter(new T.Vector3()),span=box.getSize(new T.Vector3()),size=Math.max(.08,span.length());
 const controls=new OrbitControls(cam,renderer.domElement);
 const forward=new T.Vector3(.66,.62,1.15).normalize();
 controls.target.copy(center);controls.minDistance=size*.33;controls.maxDistance=size*4;controls.enableDamping=true;controls.zoomSpeed=1.15;
 function home(){
  const t=Math.tan(cam.fov*Math.PI/360),horizontal=t*cam.aspect;
  const distance=Math.max(size*1.12,(span.x*.62+span.z*.25)/Math.max(.12,horizontal)*.88);
  controls.target.copy(center);cam.position.copy(center).addScaledVector(forward,distance);controls.update();
 }
 function layout(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();}
 addEventListener('resize',layout);layout();home();
 const delta=new T.Vector3();
 addZoomControls(factor=>{delta.subVectors(cam.position,controls.target);const d=T.MathUtils.clamp(delta.length()/factor,controls.minDistance,controls.maxDistance);cam.position.copy(controls.target).add(delta.setLength(d));controls.update();},home);
 state.textContent='เปิดฝา แล้วกดเติมน้ำร้อนเพื่อดูน้ำซุปกับไอน้ำ';
 let last=performance.now();function frame(t){requestAnimationFrame(frame);mama.update(Math.min(.085,Math.max(0,(t-last)/1000)));last=t;mama.showUI(ui,true);controls.update();renderer.render(world,cam);}requestAnimationFrame(frame);
}catch(e){
 console.warn(e);const im=new Image();im.className='mama-still';im.alt='ภาพเรนเดอร์จากโมเดล 3D Mama Spicy';im.src='./mama-preview.webp?v=cooked-shrimp1';host.append(im);
 let zoom=1;
 const draw=()=>{im.style.transform='scale('+zoom+')';};
 addZoomControls(factor=>{zoom=Math.max(.8,Math.min(3,zoom*factor));draw();},()=>{zoom=1;draw();});
 state.textContent='ภาพเรนเดอร์ตัวอย่าง · กด + / − เพื่อซูม · ใช้ WebGL เพื่อหมุนและลองกดเล่น';
}
