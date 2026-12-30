const links=document.querySelectorAll('.world-link'),note=document.querySelector('#world-support');
const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const android=/Android/i.test(navigator.userAgent);
const base=new URL('./',location.href);
const fallback=new URL(location.href);fallback.searchParams.set('world','unsupported');fallback.hash='';
function unsupported(){note.hidden=false;note.textContent='World AR requires an ARKit-compatible iPhone or iPad (Safari), or an ARCore-compatible Android device (Chrome).';}
for(const link of links){
 const name=link.dataset.model,glb=new URL('world/butter-'+name+'.glb?v=2.3.6',base),usdz=new URL('world/butter-'+name+'.usdz?v=2.3.6',base);
 if(ios){link.rel='ar';link.href=usdz.href;}
 else if(android){link.href='intent://arvr.google.com/scene-viewer/1.0?file='+encodeURIComponent(glb.href)+'&mode=ar_only&resizable=true#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url='+encodeURIComponent(fallback.href)+';end;';}
 else{link.href='#world-support';link.addEventListener('click',e=>{e.preventDefault();unsupported();});}
}
if(new URLSearchParams(location.search).get('world')==='unsupported')unsupported();
