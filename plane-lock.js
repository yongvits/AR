import {Matrix4,Vector3} from './three.js';
import {homography} from './tracker-math.js?v=0.19';

// Correct the plane in clip space so an approximate mobile camera FOV
// cannot leave the virtual portal floating off the observed image edges.
export function planeLockProjection(base,cameraFromWorld,pose,width,aspect,corners,fw,fh,out){
 const h=width*aspect/2,w=width/2;
 const predicted=[[-w,h],[w,h],[w,-h],[-w,-h]].map(([x,y])=>{
  const p=new Vector3(x,y,0).applyMatrix4(pose).applyMatrix4(cameraFromWorld).applyMatrix4(base);
  return {x:p.x,y:p.y};
 });
 const wanted=corners.map(p=>({x:2*p.x/fw-1,y:1-2*p.y/fh}));
 const H=homography(predicted,wanted);
 if(!H||!H.every(Number.isFinite))return false;
 // Refuse a degenerate correction away from the marker as well.
 for(const [x,y] of [[-1,-1],[-1,1],[1,-1],[1,1],[0,0]]){
  const d=H[6]*x+H[7]*y+1;
  if(d<.55||d>1.8||Math.hypot((H[0]*x+H[1]*y+H[2])/d-x,(H[3]*x+H[4]*y+H[5])/d-y)>.7)return false;
 }
 // A projective warp changes W. If Z is unchanged, sloped parts of a
 // valid scene can land beyond the GPU's far clip plane (Z > W).
 // Give Z and W the same correction; this preserves the far margin
 // and depth ordering for points on the same corrected screen ray.
 out.multiplyMatrices(new Matrix4().set(H[0],H[1],0,H[2],H[3],H[4],0,H[5],H[6],H[7],1,0,H[6],H[7],0,1),base);
 return true;
}
