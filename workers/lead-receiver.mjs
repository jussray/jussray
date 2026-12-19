// Juss & Co lead queue. Fail-closed: no DB binding -> 503, never fake success.
// Leads land as pending_review with a draft_only outreach draft. Nothing auto-sends.
export const CONTACT_CONFIG = Object.freeze({
  // FOUNDER TAP: set the confirmed business WhatsApp number (digits, country code)
  // here to enable the WhatsApp door. null = door hidden, never guessed.
  whatsappNumber: null,
  instagramBusiness: 'jussnco',
  email: 'founder@jussco.company',
});
export const INTENTS = Object.freeze(['quick-audit-49','fix-sprint-149','build-sprint-399','chief','sol','fcr','other']);
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Type':'application/json'};
const ans=(c,o)=>new Response(JSON.stringify(o),{status:c,headers:HEADERS});
export function validateLead(b){
  if(!b||typeof b!=='object'||Array.isArray(b)) return null;
  if(b.company_website) return null; // honeypot
  const name=String(b.name||'').trim(), contact=String(b.contact||'').trim(),
        intent=String(b.intent||''), message=String(b.message||'').trim(), source=String(b.source||'jussco-contact');
  if(name.length<2||name.length>120) return null;
  if(contact.length<5||contact.length>160||!/(@|\d{7,})/.test(contact)) return null;
  if(!INTENTS.includes(intent)||message.length>2000) return null;
  if(b.adultAttestation!==true) return null; // no private 1:1 outreach to under-18s
  if(!/^[a-z0-9-]{1,40}$/.test(source)) return null;
  return {name,contact,intent,message,source};
}
export function outreachDraft(lead){
  return `Hi ${lead.name.split(' ')[0]}, thanks for reaching out to Juss & Co about ${lead.intent}. `+
    `Before anything is booked or charged, we confirm scope in writing. What outcome are you trying to get, and by when?`;
}
export default { async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/api/leads'||url.search) return ans(404,{error:'not_found'});
  if(request.method!=='POST') return ans(405,{error:'method_not_allowed'});
  const origin=request.headers.get('origin');
  if(origin&&origin!=='https://www.jussco.company') return ans(403,{error:'bad_origin'});
  let body; try{ const t=await request.text(); if(t.length>4096) return ans(413,{error:'too_large'}); body=JSON.parse(t);}catch{return ans(400,{error:'bad_json'});}
  const lead=validateLead(body); if(!lead) return ans(400,{error:'invalid_lead'});
  if(!env?.DB||typeof env.DB.prepare!=='function') return ans(503,{error:'lead_queue_unavailable'});
  try{
    await env.DB.prepare(`INSERT INTO leads (created_at,name,contact,intent,message,source,status,outreach_mode,outreach_draft)
      VALUES (?,?,?,?,?,?,'pending_review','draft_only',?)`)
      .bind(new Date().toISOString(),lead.name,lead.contact,lead.intent,lead.message,lead.source,outreachDraft(lead)).run();
  }catch{ return ans(503,{error:'lead_queue_unavailable'}); }
  return ans(202,{status:'pending_review',note:'Received for review. Nothing is booked or charged yet.'});
}};
