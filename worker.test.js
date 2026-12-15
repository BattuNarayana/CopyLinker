const assert=require('node:assert/strict');
let data={}, receive, removed;
global.chrome={runtime:{onMessage:{addListener:f=>receive=f},getURL:()=>'chrome-extension://test/'},
 tabs:{query:async()=>[],onRemoved:{addListener:f=>removed=f}},
 storage:{session:{get:async()=>structuredClone(data),set:async d=>data=structuredClone(d)}}};
require('./background/service-worker');
function send(type,id,extra={}) {
 return new Promise(resolve=>receive({type,...extra},id?{tab:{id,active:true},url:'https://example.org',documentId:'d'+id}:{},resolve));
}
(async()=>{
 const capture=(text,id=1)=>send('CAPTURE_SELECTION',id,{text});
 const click=id=>send('DESTINATION_CLICK',id);
 assert(!(await capture('off')).success);
 await send('TOGGLE_SESSION');
 const items=Array.from({length:100},(_,i)=>'  line '+i);
 await Promise.all(items.map(t=>capture(t)));
 assert(!(await capture('overflow')).success);
 assert(!(await click(1)).success);
 const [a,b]=await Promise.all([click(2),click(3)]);
 assert.deepEqual(a.items.map(i=>i.text),items);
 assert(!b.success);
 assert(!(await send('PASTE_COMPLETE',3,a)).success);
 assert((await send('FAILED',2,a)).success);
 await removed(1);
 const retry=await click(2);
 assert.equal(retry.items.length,100);
 assert(!(await send('PASTE_COMPLETE',2,a)).success);
 assert((await send('PASTE_COMPLETE',2,retry)).success);
 assert(!(await click(3)).success);
 await capture('new',4);
 await click(2);
 data.copyLinkerState.deadline=1;
 assert((await click(3)).success);
 await send('CANCEL_SESSION');
 assert.equal(data.copyLinkerState.queue.length,0);
 console.log('PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
