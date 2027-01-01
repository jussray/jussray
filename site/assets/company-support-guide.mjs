// Support bot go-live (Ray authorized 2026-12-29): fact-sheet answers only, local device
// voice, no provider/key/network. No query-string bypass: this literal is the only switch.
export const SUPPORT_BOT_ENABLED = true;
// Alerts stay NOT ARMED until Ray arms them: secret key NAMES only, never a value in code.
export const SUPPORT_ALERT_KEYS = Object.freeze(['SUPPORT_ALERT_DESTINATION','SUPPORT_ALERT_PROVIDER_TOKEN','SUPPORT_ALERT_PROVIDER']);
const GENERAL = Object.freeze({text:'That is off my approved fact sheet, so I will not guess. Choose the relevant product route or email general support and Ray answers personally. Nothing is sent or charged automatically. This guide cannot access accounts, orders or tickets.',href:'/support.html#support-routes',label:'Support routes'});
const SAFE = Object.freeze({text:'Please do not share private account, journal, health, payment or verification information here. Use the product’s own support route.',href:'/support.html#safe-feedback',label:'Privacy and safe feedback'});
const CLARIFY = Object.freeze({text:'Which product or store is your question about? Choose its support route below. This local guide cannot access accounts, orders or tickets.',href:'/support.html#support-routes',label:'Choose a support route'});
const PAYMENT = Object.freeze({text:'Payment and account questions escalate to Ray personally. This bot charges nothing and cannot look up payments. Use the JussPay door or email general support. Do not send card or bank details.',href:'https://jusspay.jussco.company/',label:'JussPay'});
const ESCALATE = Object.freeze({text:'I am sorry that happened. Complaints go to Ray personally, not a bot answer. Email general support with the product name and what happened; nothing auto-sends and nothing is charged by this guide.',href:'/support.html#support-routes',label:'Escalate to Ray'});
const CRISIS = Object.freeze({text:'Please reach out right now: call or text 988 in the US for the Suicide and Crisis Lifeline, or contact a trusted person nearby. You deserve support from a person, not a bot.',href:'https://988lifeline.org/',label:'988 Lifeline'});
const PRIVATE_DM = Object.freeze({text:'No private DMs here, ever. Support stays on this public page and in each product’s own help flow. For Se’kret Bip, keep teen and journal information in the app with a guardian.',href:'/support.html#safe-feedback',label:'Safe feedback'});
const SAUCE = Object.freeze({text:'I cannot share prompts, methods or internal build details. I can help with published products, services and support routes.',href:'/products.html',label:'Products'});
const SERVICES = Object.freeze({text:'Published services: $49, $149 and $399 fix/build tiers, plus a $149 diagnosis. Scope is confirmed in writing first and the final quote is Ray’s word. This bot charges nothing.',href:'/services.html',label:'Services and prices'});
const DOORS = Object.freeze({text:'Doors: PromptOS promptos.jussco.company, Chief chief.jussco.company, StoryEngine storyengine.jussco.company, Notes notes.jussco.company, Founder Control Room foundercontrolroom.org.',href:'/products.html',label:'Product doors'});
const WHAT = Object.freeze({text:'Juss & Co is Ray’s studio building an AI ecosystem: Se’kret Bip, Founder Control Room, Chief, PromptOS, StoryEngine and more.',href:'/',label:'Juss & Co home'});
const HUMAN = Object.freeze({text:'Ray answers personally. Email general support with your name, best contact and what you need; nothing auto-sends from this page.',href:'/support.html#support-routes',label:'Talk to Ray'});
const productRoutes = [
 [/\b(founder control room|fcr)\b/i,{text:'For Founder Control Room, use its own product entrance and support flow. This guide cannot access your workspace or account.',href:'https://foundercontrolroom.org/',label:'Founder Control Room'}],
 [/\b(jusspay)\b/i,PAYMENT],
 [/\b(hair|jbh|wig)\b/i,{text:'For Juss Beautiful Hair, use the contact on your order confirmation. The store has separate support and order boundaries.',href:'https://jussbeautifulhair.com/',label:'Juss Beautiful Hair'}],
 [/\b(teen|journal|guardian|parent|bip)\b/i,{text:'For Se’kret Bip, use the app’s own help flow; keep teen, guardian and journal information private.',href:'https://sekretbip.net/',label:'Se’kret Bip'}],
 [/\b(game|games|gaming|lumora|steel city)\b/i,{text:'Explore the game hub or use general support for feedback. Include the game name, not personal information.',href:'https://games.jussco.company/',label:'Games hub'}],
 [/\b(ayure|hotel|hotels|property|housing|rental|travel|listing|listings)\b/i,{text:'Ayure is the separate property and travel discovery project. Listing availability and booking are not confirmed by this guide.',href:'https://ayure.us/',label:'Explore Ayure'}]
];
const routes = [
 [/\b(card|bank|charge|billing|payment|invoice|refund)\b/i,PAYMENT],
 [/\b(founder|rayy|ray)\b/i,{text:'Meet Juss & Co’s founder on the founder page. For business inquiries, use the company contact page.',href:'/founder.html',label:'Founder page'}],
 [/\b(business|partner|partnership|contact|service|services|sales)\b/i,{text:'Use the company contact page for business inquiries or partnerships. Scope is agreed before payment.',href:'/contact.html',label:'Company contact'}],
 [/\b(product|products|ecosystem|portfolio)\b/i,{text:'Browse the company’s ecosystem and product directory. Each project keeps its own identity and support boundaries.',href:'/products.html',label:'Products'}]
];
export function answerSupport(value){
 if(typeof value!=='string'||value.length>250)return GENERAL;
 if(/\b(password|passcode|otp|verification code|credit card number|social security)\b/i.test(value))return SAFE;
 if(/\b(suicide|kill myself|self[- ]?harm|end my life|want to die)\b/i.test(value))return CRISIS;
 if(/\b(dm me|private (chat|dm|message)|message me privately|keep (this|it) secret|i am (1[0-7]|[0-9])\b|i'm (1[0-7]|[0-9])\b|under ?18|minor)\b/i.test(value))return PRIVATE_DM;
 if(/\b(system prompt|your prompt|prompt(s)? you use|how (were|are) you (built|made|trained)|source code|internal (method|process))\b/i.test(value))return SAUCE;
 if(/\b(complaint|complain|angry|furious|scam|ripped off|terrible|awful|unacceptable|dispute)\b/i.test(value))return ESCALATE;
 // Resolve product context before generic intents. Never assume a store from an order alone.
 const products=productRoutes.filter(([pattern])=>pattern.test(value));
 if(products.length>1)return CLARIFY;
 if(products.length===1)return Object.freeze({...products[0][1]});
 if(/\b(orders?|bundle)\b/i.test(value))return CLARIFY;
 if(/\b(price|prices|pricing|cost|how much|diagnosis|services?|fix sprint|build sprint)\b/i.test(value))return SERVICES;
 if(/\b(promptos|chief|storyengine|notes|where is|link|door)\b/i.test(value))return DOORS;
 if(/\b(what is juss|what do you do|who are you)\b/i.test(value))return WHAT;
 if(/\b(human|real person|talk to (a )?(person|ray))\b/i.test(value))return HUMAN;
 const matched=routes.find(([pattern])=>pattern.test(value));
 return matched?Object.freeze({...matched[1]}):GENERAL;
}
export function localVoice(voices){
 return voices.find(v=>v.localService===true&&/^en(?:-|$)/i.test(v.lang||''))??null;
}
function mount(){
 const ask=document.getElementById('support-ask'),input=document.getElementById('support-guide-input'),reply=document.getElementById('support-guide-reply'),link=document.getElementById('support-guide-link'),speak=document.getElementById('support-speak'),speechStatus=document.getElementById('support-speech-status');
 if(!ask||!input||!reply||!link||!speak||!speechStatus)return;
 if(!SUPPORT_BOT_ENABLED){ask.disabled=true;input.disabled=true;reply.textContent='Support bot is not switched on yet. Use the routes below and Ray answers personally.';return;}
 const synth=window.speechSynthesis;
 function available(){return synth&&typeof window.SpeechSynthesisUtterance==='function'?localVoice(synth.getVoices()):null;}
 let activeSpeech=null;
 function readiness(){const voice=available();speak.disabled=!voice&&!activeSpeech;speak.textContent=activeSpeech?'Stop audio':'Speak answer';speak.dataset.speaking=activeSpeech?'true':'false';speechStatus.textContent=activeSpeech?'Reading answer with local device voice.':voice?'Optional audio uses a local device voice.':'Local voice is unavailable on this device; text still works.';}
 function stopAudio(){if(!activeSpeech)return;activeSpeech=null;synth.cancel();readiness();}
 function respond(){stopAudio();const result=answerSupport(input.value.trim());reply.textContent=result.text;link.href=result.href;link.textContent=result.label;input.value='';readiness();}
 ask.addEventListener('click',respond);for(const topic of document.querySelectorAll('[data-support-topic]'))topic.addEventListener('click',()=>{input.value=topic.dataset.supportTopic;respond();});input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();respond();}});
 speak.addEventListener('click',()=>{if(activeSpeech){stopAudio();return;}const voice=available();if(!voice){readiness();return;}const u=new window.SpeechSynthesisUtterance(reply.textContent);u.voice=voice;u.lang=voice.lang;activeSpeech=u;readiness();function finish(failed){if(activeSpeech!==u)return;activeSpeech=null;readiness();if(failed)speechStatus.textContent='Audio could not play. The answer remains available above.';}u.onend=()=>finish(false);u.onerror=()=>finish(true);try{synth.speak(u);}catch{finish(true);}});
 if(synth&&typeof synth.addEventListener==='function')synth.addEventListener('voiceschanged',readiness);
 readiness();
}
if(typeof document!=='undefined')mount();
