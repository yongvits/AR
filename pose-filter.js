import {Vector3,Quaternion,Matrix4} from './three.js';

const unit=new Vector3(1,1,1), clamp=(v,a,b)=>Math.max(a,Math.min(v,b));

// Smooth one rigid transform rather than four independently lagged corners.
// Ease slowly only near rest; close the gap quickly during sustained motion.
export class PoseFilter{
 constructor(){this.reset()}
 reset(){
  this.initialized=false;this.position=new Vector3();this.rotation=new Quaternion();
  this.targetPosition=new Vector3();this.targetRotation=new Quaternion();
  this.p=new Vector3();this.q=new Quaternion();this.s=new Vector3();
  this.pending=null;this.confidence=1;
 }
 push(matrix,confidence=1){
  const {p,q,s}=this;matrix.decompose(p,q,s);
  if(![p.x,p.y,p.z,q.x,q.y,q.z,q.w].every(Number.isFinite)||p.z>=0)return false;
  if(this.initialized){
   const depth=Math.max(.05,-this.targetPosition.z);
   const jump=p.distanceTo(this.targetPosition)/depth,angle=q.angleTo(this.targetRotation);
   if(jump>.22||angle>.65){
    if(!this.pending||p.distanceTo(this.pending.p)>.08*Math.max(.1,-p.z)||q.angleTo(this.pending.q)>.22){
     this.pending={p:p.clone(),q:q.clone()};return false;
    }
   }
  }
  this.pending=null;this.confidence=clamp(Number.isFinite(confidence)?confidence:1,0,1);
  this.targetPosition.copy(p);this.targetRotation.copy(q);
  if(!this.initialized){this.position.copy(p);this.rotation.copy(q);this.initialized=true}
  return true;
 }
 step(dt,out=new Matrix4()){
  if(!this.initialized)return null;
  const depth=Math.max(.05,-this.position.z);
  const shift=this.position.distanceTo(this.targetPosition)/depth;
  const turn=this.rotation.angleTo(this.targetRotation);
  const move=clamp(Math.max((shift-.003)/.025,(turn-.012)/.12),0,1);
  const slow=.060+.055*(1-this.confidence),fast=.016;
  const alpha=1-Math.exp(-clamp(dt,0,.1)/(slow+(fast-slow)*move));
  this.position.lerp(this.targetPosition,alpha);this.rotation.slerp(this.targetRotation,alpha);
  return out.compose(this.position,this.rotation,unit);
 }
}
