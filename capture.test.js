const assert = require("node:assert/strict");
let session, reads = 0;
const handlers = {}, sent = [];
global.chrome = {runtime:{
  id:"test", onMessage:{addListener:fn=>session=fn},
  sendMessage:async msg=>{sent.push(msg);return {active:false,success:true};}
}};
global.Element = class {};
global.HTMLInputElement = class extends Element {matches(){return true;}};
global.HTMLTextAreaElement = class extends Element {};
global.document = {addEventListener:(key,fn)=>handlers[key]=fn};
global.window = {addEventListener:(key,fn)=>handlers[key]=fn,getSelection(){reads++;return "  preserved";}};
require("./content/capture");
const event = {isTrusted:true,button:0,composedPath:()=>[]};
handlers.mouseup(event);
assert.equal(reads,0);
session({type:"SESSION",active:true});
handlers.mouseup({...event,isTrusted:false});
document.activeElement = new HTMLInputElement();
handlers.mouseup(event);
assert.equal(reads,0);
document.activeElement = null;
handlers.mouseup(event);
assert.deepEqual(sent,[{type:"IS_ACTIVE"},{type:"CAPTURE_SELECTION",text:"  preserved"}]);
session({type:"SESSION",active:false});
handlers.mouseup(event);
assert.equal(reads,1);
console.log("Capture tests passed");
(async () => {
  document.getSelection = () => ({isCollapsed:false});
  chrome.runtime.sendMessage = async msg => {
    sent.push(msg);
    return {active:true,success:true};
  };
  const field = new HTMLInputElement();
  Object.assign(field,{matches:()=>false,selectionStart:0,selectionEnd:0,value:""});
  document.activeElement = field;
  await handlers.mouseup(event);
  assert.deepEqual(sent.slice(-2),[{type:"IS_ACTIVE"},{type:"CAPTURE_SELECTION",text:"  preserved"}]);
  field.selectionEnd = 3;
  field.value = "ABC";
  await handlers.mouseup(event);
  assert.equal(sent.at(-1).text,"ABC");
  session({type:"PING"}, {}, result=>assert.equal(result.ready,true));
  console.log("Missed activation, focused input, tab handshake passed");
})().catch(e=>{console.error(e);process.exitCode=1});
