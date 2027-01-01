// Animate only scenery pixels from the personal hero, not the founder or copy.
export const REGIONS=[
  ['fall',772,353,100,63],['fall',686,283,13,25],['fall',951,312,21,43],['fall',1355,342,25,50],
  ['lotus',701,451,32,20],['lotus',1226,493,37,23],['lotus',1358,480,29,18],['lotus',1548,566,39,24],
  ['tail',1521,466,55,18]
];
export function sceneFit(width,height,contain){
  const scale=(contain?Math.min:Math.max)(width/1672,height/941);
  const w=1672*scale,h=941*scale;
  return {width:w,height:h,left:(width-w)*(contain?.5:.42),top:(height-h)*.5};
}
function mount(){
  const hero=document.querySelector('#top.hero'),picture=hero?.querySelector('.hero-visual'),img=picture?.querySelector('img');
  if(!hero||!picture||!img)return;
  const ns='http://www.w3.org/2000/svg';
  const el=(tag,attrs={})=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
  const box=document.createElement('div');box.className='profile-scene-motion';box.setAttribute('aria-hidden','true');
  const svg=el('svg',{viewBox:'0 0 1672 941',preserveAspectRatio:'none'}),defs=el('defs');
  const plate=el('image',{id:'profile-motion-plate',width:1672,height:941,preserveAspectRatio:'none'});
  const fade=el('radialGradient',{id:'profile-motion-feather'});
  fade.append(el('stop',{offset:'0%','stop-color':'white'}),el('stop',{offset:'72%','stop-color':'white'}),el('stop',{offset:'100%','stop-color':'white','stop-opacity':0}));
  defs.append(plate,fade);svg.append(defs);
  for(const [i,[kind,cx,cy,rx,ry]] of REGIONS.entries()){
    const id='profile-motion-mask-'+i,mask=el('mask',{id,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',x:cx-rx,y:cy-ry,width:rx*2,height:ry*2});
    mask.append(el('ellipse',{cx,cy,rx,ry,fill:'url(#profile-motion-feather)'}));defs.append(mask);
    const region=el('g',{mask:'url(#'+id+')'}),sample=el('use',{href:'#profile-motion-plate',class:'profile-motion-sample '+kind});
    sample.style.animationDelay=(-i*.63)+'s';region.append(sample);svg.append(region);
  }
  box.append(svg);picture.after(box);
  const os=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:900px)'),connection=navigator.connection;
  let inView=typeof IntersectionObserver!=='function';
  function sync(){
    const active=!os.matches&&document.documentElement.dataset.profileMotion!=='reduced'&&!connection?.saveData;
    box.hidden=!active;box.toggleAttribute('data-paused',document.hidden||!inView);
    if(!active){plate.removeAttribute('href');return}
    const h=hero.getBoundingClientRect(),p=picture.getBoundingClientRect();
    if(!p.width||!p.height)return;
    const src=img.currentSrc||img.src;if(src&&plate.getAttribute('href')!==src)plate.setAttribute('href',src);
    const fit=sceneFit(p.width,p.height,mobile.matches);
    Object.assign(box.style,{left:(p.left-h.left)+'px',top:(p.top-h.top)+'px',width:p.width+'px',height:p.height+'px'});
    Object.assign(svg.style,{left:fit.left+'px',top:fit.top+'px',width:fit.width+'px',height:fit.height+'px'});
  }
  os.addEventListener('change',sync);mobile.addEventListener('change',sync);connection?.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);img.addEventListener('load',sync);
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-profile-motion']});
  if(typeof ResizeObserver==='function')new ResizeObserver(sync).observe(picture);else window.addEventListener('resize',sync);
  if(typeof IntersectionObserver==='function'){
    const visibility=new IntersectionObserver(entries=>{
      inView=entries.some(entry=>entry.isIntersecting);
      sync();
    },{rootMargin:'120px 0px'});
    visibility.observe(hero);
  }
  sync();
}
if(typeof document!=='undefined')mount();
