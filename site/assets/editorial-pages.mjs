export function tokenFromHash(hash) {
 const token=new URLSearchParams(hash.replace(/^#/, '')).get('token');
 return typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)?token:null;
}
export function resultMessage(action, ok, body) {
 if (ok&&action==='confirm'&&body?.status==='confirmed')return 'Your subscription is confirmed.';
 if (ok&&action==='unsubscribe'&&body?.status==='unsubscribed')return 'You have unsubscribed.';
 return 'This link could not be completed. It may have expired or already been used.';
}
if(typeof document!=='undefined'){
 const root=document.querySelector('[data-editorial-action]');
 if(root){
  const action=root.dataset.editorialAction;
  const token=tokenFromHash(location.hash);
  history.replaceState(null,'',location.pathname);
  const button=root.querySelector('button');const status=root.querySelector('[role="status"]');
  if(token&&['confirm','unsubscribe'].includes(action)){
   button.hidden=false;
   button.addEventListener('click',async()=>{
    button.disabled=true;
    try{const r=await fetch('/api/audience/'+action,{method:'POST',redirect:'error',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});status.textContent=resultMessage(action,r.ok,await r.json());}
    catch{status.textContent='The service is unavailable. Try again later.';button.disabled=false;}
   });
  }else status.textContent='A valid email link is required.';
 }
}
