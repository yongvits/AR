import * as T from './three.js';
import {OrbitControls} from './OrbitControls.js';
import {buildMama,makeMamaUI} from './mama.js';
const host=document.getElementById('view'),state=document.getElementById('preview-status');
try{
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.outputColorSpace=T.SRGBColorSpace;host.append(renderer.domElement);
 const world=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.001,50),mama=await buildMama(),ui=mama.bind(makeMamaUI());world.add(mama.root);mama.setVisible(true);
 const box=new T.Box3().setFromObject(mama.model),center=box.getCenter(new T.Vector3()),size=Math.max(.08,box.getSize(new T.Vector3()).length());
 const controls=new OrbitControls(cam,renderer.domElement);
 cam.position.copy(center).addScaledVector(new T.Vector3(.76,.73,1.2),size);
 controls.target.copy(center);controls.minDistance=size*.60;controls.maxDistance=size*4;controls.enableDamping=true;controls.update();
 function layout(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();}
 addEventListener('resize',layout);layout();state.textContent='ลากเพื่อหมุน · ซูมดูรายละเอียด · แตะปุ่มเพื่อเล่น';
 let last=performance.now();function frame(t){requestAnimationFrame(frame);mama.update(Math.min(.085,Math.max(0,(t-last)/1000)));last=t;mama.showUI(ui,true);controls.update();renderer.render(world,cam);}requestAnimationFrame(frame);
}catch(e){
 console.warn(e);const im=new Image();im.className='mama-still';im.alt='ภาพเรนเดอร์จากโมเดล 3D Mama Spicy';im.src='./mama-preview.webp';host.append(im);
 state.textContent='ภาพเรนเดอร์ตัวอย่าง · เปิดในเบราว์เซอร์ที่รองรับ WebGL เพื่อหมุนและลองกดเล่น';
}
