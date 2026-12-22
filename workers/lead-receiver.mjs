// Juss & Co lead queue. Fail-closed: no DB or rate-limit binding -> 503.
// Leads land as pending_review with draft_only outreach. Nothing auto-sends.
export const CONTACT_CONFIG = Object.freeze({
  whatsappNumber: null,
  instagramBusiness: 'jussnco',
  email: 'founder@jussco.company',
});
export const INTENTS = Object.freeze(['quick-audit-49','fix-sprint-149','launch-diagnosis-149','build-sprint-399','chief','sol','fcr','other']);
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Type':'application/json'};
const ans=(c,o)=>new Response(JSON.stringify(o),{status:c,headers:HEADERS});
export function validateLead(b){
  if(!b||typeof b!=='object'||Array.isArray(b)) return null;
  if(b.company_website) return null;
  const name=String(b.name||'').trim(), contact=String(b.contact||'').trim(),
        intent=String(b.intent||''), message=String(b.message||'').trim(), source=String(b.source||'jussco-contact');
  if(name.length<2||name.length>120) return null;
  if(contact.length<5||contact.length>160) return null;
  const email=/^[^\s@<>]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(contact);
  const phone=/^\+?[0-9(). -]+$/.test(contact)&&/^[0-9]{7,15}$/.test(contact.replace(/\D/g,''));
  if(!email&&!phone) return null;
  if(!INTENTS.includes(intent)||message.length>2000) return null;
  if(b.adultAttestation!==true||b.privacyAcknowledged!==true) return null;
  if(!/^[a-z0-9-]{1,40}$/.test(source)) return null;
  return {name,contact,intent,message,source};
}
export function outreachDraft(lead){
  return `Hi ${lead.name.split(' ')[0]}, thanks for reaching out to Juss & Co about ${lead.intent}. `+
    `Before anything is booked or charged, we confirm scope in writing. What outcome are you trying to get, and by when?`;
}
async function enforceRateLimit(request,env){
  const limiter=env?.LEAD_RATE_LIMITER;
  const ip=request.headers.get('CF-Connecting-IP');
  if(!limiter||typeof limiter.limit!=='function'||!ip) return 503;
  try{
    // Only a one-way digest is used as the rate-limit key; the raw address is never stored.
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip));
    const key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    const result=await limiter.limit({key:'jussco-lead:'+key});
    return result?.success===true?0:result?.success===false?429:503;
  }catch{return 503;}
}
export default { async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/api/leads'||url.search) return ans(404,{error:'not_found'});
  if(request.method!=='POST') return ans(405,{error:'method_not_allowed'});
  if(request.headers.get('origin')!=='https://www.jussco.company') return ans(403,{error:'bad_origin'});
  const rateLimit=await enforceRateLimit(request,env);
  if(rateLimit===429) return ans(429,{error:'rate_limited'});
  if(rateLimit!==0) return ans(503,{error:'lead_queue_unavailable'});
  let body; try{ const t=await request.text(); if(t.length>4096) return ans(413,{error:'too_large'}); body=JSON.parse(t);}catch{return ans(400,{error:'bad_json'});}
  const lead=validateLead(body); if(!lead) return ans(400,{error:'invalid_lead'});
  if(!env?.DB||typeof env.DB.prepare!=='function') return ans(503,{error:'lead_queue_unavailable'});
  try{
    const result=await env.DB.prepare(`INSERT INTO leads (created_at,name,contact,intent,message,source,status,outreach_mode,outreach_draft)
      VALUES (?,?,?,?,?,?,'pending_review','draft_only',?)`)
      .bind(new Date().toISOString(),lead.name,lead.contact,lead.intent,lead.message,lead.source,outreachDraft(lead)).run();
    if(result?.success!==true||result.meta?.changes!==1) return ans(503,{error:'lead_queue_unavailable'});
  }catch{ return ans(503,{error:'lead_queue_unavailable'}); }
  return ans(202,{status:'pending_review',note:'Received for review. Nothing is booked or charged yet.'});
}};
