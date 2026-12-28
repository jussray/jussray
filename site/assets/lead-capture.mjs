// Booking/lead form: posts to the owned lead queue; on any failure it says so
// and offers a prefilled email instead. It never claims a booking or a charge.
export const WHATSAPP_NUMBER = null; // FOUNDER TAP: confirmed business number enables the door
export function mailtoFallback(lead){
  const subject=encodeURIComponent(`Juss & Co inquiry: ${lead.intent}`);
  const body=encodeURIComponent(`Name: ${lead.name}\nContact: ${lead.contact}\nIntent: ${lead.intent}\n\n${lead.message}`);
  return `mailto:founder@jussco.company?subject=${subject}&body=${body}`;
}
export function resolveInquiryIntent(requested, allowed){
  return allowed.includes(requested) ? requested : 'other';
}
export async function hasLeadReceipt(response){
  if(response.status!==202||response.redirected||
     !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')) return false;
  try { return (await response.json())?.status==='pending_review'; }
  catch { return false; }
}
if(typeof document!=='undefined'){
  const form=document.querySelector('[data-lead-form]');
  if(form){
    const fields=form.querySelector('[data-lead-fields]');
    const fallback=document.querySelector('[data-lead-unavailable]');
    const status=form.querySelector('[role="status"]');
    if(!fields||!status) throw new Error('Lead form controls unavailable');
    let idempotencyKey=crypto.randomUUID();
    const params=new URLSearchParams(location.search);
    const intent=params.get('intent');
    if(intent) form.elements.intent.value=resolveInquiryIntent(intent, Array.from(form.elements.intent.options, o=>o.value));
    form.addEventListener('submit',async(e)=>{
      e.preventDefault(); if(!form.reportValidity()) return;
      const d=new FormData(form);
      const lead={name:String(d.get('name')).trim(),contact:String(d.get('contact')).trim(),
        intent:String(d.get('intent')),message:String(d.get('message')||'').trim(),
        source:'jussco-contact',idempotencyKey,adultAttestation:d.get('adult')==='yes',privacyAcknowledged:d.get('privacy')==='yes',company_website:String(d.get('company_website')||'')};
      fields.disabled=true;
      status.textContent='Sending for review…';
      try{
        const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify(lead),redirect:'error',signal:AbortSignal.timeout(10000)});
        if(!await hasLeadReceipt(r)) throw Error('unavailable');
        form.reset(); idempotencyKey=crypto.randomUUID(); fields.disabled=false;
        status.textContent='Received for review. Nothing is booked or charged yet — we confirm scope in writing first.';
      }catch{
        fields.disabled=false;
        status.innerHTML='The form queue is not accepting entries right now. '+
          `<a href="${mailtoFallback(lead)}">Email this inquiry instead</a> — same details, nothing lost.`;
      }
    });
    fields.disabled=false;
    if(fallback) fallback.hidden=true;
  }
}
