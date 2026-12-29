import {project} from './projective.mjs?v=1.31';
// Texture-mapped quad: the clip-space w term makes interpolation perspective
// correct. The output stays in the existing Canvas 2D capture pipeline.
export function makePlaneRenderer(){
 const c=document.createElement('canvas');let gl=null,program=null,buffer=null,texture=null;
 try{
  gl=c.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
  if(!gl)throw Error('WebGL unavailable');
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec4 xyzw;attribute vec2 uv;varying vec2 tex;void main(){gl_Position=xyzw;tex=uv;}'));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D art;varying vec2 tex;void main(){gl_FragColor=texture2D(art,tex);}'));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('quad link');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,n,offset] of [['xyzw',4,0],['uv',2,16]]){const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,24,offset);}
  texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.clearColor(0,0,0,0);
 }catch{gl=null;}
 // One affine image when WebGL is unavailable. This approximates the
 // perspective but avoids tile-boundary translucent seams or wireframe lines.
 function fallback(ctx,src,H,margin,logicalW,logicalH){
  const a=project(H,-margin,-margin),b=project(H,logicalW-margin,-margin),d=project(H,-margin,logicalH-margin),e=project(H,logicalW-margin,logicalH-margin);
  if(![a.x,a.y,b.x,b.y,d.x,d.y,e.x,e.y].every(Number.isFinite))return;
  const xx=((b.x-a.x)+(e.x-d.x))/(2*logicalW),xy=((d.x-a.x)+(e.x-b.x))/(2*logicalH),
        yx=((b.y-a.y)+(e.y-d.y))/(2*logicalW),yy=((d.y-a.y)+(e.y-b.y))/(2*logicalH);
  const tx=(a.x+b.x+d.x+e.x)/4-xx*logicalW/2-xy*logicalH/2,
        ty=(a.y+b.y+d.y+e.y)/4-yx*logicalW/2-yy*logicalH/2;
  ctx.save();ctx.transform(xx,yx,xy,yy,tx,ty);ctx.drawImage(src,0,0,logicalW,logicalH);ctx.restore();
 }
 function draw(ctx,src,H,w,h,margin,logicalW,logicalH){
  if(!gl||gl.isContextLost()){fallback(ctx,src,H,margin,logicalW,logicalH);return;}
  try{
   const dpr=Math.min(devicePixelRatio||1,1.5),W=Math.max(1,Math.round(w*dpr)),Ht=Math.max(1,Math.round(h*dpr));
   if(c.width!==W||c.height!==Ht){c.width=W;c.height=Ht;}gl.viewport(0,0,W,Ht);gl.clear(gl.COLOR_BUFFER_BIT);
   const data=[];
   for(const [u,v] of [[0,0],[0,1],[1,0],[1,1]]){
    const x=u*logicalW-margin,y=v*logicalH-margin,n=H[6]*x+H[7]*y+H[8];
    if(n<.18){fallback(ctx,src,H,margin,logicalW,logicalH);return;}
    data.push(2*(H[0]*x+H[1]*y+H[2])/w-n,n-2*(H[3]*x+H[4]*y+H[5])/h,0,n,u,v);
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);
   gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   ctx.drawImage(c,0,0,w,h);
  }catch{fallback(ctx,src,H,margin,logicalW,logicalH);}
 }
 return {draw};
}
