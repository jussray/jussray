const GENERAL = Object.freeze({text:'Choose the relevant product route or email general support. This guide cannot access accounts, orders or tickets.',href:'/support.html#support-routes',label:'Support routes'});
const SAFE = Object.freeze({text:'Please do not share private account, journal, health, payment or verification information here. Use the product’s own support route.',href:'/support.html#safe-feedback',label:'Privacy and safe feedback'});
const CLARIFY = Object.freeze({text:'Which product or store is your question about? Choose its support route below. This local guide cannot access accounts, orders or tickets.',href:'/support.html#support-routes',label:'Choose a support route'});
const PAYMENT = Object.freeze({text:'For a payment or account question, use JussPay support. Do not send card or bank details.',href:'https://jusspay.jussco.company/support',label:'JussPay support'});
const productRoutes = [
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
 // Resolve product context before generic intents. Never assume a store from an order alone.
 const products=productRoutes.filter(([pattern])=>pattern.test(value));
 if(products.length>1)return CLARIFY;
 if(products.length===1)return Object.freeze({...products[0][1]});
 if(/\b(orders?|bundle)\b/i.test(value))return CLARIFY;
 const matched=routes.find(([pattern])=>pattern.test(value));
 return matched?Object.freeze({...matched[1]}):GENERAL;
}
export function localVoice(voices){
 return voices.find(v=>v.localService===true&&/^en(?:-|$)/i.test(v.lang||''))??null;
}
function mount(){
 const ask=document.getElementById('support-ask'),input=document.getElementById('support-guide-input'),reply=document.getElementById('support-guide-reply'),link=document.getElementById('support-guide-link'),speak=document.getElementById('support-speak'),speechStatus=document.getElementById('support-speech-status');
 if(!ask||!input||!reply||!link||!speak||!speechStatus)return;
 const synth=window.speechSynthesis;
 function available(){return synth&&typeof window.SpeechSynthesisUtterance==='function'?localVoice(synth.getVoices()):null;}
 function readiness(){const voice=available();speak.disabled=!voice;speechStatus.textContent=voice?'Optional audio uses a local device voice.':'Local voice is unavailable on this device; text still works.';}
 function respond(){const result=answerSupport(input.value.trim());reply.textContent=result.text;link.href=result.href;link.textContent=result.label;input.value='';readiness();}
 ask.addEventListener('click',respond);for(const topic of document.querySelectorAll('[data-support-topic]'))topic.addEventListener('click',()=>{input.value=topic.dataset.supportTopic;respond();});input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();respond();}});
 speak.addEventListener('click',()=>{const voice=available();if(!voice){readiness();return;}synth.cancel();const u=new SpeechSynthesisUtterance(reply.textContent);u.voice=voice;u.lang=voice.lang;u.onerror=()=>{speechStatus.textContent='Audio could not play. The answer remains available above.';};synth.speak(u);});
 if(synth&&typeof synth.addEventListener==='function')synth.addEventListener('voiceschanged',readiness);
 readiness();
}
if(typeof document!=='undefined')mount();
