// Launch native device viewers only on explicit user tap; no GPS or camera request here.
const a=document.querySelector('#world-ar'), note=document.querySelector('#world-support');
const isiOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const android=/Android/i.test(navigator.userAgent);
const base=new URL('./',location.href);
const glb=new URL('world/oonoon.glb',base), usdz=new URL('world/oonoon.usdz',base);
glb.searchParams.set('v','1.3');usdz.searchParams.set('v','1.3');
const fallback=new URL(location.href);fallback.searchParams.set('world','unsupported');fallback.hash='';
function unsupported(){
 note.hidden=false;note.textContent='World AR requires an ARKit-compatible iPhone or iPad (Safari), or an ARCore-compatible Android device (Chrome).';
}
if(isiOS){a.rel='ar';a.href=usdz.href;}
else if(android){a.href='intent://arvr.google.com/scene-viewer/1.0?file='+encodeURIComponent(glb.href)+'&mode=ar_only&resizable=true#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url='+encodeURIComponent(fallback.href)+';end;';}
else a.addEventListener('click',e=>{e.preventDefault();unsupported();});
if(new URLSearchParams(location.search).get('world')==='unsupported')unsupported();
