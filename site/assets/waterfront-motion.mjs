/* Localized, fixed scenery animation. Source painting remains untouched. */
const regions=[
 ['sky',.22,.005,.59,.17,4,1,.23],
 ['hair',.865,.375,.104,.225,4.5,1.3,1.35],
 ['mermaid-tail',.662,.644,.155,.174,3.5,2.2,.95],
 ['mermaid-arm',.764,.485,.113,.13,1.1,1.3,.78],
 ['left-falls',.326,.292,.039,.205,.6,8,3.2],
 ['right-falls',.605,.375,.077,.128,.8,8,3.4],
 ['ledge-falls',.811,.627,.055,.17,.7,8,3.8],
 ['fountain',.354,.329,.292,.265,1.3,7,3.6],
 ['lake',.095,.589,.575,.31,4.5,1.8,1.65],
 ['lake-right',.79,.801,.197,.17,3,1.2,1.4]
];
function mount(){
 const body=document.body,root=document.documentElement;
 if(!body.classList.contains('waterfront-home'))return;
 const sky=body.querySelector(':scope > .studio-sky');
 if(!sky){const pending=new MutationObserver(()=>{if(body.querySelector(':scope > .studio-sky')){pending.disconnect();mount();}});pending.observe(body,{childList:true});return;}
 const media=matchMedia('(prefers-reduced-motion: reduce)'),canvas=document.createElement('canvas');
 canvas.className='waterfront-motion';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;canvas.width=1000;canvas.height=563;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const patches=regions.map(([name,x,y,w,h,dx,dy,speed])=>{
  const left=Math.round(x*canvas.width),top=Math.round(y*canvas.height),width=Math.round(w*canvas.width),height=Math.round(h*canvas.height);
  const buf=document.createElement('canvas');buf.width=width;buf.height=height;
  const mask=document.createElement('canvas');mask.width=width;mask.height=height;const m=mask.getContext('2d');
  m.save();m.translate(width/2,height/2);m.scale(width/2,height/2);
  const g=m.createRadialGradient(0,0,.22,0,0,1);g.addColorStop(0,'#fff');g.addColorStop(.58,'#fff');g.addColorStop(1,'#fff0');m.fillStyle=g;m.fillRect(-1,-1,2,2);m.restore();
  return {name,left,top,width,height,dx,dy,speed,buf,mask,b:buf.getContext('2d')};
 });
 let image=null,source='',requested='',token=0,frame=0,last=-Infinity,layer=null,stopped=false;
 const disabled=()=>stopped||document.hidden||media.matches||root.dataset.motion==='reduced'||body.dataset.sceneMotion==='paused';
 function halt(){cancelAnimationFrame(frame);frame=0;canvas.hidden=true;}
 function refresh(){
  if(disabled()){halt();return;}
  const phase=root.dataset.renderedTod;if(!phase)return;
  const active=sky.querySelector('.sky-'+phase);if(!active)return;
  const match=/^url\(["']?(.*?)["']?\)$/.exec(getComputedStyle(active).backgroundImage);if(!match)return;
  const url=match[1];
  if(url===source&&image){layer=active;if(canvas.parentElement!==active)active.prepend(canvas);canvas.hidden=false;if(!frame)frame=requestAnimationFrame(tick);return;}
  if(url===requested)return;
  halt();requested=url;const id=++token;const next=new Image();next.src=url;
  next.decode().then(()=>{if(id!==token)return;requested='';source=url;image=next;ctx.clearRect(0,0,canvas.width,canvas.height);refresh();}).catch(()=>{if(id===token)requested='';});
 }
 function tick(now){
  frame=0;if(disabled()||!image||!layer){halt();return;}
  if(now-last>=1000/24){
   last=now;const t=now/1000,sx=image.naturalWidth/canvas.width,sy=image.naturalHeight/canvas.height;
   ctx.clearRect(0,0,canvas.width,canvas.height);
   for(const p of patches){
    const {b,left,top,width,height,dx,dy,speed}=p;b.globalCompositeOperation='source-over';b.clearRect(0,0,width,height);
    for(let row=0;row<height;row+=4){const n=Math.min(4,height-row),u=(row+n/2)/height,fade=Math.sin(Math.PI*u),wave=Math.sin(t*speed+u*7.5),x=left+dx*fade*wave,y=top+row+dy*fade*Math.sin(t*speed+u*9);b.drawImage(image,x*sx,y*sy,width*sx,n*sy,0,row,width,n);}
    b.globalCompositeOperation='destination-in';b.drawImage(p.mask,0,0);b.globalCompositeOperation='source-over';ctx.drawImage(p.buf,left,top);
   }
   canvas.dataset.frame=String(Number(canvas.dataset.frame||0)+1);
  }
  frame=requestAnimationFrame(tick);
 }
 const observer=new MutationObserver(refresh);observer.observe(root,{attributes:true,attributeFilter:['data-rendered-tod','data-motion','class']});observer.observe(body,{attributes:true,attributeFilter:['data-scene-motion']});document.addEventListener('visibilitychange',refresh);media.addEventListener('change',refresh);window.addEventListener('resize',refresh,{passive:true});
 window.addEventListener('pagehide',()=>{stopped=true;halt();});window.addEventListener('pageshow',()=>{stopped=false;refresh();});
 const settings=body.querySelector('#scene-tool-content');
 if(settings){const label=document.createElement('label');label.className='waterfront-motion-choice';const input=document.createElement('input');input.type='checkbox';input.checked=true;input.dataset.waterfrontMotion='';input.addEventListener('change',()=>{body.dataset.sceneMotion=input.checked?'active':'paused';refresh();});label.append(input,document.createTextNode(' Animate scenery'));settings.append(label);}
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
