// Motion laid onto the two precise artwork plates, never onto the stone rim
// or the mermaid. Reduced motion and data-saving do not start an animation.
const desktop=[
  'M317 207Q312 239 314 260','M330 200Q327 237 328 261','M374 199Q366 239 367 256',
  'M400 195Q390 229 397 260','M441 203Q439 237 440 260','M459 210Q462 233 463 262',
  'M244 273Q238 312 236 343','M266 270Q265 307 254 346','M325 267Q322 306 320 345',
  'M390 267Q370 305 385 350','M404 266Q411 309 401 353','M474 270Q482 310 480 345',
  'M507 274Q511 312 515 347','M534 280Q539 314 539 344'
];
const phone=[
  'M93 360Q86 385 86 418','M108 355Q105 390 105 413','M145 353Q141 388 143 409',
  'M168 355Q159 389 162 413','M198 360Q204 390 204 416',
  'M40 427Q33 462 28 496','M63 423Q59 459 54 498','M100 421Q97 463 93 498',
  'M145 421Q137 461 145 501','M163 420Q169 462 160 505','M210 420Q216 462 218 501',
  'M247 425Q258 463 263 501'
];
const ns='http://www.w3.org/2000/svg';
function pane(kind,box,streams,reflections) {
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox',box);
  svg.setAttribute('preserveAspectRatio','none');
  svg.classList.add('fountain-water-'+kind);
  for(const [index,d] of [...streams,...reflections].entries()){
    const p=document.createElementNS(ns,'path');
    p.setAttribute('d',d);
    if(index>=streams.length)p.classList.add('water-reflection');
    svg.append(p);
  }
  return svg;
}
function mount(){
  const button=document.querySelector('#fountain-motion');
  const sky=document.querySelector('body[data-foreground-fountain] > .studio-sky');
  if(!button||!sky)return false;
  // Photo details are independent of motion preferences and never take focus.
  const originalLeft=document.createElement('div');
  originalLeft.className='fountain-source-left';
  originalLeft.setAttribute('aria-hidden','true');
  for(const [name,height] of [['bank',278],['water',248]]){
    const image=document.createElement('img');
    image.src='/assets/juss-original-left-'+name+'.webp';
    image.alt='';image.width=196;image.height=height;image.decoding='async';
    originalLeft.append(image);
  }
  sky.append(originalLeft);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const connection=navigator.connection;
  const water=document.createElement('div');
  water.className='fountain-water';
  water.setAttribute('aria-hidden','true');
  water.append(pane('landscape','0 0 1000 563',desktop,[
    'M260 428q73 7 157 0t130-2','M310 461q65 8 149 1','M333 513q65 4 124-3'
  ]),pane('portrait','0 0 450 800',phone,[
    'M70 591q64 9 121-1','M64 620q65 9 118-1','M76 664q70 7 135-2'
  ]));
  sky.append(water);
  let paused=false;
  function sync(){
    const allowed=!reduced.matches&&!connection?.saveData;
    water.hidden=!allowed;
    water.toggleAttribute('data-paused',paused||document.hidden);
    button.hidden=false;
    button.disabled=!allowed;
    button.textContent=!allowed?'Scene motion unavailable':paused?'Play scene motion':'Pause scene motion';
    button.setAttribute('aria-pressed',String(allowed&&!paused));
  }
  button.addEventListener('click',()=>{paused=!paused;sync()});
  reduced.addEventListener('change',sync);
  connection?.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
  return true;
}
if(!mount()){
  const observer=new MutationObserver(()=>{if(mount())observer.disconnect()});
  observer.observe(document.body,{childList:true});
}
