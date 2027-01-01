import test from 'node:test';
import assert from 'node:assert/strict';
let sequence=0;
async function fixture(){
 const ids=['support-ask','support-guide-input','support-guide-reply','support-guide-link','support-speak','support-speech-status'];
 const nodes=Object.fromEntries(ids.map(id=>[id,{textContent:'Welcome',value:'',disabled:false,dataset:{},events:{},addEventListener(type,fn){this.events[type]=fn;}}]));
 const voice={localService:true,lang:'en-US'},speech={active:null,cancelCount:0,getVoices:()=>[voice],cancel(){this.cancelCount++;this.active=null;},speak(u){this.active=u;u.onstart?.();},addEventListener(){}};
 globalThis.document={getElementById:id=>nodes[id],querySelectorAll:()=>[]};
 globalThis.window={speechSynthesis:speech,SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}};
 globalThis.SpeechSynthesisUtterance=window.SpeechSynthesisUtterance;
 try{await import(`../site/assets/company-support-guide.mjs?fixture=${sequence++}`);}finally{delete globalThis.document;}
 return {speech,nodes,ask(q){nodes['support-guide-input'].value=q;nodes['support-ask'].events.click();},speak(){nodes['support-speak'].events.click();}};
}
test('changing the question cancels stale speech and resets the speaking indicator',async()=>{
 const f=await fixture();f.ask('Games');f.speak();const old=f.speech.active;assert.ok(old);f.ask('JussPay');assert.equal(f.speech.active,null);assert.equal(f.nodes['support-guide-link'].href,'https://jusspay.jussco.company/');assert.equal(f.nodes['support-speak'].textContent,'Speak answer');old.onend?.();assert.equal(f.nodes['support-speak'].textContent,'Speak answer');
});
test('speech can be stopped and completion cannot overwrite a newer answer',async()=>{
 const f=await fixture();f.ask('Games');f.speak();assert.equal(f.nodes['support-speak'].textContent,'Stop audio');const old=f.speech.active;f.speak();assert.equal(f.speech.active,null);f.ask('Founder Control Room');f.speak();const newer=f.speech.active;old.onerror?.();assert.equal(f.nodes['support-speak'].textContent,'Stop audio');assert.equal(f.speech.active,newer);newer.onend?.();assert.equal(f.nodes['support-speak'].textContent,'Speak answer');
});
test('only a local voice is available to the guide',async()=>{
 const {localVoice,answerSupport}=await import('../site/assets/company-support-guide.mjs');
 assert.equal(localVoice([{localService:false,lang:'en-US'}]),null);
 assert.equal(answerSupport('JussPay help').href,'https://jusspay.jussco.company/');
 assert.equal(answerSupport('Founder Control Room help').href,'https://foundercontrolroom.org/');
});
