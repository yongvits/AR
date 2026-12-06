import * as T from './three.js';
import {GLTFLoader} from './GLTFLoader.js';
import {brothFor,createSteam,dressNoodles,dressShrimps} from './mama-effects.js?v=cooked-shrimp1';
const loader=new GLTFLoader();
const $=id=>document.getElementById(id);
export function makeMamaUI(){
 const ui=document.createElement('div');ui.id='mama-actions';ui.hidden=true;ui.setAttribute('aria-label','Mama Spicy actions');
 const add=(title,src,id)=>{
  const b=document.createElement('button');b.type='button';b.id=id;b.title=title;b.setAttribute('aria-label',title);
  if(src){const im=new Image();im.src=src;im.alt='';b.append(im);const label=document.createElement('span');label.textContent=title;b.append(label);}else b.textContent=title;ui.append(b);return b;
 };
 const open=add('เปิดฝา','./mama-play.png','mama-open'),water=add('เติมน้ำร้อน','./mama-water.png','mama-water'),shrimp=add('ใส่กุ้ง','./mama-shrimp.png','mama-shrimp'),replay=add('เริ่มใหม่',null,'mama-reset');
 document.body.append(ui);return {ui,open,water,shrimp,replay};
}
export async function buildMama({ar=false}={}){
 const g=await loader.loadAsync('./mama.glb');
 const group=new T.Group(),model=g.scene;group.add(model);
 if(ar){model.position.set(.0025748,.0103614,-.1569022);model.rotation.x=Math.PI/2;model.scale.setScalar(3.6302075);}
 const hemi=new T.HemisphereLight(0xfff3da,0xb9a9a0,2.03),sun=new T.DirectionalLight(0xfff4e3,2.15);
 sun.position.set(.5,1.4,1.6);group.add(hemi,sun);
 const cupWater=model.getObjectByName('Water'),shrimps=['Mesh','Mesh_2'].map((n,i)=>model.getObjectByName(n)??model.getObjectByName(i?'Mesh 2':n)).filter(Boolean);
 if(!cupWater||shrimps.length!==2||!g.animations[0])throw Error('Mama scene is missing source animation or ingredients');
 dressNoodles(model.getObjectByName('Mama'));
 dressShrimps(shrimps);
 const animateBroth=brothFor(cupWater),steam=createSteam(model);
 const mx=new T.AnimationMixer(model),action=mx.clipAction(g.animations[0]);
 action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;
 const WR0=cupWater.rotation.y,WY0=cupWater.position.y;
 let isOpen=false,wet=false,hasShrimp=false,t=0,pour=0,shrimpT=0,visible=false;
 const shrimpHome=shrimps.map(o=>o.position.clone());
 function reset(){
  isOpen=wet=hasShrimp=false;t=pour=shrimpT=0;
  action.reset().play();action.paused=true;action.time=.380753;mx.update(0);
  cupWater.visible=false;cupWater.position.y=WY0;cupWater.rotation.y=WR0;
  shrimps.forEach((x,i)=>{x.visible=false;x.position.copy(shrimpHome[i]);});
  steam.setVisible(false);
 }
 function open(){if(isOpen)return;isOpen=true;action.reset().play();action.time=.380753;mx.update(0);}
 function water(){if(!isOpen)return;wet=!wet;pour=0;cupWater.visible=wet;steam.setVisible(wet);}
 function shrimp(){if(!isOpen)return;hasShrimp=!hasShrimp;shrimpT=0;shrimps.forEach(x=>x.visible=hasShrimp);}
 function showUI(ui,v){
  ui.ui.hidden=!v;ui.open.hidden=isOpen;ui.water.hidden=ui.shrimp.hidden=ui.replay.hidden=!isOpen;
  ui.water.setAttribute('aria-pressed',String(wet));ui.shrimp.setAttribute('aria-pressed',String(hasShrimp));
 }
 function bind(ui){ui.open.onclick=open;ui.water.onclick=water;ui.shrimp.onclick=shrimp;ui.replay.onclick=reset;return ui;}
 function update(dt){
  t+=dt;if(isOpen)mx.update(dt);
  if(wet){
   pour+=dt;cupWater.position.y=WY0-.010*Math.max(0,1-pour*1.8);cupWater.rotation.y=WR0+(pour%42.35)/42.35*Math.PI*2;
   animateBroth(pour);steam.update(pour);
  }
  if(hasShrimp){
   shrimpT+=dt;shrimps.forEach((s,i)=>{const f=Math.min(1,Math.max(0,(shrimpT-.15*i)/.44));s.position.y=shrimpHome[i].y+1.2*(1-f*f);});
  }
 }
 reset();
 return {root:group,model,update,reset,bind,showUI,setVisible(v){if(visible&&!v)reset();visible=v;group.visible=v;}};
}

