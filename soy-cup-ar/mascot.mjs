// Draw the actual guide artwork as an upright, unmirrored relief.
export function makeScene(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('Canvas unavailable');
 const dpi=Math.min(devicePixelRatio||1,1.8), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const art=document.createElement('canvas'),side=document.createElement('canvas');
 const img=new Image();
 let ready=false, oldW=0, oldH=0;
 img.onload=()=>{
   art.width=side.width=img.naturalWidth;art.height=side.height=img.naturalHeight;
   const a=art.getContext('2d',{willReadFrequently:true}),b=side.getContext('2d');
   a.drawImage(img,0,0);const front=a.getImageData(0,0,art.width,art.height), back=b.createImageData(art.width,art.height);
   for(let i=0;i<front.data.length;i+=4){
     // The isolated source is ochre (#d38405) on cream (#fff7e1).
     // Recover the soft edge from the blue channel and make all paper pixels transparent.
     const coverage=Math.max(0,Math.min(1,(225-front.data[i+2])/220));
     const alpha=coverage<.065?0:Math.round(255*Math.min(1,(coverage-.035)/.93));
     front.data[i]=211;front.data[i+1]=132;front.data[i+2]=5;front.data[i+3]=alpha;
     back.data[i]=128;back.data[i+1]=72;back.data[i+2]=24;back.data[i+3]=alpha;
   }
   a.putImageData(front,0,0);b.putImageData(back,0,0);ready=true;
 };
 img.src='./target.webp';
 function draw({w,h,x,y,scale,ang,t,visible,live}){
   if(w!==oldW||h!==oldH){oldW=w;oldH=h;canvas.width=Math.max(1,Math.round(w*dpi));canvas.height=Math.max(1,Math.round(h*dpi));}
   ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h);
   if(!ready||!visible)return;
   const p=reduced?1:Math.min(t/.8,1);
   const grow=.71+.29*(1-Math.pow(1-p,3))+.075*Math.sin(p*Math.PI);
   const sway=reduced?0:Math.sin(t*2.5)*.035*p;
   const fw=scale*1.65*grow,fh=fw*art.height/art.width;
   const lift=reduced?0:(1-p)*scale*.52+Math.sin(t*2.25)*scale*.045*p;
   ctx.save();ctx.translate(x,Math.max(y,fh*.5+10)+lift);ctx.rotate(ang+sway);
   const goldDepth=Math.min(9,fw*.039),dx=goldDepth*(.54+Math.sin(t*1.7)*.15),dy=goldDepth*.68;
   ctx.shadowColor=live?'rgba(87,45,17,.38)':'rgba(128,67,13,.22)';ctx.shadowBlur=live?10:16;ctx.shadowOffsetY=live?4:10;
   ctx.drawImage(side,-fw/2+dx,-fh/2+dy,fw,fh);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
   for(let j=6;j>0;j--)ctx.drawImage(side,-fw/2+dx*j/7,-fh/2+dy*j/7,fw,fh);
   ctx.drawImage(art,-fw/2,-fh/2,fw,fh);
   ctx.restore();
 }
 return {draw};
}
