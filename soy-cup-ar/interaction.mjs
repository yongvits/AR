// One tap smiles and bounces. Three deliberate face taps within 1.15 seconds
// trigger a short angry reaction. Further taps cannot keep the mascot angry.
export function makeCupInteraction(){
 let taps=[],smile=-Infinity,bounce=-Infinity,anger=-Infinity;
 function reset(){taps=[];smile=bounce=anger=-Infinity;}
 function tap(now){
  if(now-anger<2800)return 'angry';
  taps=taps.filter(t=>now-t<=1150);taps.push(now);
  bounce=now;
  if(taps.length>=3){anger=now;smile=-Infinity;taps=[];return 'angry';}
  smile=now;return 'smile';
 }
 function sample(now){
  return {smileAge:(now-smile)/1000,tapAge:(now-bounce)/1000,
    angerAge:now-anger<2800?(now-anger)/1000:Infinity};
 }
 return {tap,sample,reset};
}
