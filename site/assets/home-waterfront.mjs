import './waterfront-motion.mjs';
const body=document.body,clear=document.querySelector('.waterfront-clear');
const panels=[...document.querySelectorAll('.site-header,main,.page-footer')];
function setClear(on){body.dataset.clearScene=String(on);clear.setAttribute('aria-pressed',String(on));clear.textContent=on?'Back to site':'Scenery';for(const p of panels)p.inert=on;}
clear.addEventListener('click',()=>setClear(body.dataset.clearScene!=='true'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&body.dataset.clearScene==='true')setClear(false)});
const quotes=['Build what you wish existed. Then hold the door open.','Build systems that give people more freedom, not less.'];
let current=0;const q=document.querySelector('[data-home-quote-window] blockquote p'),dots=document.querySelector('.waterfront-quote-dots');
function show(delta){current=(current+delta+quotes.length)%quotes.length;q.textContent=quotes[current];dots.textContent=current?'○ ●':'● ○';}
document.querySelector('.waterfront-quote-prev').addEventListener('click',()=>show(-1));
document.querySelector('.waterfront-quote-next').addEventListener('click',()=>show(1));
document.querySelector('.waterfront-actions a[href="#scene-ecosystem"]').addEventListener('click',e=>{e.preventDefault();document.querySelector('#scene-ecosystem').open=true;document.querySelector('#ecoNext').focus({preventScroll:true});});
