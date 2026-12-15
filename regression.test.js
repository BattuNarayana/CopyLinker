const assert = require("node:assert/strict");
let receive, state, selected = "", activate;
const handlers = {};
global.chrome = {
  storage:{session:{get:async()=>structuredClone(state || {}),set:async s=>state=structuredClone(s)}},
  runtime:{onMessage:{addListener:f=>receive=f},onInstalled:{addListener(){}},
    sendMessage:message=>send(message,1)},
  tabs:{onActivated:{addListener:f=>activate=f},onRemoved:{addListener(){}}}
};
function send(message,id) {
  return new Promise(resolve=>receive(message,id?{tab:{id}}:{},resolve));
}
global.document = {addEventListener:(key,fn)=>handlers[key]=fn};
global.window = {getSelection:()=>({isCollapsed:!selected,toString:()=>selected})};
global.HTMLInputElement = class {};
global.HTMLTextAreaElement = class {};
require("./background/service-worker");
require("./content/capture");
const wait = () => new Promise(resolve=>setTimeout(resolve,200));
(async()=>{
  await send({type:"TOGGLE_SESSION"});
  handlers.mouseup();
  setTimeout(()=>selected="Alpha",40);
  await wait();
  assert.equal(state.copyLinkerState.queue[0].text,"Alpha");
  handlers.keyup({key:"ArrowRight",shiftKey:true});
  await wait();
  assert.equal(state.copyLinkerState.queue.length,1);
  document.activeElement=Object.assign(new HTMLTextAreaElement(),{
    value:"Beta",selectionStart:0,selectionEnd:4,matches:()=>false});
  handlers.keyup({key:"ArrowDown",shiftKey:true});
  await wait();
  document.activeElement=Object.assign(new HTMLInputElement(),{
    value:"secret",selectionStart:0,selectionEnd:6,matches:()=>true});
  handlers.mouseup();
  await wait();
  activate({tabId:2});
  await new Promise(resolve=>setImmediate(resolve));
  const r=await send({type:"DESTINATION_CLICK"},2);
  assert.deepEqual(r.items.map(i=>i.text),["Alpha","Beta"]);
  await send({type:"PASTE_COMPLETE",sessionId:r.sessionId},2);
  assert.equal(state.copyLinkerState.queue.length,0);
  console.log("PASS");
})().catch(e=>{console.error(e);process.exitCode=1});
