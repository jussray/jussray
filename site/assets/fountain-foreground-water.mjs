// Motion is registered to the two precise artwork plates. The stone rim and
// real controls stay fixed. Reduced motion and data-saving do not start motion.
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
// Source-art motion: sample the exact approved plate, with stationary feathered
// masks so only existing pixels move. Coordinates use each plate's viewBox.
const artRegions={
  landscape:[
    ['mermaid-tail',735,436,82,36,6.8],['mermaid-hair',935,322,43,63,7.4],
    ['distant-waterfall',339,183,13,26,1.9],['distant-waterfall',619,245,24,72,2.2],
    ['floating-lotus',56,431,48,30,5.7],['floating-lotus',211,522,99,40,6.5],
    ['floating-lotus',815,522,96,40,7.1],['floating-lotus',951,438,49,30,6.1]
  ],
  portrait:[
    ['mermaid-tail',245,588,76,34,6.8],['mermaid-hair',426,473,29,58,7.4],
    ['distant-waterfall',91,339,14,30,1.9],['distant-waterfall',261,371,18,48,2.2],
    ['floating-lotus',24,596,25,21,5.7],['floating-lotus',57,724,90,43,6.5],
    ['floating-lotus',375,724,86,43,7.1],['floating-lotus',421,595,34,27,6.1]
  ]
};
function svgNode(tag,attrs={}){
  const el=document.createElementNS(ns,tag);
  for(const [name,value] of Object.entries(attrs))el.setAttribute(name,String(value));
  return el;
}
function artPane(kind,width,height){
  const svg=svgNode('svg',{viewBox:`0 0 ${width} ${height}`,preserveAspectRatio:'none'});
  svg.classList.add('fountain-art-'+kind);
  const defs=svgNode('defs'),plateId='fountain-motion-plate-'+kind;
  const plate=svgNode('image',{id:plateId,width,height,preserveAspectRatio:'none',
    'data-plate-src':`/assets/juss-fountain-foreground${kind==='portrait'?'-portrait':''}.webp`});
  defs.append(plate);
  const gradient=svgNode('radialGradient',{id:'fountain-motion-feather-'+kind});
  gradient.append(svgNode('stop',{offset:'0%','stop-color':'white'}),
    svgNode('stop',{offset:'73%','stop-color':'white'}),
    svgNode('stop',{offset:'100%','stop-color':'white','stop-opacity':0}));
  defs.append(gradient);
  svg.append(defs);
  for(const [index,[type,cx,cy,rx,ry,seconds]] of artRegions[kind].entries()){
    const id=`fountain-motion-mask-${kind}-${index}`;
    const mask=svgNode('mask',{id,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',
      x:cx-rx,y:cy-ry,width:rx*2,height:ry*2});
    mask.append(svgNode('ellipse',{cx,cy,rx,ry,fill:`url(#fountain-motion-feather-${kind})`}));
    defs.append(mask);
    const region=svgNode('g',{mask:`url(#${id})`}),sample=svgNode('use',{href:'#'+plateId});
    sample.classList.add('scene-art-sample',type);
    sample.style.setProperty('--art-duration',seconds+'s');
    sample.style.setProperty('--art-delay',(-index*.73).toFixed(2)+'s');
    region.append(sample);svg.append(region);
  }
  return svg;
}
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
  // Preserve the two existing lossless reference crops as decorative scenery.
  // They remain separate from the animated plate and never intercept controls.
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
  const portraitMedia=matchMedia('(max-width: 700px)');
  const art=document.createElement('div');
  art.className='fountain-art-motion';
  art.setAttribute('aria-hidden','true');
  const landscapeArt=artPane('landscape',1000,563),portraitArt=artPane('portrait',450,800);
  art.append(landscapeArt,portraitArt);
  sky.append(art);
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
  let inView=typeof IntersectionObserver!=='function';
  function sync(){
    const allowed=!reduced.matches&&!connection?.saveData;
    water.hidden=!allowed;
    art.hidden=!allowed;
    const motionPaused=paused||document.hidden||!inView;
    water.toggleAttribute('data-paused',motionPaused);
    art.toggleAttribute('data-paused',motionPaused);
    for(const [svg,active] of [[landscapeArt,!portraitMedia.matches],[portraitArt,portraitMedia.matches]]){
      const plate=svg.querySelector('image');
      const href=plate.getAttribute('data-plate-src');
      if(allowed&&active){ if(plate.getAttribute('href')!==href)plate.setAttribute('href',href); }
      else plate.removeAttribute('href');
    }
    button.hidden=false;
    button.disabled=!allowed;
    button.textContent=!allowed?'Scene motion unavailable':motionPaused?'Play scene motion':'Pause scene motion';
    button.setAttribute('aria-pressed',String(allowed&&!motionPaused));
  }
  button.addEventListener('click',()=>{paused=!paused;sync()});
  reduced.addEventListener('change',sync);
  portraitMedia.addEventListener('change',sync);
  connection?.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);
  if(typeof IntersectionObserver==='function'){
    const visibility=new IntersectionObserver(entries=>{
      inView=entries.some(entry=>entry.isIntersecting);
      sync();
    },{rootMargin:'120px 0px'});
    visibility.observe(document.querySelector('main')||sky);
  }
  sync();
  return true;
}
if(!mount()){
  const observer=new MutationObserver(()=>{if(mount())observer.disconnect()});
  observer.observe(document.body,{childList:true});
}
