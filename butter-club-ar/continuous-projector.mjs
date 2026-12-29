// A single perspective-correct textured quad, not separately clipped canvas triangles.
export class ContinuousProjector {
 constructor(){
  this.canvas=document.createElement('canvas');
  const gl=this.gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
  if(!gl)return;
  const shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const prog=this.program=gl.createProgram();
  gl.attachShader(prog,shader(gl.VERTEX_SHADER,`attribute vec4 pos; attribute vec2 uv; varying vec2 tex; void main(){gl_Position=pos;tex=uv;}`));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float; varying vec2 tex; uniform sampler2D image; void main(){gl_FragColor=texture2D(image,tex);}`));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  this.buffer=gl.createBuffer();this.texture=gl.createTexture();this.pos=gl.getAttribLocation(prog,'pos');this.uv=gl.getAttribLocation(prog,'uv');
 }
 draw(sprite,corners,w,h){
  const gl=this.gl;if(!gl||gl.isContextLost()||corners.some(p=>!Number.isFinite(p.x+p.y+p.w)||p.w<=0))return false;
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  const data=[];for(let i=0;i<4;i++){const p=corners[i],u=i%2,v=i>>1;data.push((p.x*2/w-1)*p.w,(1-p.y*2/h)*p.w,0,p.w,u,v)}
  gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(this.pos);gl.vertexAttribPointer(this.pos,4,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(this.uv);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,24,16);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sprite);gl.uniform1i(gl.getUniformLocation(this.program,'image'),0);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.flush();return true;
 }
}
