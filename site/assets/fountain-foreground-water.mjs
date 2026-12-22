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
function pane(kind,box,streams,reflections,splashes) {
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox',box);
  svg.setAttribute('preserveAspectRatio','none');
  svg.classList.add('fountain-water-'+kind);
  // The painted plate remains the continuous water. Add a fine translucent
  // ribbon behind moving droplets, small impact arcs, and lake glints.
  // Deterministic phase variation prevents synchronized blinking.
  function layer(paths,klass){
    for(const [index,d] of paths.entries()){
      const p=document.createElementNS(ns,'path');
      p.setAttribute('d',d);p.classList.add(klass);
      p.style.setProperty('--water-delay',(-.17*(index%7)).toFixed(2)+'s');
      p.style.setProperty('--water-duration',(1.08+.17*(index%5)).toFixed(2)+'s');
      svg.append(p);
    }
  }
  layer(streams,'water-ribbon');
  layer(streams,'water-stream');
  layer(splashes,'water-splash');
  layer(reflections,'water-reflection');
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
    'M260 428q73 7 157 0t130-2','M310 461q65 8 149 1','M333 513q65 4 124-3',
    'M326 439q31 4 61 0t61 1','M339 482q30 4 75-1','M299 541q38 3 89 0'
  ],[
    'M306 260q18 4 39 0','M358 261q19 5 42 0','M438 262q14 3 29 0',
    'M226 347q19 5 42 1','M310 347q20 5 39 1','M376 350q20 4 40 0','M478 348q31 5 66 0'
  ]),pane('portrait','0 0 450 800',phone,[
    'M70 591q64 9 121-1','M64 620q65 9 118-1','M76 664q70 7 135-2',
    'M109 636q19 4 39 0t50 0','M117 692q25 4 52 0','M91 748q29 4 62 0'
  ],[
    'M77 416q14 4 31 0','M133 413q20 5 39 1','M191 416q12 4 24 0',
    'M24 499q18 4 39 0','M82 499q17 4 33 0','M133 504q20 4 39 0','M211 501q28 4 52 0'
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
