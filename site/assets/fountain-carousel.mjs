// Presentation only. Reuse the current catalog, focus, arrow and navigation
// handlers; moving the belt only changes how its real buttons sit on the rim.
const track=document.querySelector('[data-fountain-rim] .eco-track');
if(track){
  let frame;
  const curve=()=>{
    frame=undefined;
    const bounds=track.getBoundingClientRect();
    if(!bounds.width)return;
    const center=bounds.left+bounds.width/2;
    const positions=[...track.querySelectorAll('.eco-tile:not([hidden])')].map(tile=>{
      const rect=tile.getBoundingClientRect();
      const phase=Math.min(1,Math.max(-1,(rect.left+rect.width/2-center)/(bounds.width/2)));
      return [tile, phase];
    });
    for(const [tile,phase] of positions){
      tile.style.setProperty('--fountain-rise',Math.round(phase*phase*-9)+'px');
      tile.style.setProperty('--fountain-turn',(phase*-13).toFixed(2)+'deg');
    }
  };
  const queue=()=>{if(frame===undefined)frame=requestAnimationFrame(curve);};
  track.addEventListener('scroll',queue,{passive:true});
  track.addEventListener('catalogfilter',queue);
  if(typeof ResizeObserver==='function')new ResizeObserver(queue).observe(track);
  queue();
}
