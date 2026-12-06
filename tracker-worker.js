self.window=self;
importScripts('./jsfeat.js','./tracker-kernel.js?v=0.19');
const tracker=new MushroomTracker.Tracker();
self.onmessage=({data:d})=>{try{if(d.type==='reset'){tracker.reset()}else if(d.type==='compile'){const result=tracker.compile(new Uint8ClampedArray(d.buffer),d.width,d.height);self.postMessage({type:'compiled',...result})}else if(d.type==='frame'){const result=tracker.process(new Uint8ClampedArray(d.buffer),d.width,d.height,d.time);delete result.from;self.postMessage({type:'result',id:d.id,time:d.time,...result})}}catch(e){self.postMessage({type:'error',message:e.message})}};
