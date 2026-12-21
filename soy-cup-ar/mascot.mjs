import * as T from './three/three.module.min.js';
const palette={gold:0xf0a820,honey:0xffc449,dark:0x673719,skin:0xffeebe,cream:0xfff6df,pink:0xf9a273};
export function makeScene(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true}); renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
 // X/Y are screen pixels and scale applies to 3D depth as well. Keep the entire mascot in front of the near plane.
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,2048);cam.position.z=1024;
 const hemi=new T.HemisphereLight(0xfff5db,0xc78446,2.2);scene.add(hemi);
 const light=new T.DirectionalLight(0xfff8e6,3);light.position.set(-3,5,7);scene.add(light);
 const pivot=new T.Group(), body=new T.Group();pivot.add(body);scene.add(pivot);
 const mats={};for(const [k,color] of Object.entries(palette))mats[k]=new T.MeshStandardMaterial({color,roughness:.72});
 const ball=new T.SphereGeometry(1,26,18);
 function ell(p,k,x,y,z,a,b,c){const m=new T.Mesh(ball,mats[k]);m.position.set(x,y,z);m.scale.set(a,b,c);p.add(m);return m;}
 function path(p,k,points,r){const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));const mesh=new T.Mesh(new T.TubeGeometry(curve,20,r,8,false),mats[k]);p.add(mesh);return mesh;}
 const head=new T.Group();head.position.y=.31;body.add(head);
 ell(head,'gold',0,.1,0,.81,.73,.47);
 ell(head,'skin',.09,-.04,.35,.56,.48,.23);
 ell(head,'gold',-.52,.06,.24,.26,.53,.30).rotation.z=.10;
 ell(head,'gold',.58,.06,.20,.25,.49,.29).rotation.z=-.16;
 for(let i=0;i<5;i++){const x=-.38+i*.19;ell(head,'gold',x,.34+.06*Math.abs(x),.47,.20,.22-.02*(i%2),.15).rotation.z=-.16;}
 const bean=new T.Group();bean.position.set(-.06,.76,.03);bean.rotation.z=.27;head.add(bean);
 ell(bean,'dark',0,0,-.035,.76,.47,.29);ell(bean,'honey',0,.03,.02,.72,.44,.32);
 path(bean,'cream',[[-.53,-.08,.25],[-.42,-.27,.232],[.02,-.34,.234],[.44,-.22,.25],[.60,.005,.238],[.46,.225,.252],[.18,.31,.255]],.036);
 ell(bean,'cream',-.38,.20,.239,.14,.052,.041).rotation.z=.46;
 const eyes=[ell(head,'dark',-.14,.012,.565,.070,.103,.028),ell(head,'dark',.32,.032,.568,.070,.103,.028)];
 [[-.14,.012],[.32,.032]].forEach(([x,y])=>{ell(head,'cream',x-.020,y+.026,.592,.018,.024,.011);path(head,'dark',[[x-.067,y+.148,.55],[x,y+.179,.56],[x+.06,y+.15,.55]],.017);});
 const glints=head.children.filter(m=>m.material===mats.cream && m.geometry===ball);
 ell(head,'pink',-.25,-.138,.549,.077,.039,.027);ell(head,'pink',.42,-.11,.546,.077,.039,.027);
 path(head,'dark',[[-.002,-.146,.568],[.084,-.191,.570],[.165,-.146,.568]],.018);
 ell(body,'cream',0,-.55,0,.48,.43,.31);ell(body,'gold',0,-.80,.01,.421,.21,.29);
 ell(body,'honey',0,-.55,.297,.125,.114,.036);
 for(const s of [-1,1]){ell(body,'gold',s*.23,-1,.09,.23,.13,.245);}
 const arms=[];
 for(const s of [-1,1]){
 const arm=new T.Group();arm.position.set(s*.37,-.45,0);body.add(arm);
 ell(arm,'cream',s*.16,-.04,.01,.25,.11,.13).rotation.z=-s*.29;ell(arm,'skin',s*.34,-.08,.02,.13,.116,.112);arms.push(arm);
 }
 const dots=[];for(let i=0;i<9;i++)dots.push(ell(pivot,i%3===0?'cream':'honey',0,0,0,.045,.045,.048));
 let oldW=0,oldH=0;
 function draw({w,h,x,y,scale,ang,t,visible,live}){
 if(w!==oldW||h!==oldH){oldW=w;oldH=h;renderer.setSize(w,h,false);cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix();}
 pivot.visible=visible;
 pivot.position.set(x-w/2,h/2-y,0);pivot.rotation.z=-ang;pivot.scale.setScalar(scale);
 const k=Math.min(1,t/.72),pop=1-Math.pow(1-k,3)*Math.cos(k*7);
 body.scale.setScalar(Math.max(.002,pop));
 body.position.y=-(1-k)*.82+Math.sin(t*2.4)*.045;
 body.rotation.y=live?Math.sin(t*2)*.12:Math.sin(t*1.5)*.23;
 body.rotation.z=Math.sin(t*2)*.045;
 arms[0].rotation.z=-.22;
 arms[1].rotation.z=.65+.72*(Math.sin(t*8)*.35+.5)*Math.max(.35,Math.exp(-t*.28));
 const blink=Math.pow(Math.max(0,Math.cos((t-1.4)*2.1)),84);
 eyes.forEach(e=>e.scale.y=.103*(1-.93*blink));glints.forEach(e=>e.visible=blink<.38);
 dots.forEach((d,i)=>{const aa=2*Math.PI*i/dots.length, f=Math.min(t/1.15,1);d.visible=t<1.26;d.position.set(Math.cos(aa)*(.42+f*1.23),Math.sin(aa)*(.40+f*1.30),.65);d.scale.setScalar((1-f)*(.061+(i%3)*.016));});
 renderer.render(scene,cam); }
 return {draw};
}
