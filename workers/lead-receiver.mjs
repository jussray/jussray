// Juss & Co lead queue. Fail-closed: no DB or rate-limit binding -> 503.
// Leads land as pending_review with draft_only outreach. Nothing auto-sends
// to the lead. Founder notify (counts/ids only, no PII) fires only when
// LEAD_NOTIFY_ENABLED="true" and a channel binding/secret is configured.
export const CONTACT_CONFIG = Object.freeze({
  whatsappNumber: null,
  instagramBusiness: 'jussnco',
  email: 'founder@jussco.company',
});
export const INTENTS = Object.freeze(['health-check-25','quick-audit-49','fix-sprint-149','launch-diagnosis-149','build-sprint-399','chief','sol','fcr','other']);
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
  const idempotencyKey=b.idempotencyKey==null?null:String(b.idempotencyKey);
  if(idempotencyKey!==null&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotencyKey)) return null;
  return {name,contact,intent,message,source,idempotencyKey};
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
export function notifyPayload(leadId,intent,createdAt,pendingCount){
  // Counts/ids only: no name/contact/message ever leaves the store.
  return {event:'lead_pending_review',leadId,intent,createdAt,pendingCount:pendingCount??null};
}
async function sendNotifyEmail(env,payload){
  const binding=env?.LEAD_NOTIFY_EMAIL;
  if(!binding||typeof binding.send!=='function') return false;
  const from=env.LEAD_NOTIFY_FROM||'leads@jussco.company';
  const to=env.LEAD_NOTIFY_TO||'founder@sekretbip.net';
  const subject=`New Juss & Co lead #${payload.leadId} (${payload.intent}) pending review`;
  const body=[`A new services lead is waiting for founder review.`,'',
    `Lead id: ${payload.leadId}`,`Intent: ${payload.intent}`,
    `Received: ${payload.createdAt}`,
    payload.pendingCount==null?'':`Pending review count: ${payload.pendingCount}`,'',
    'Counts/ids only by design: name/contact/message stay in the lead queue.',
    'Triage: review the pending_review queue, confirm scope in writing before any payment.'].filter(Boolean).join('\r\n');
  const raw=[`From: Juss & Co Leads <${from}>`,`To: <${to}>`,`Subject: ${subject}`,
    'MIME-Version: 1.0','Content-Type: text/plain; charset=utf-8','',body].join('\r\n');
  const EmailMessage=env.EmailMessage||(await import('cloudflare:email')).EmailMessage;
  await binding.send(new EmailMessage(from,to,raw));
  return true;
}
async function notifyLead(env,leadId,intent,createdAt){
  if(env?.LEAD_NOTIFY_ENABLED!=='true'||!env?.DB) return;
  let pendingCount=null;
  try{ const row=await env.DB.prepare("SELECT COUNT(*) AS n FROM leads WHERE status='pending_review'").first(); pendingCount=row?.n??null; }catch{}
  const payload=notifyPayload(leadId,intent,createdAt,pendingCount);
  let delivered=false;
  try{ delivered=await sendNotifyEmail(env,payload); }catch{}
  if(!delivered&&env?.LEAD_NOTIFY_WEBHOOK){
    const send=env.fetch||fetch;
    try{
      const r=await send(env.LEAD_NOTIFY_WEBHOOK,{method:'POST',headers:{'Content-Type':'application/json',...(env.LEAD_NOTIFY_TOKEN?{Authorization:'Bearer '+env.LEAD_NOTIFY_TOKEN}:{})},body:JSON.stringify(payload)});
      delivered=r?.ok===true;
    }catch{}
  }
  try{
    if(delivered) await env.DB.prepare('UPDATE leads SET notified_at=? WHERE id=?').bind(new Date().toISOString(),leadId).run();
    else await env.DB.prepare('UPDATE leads SET notify_attempts=notify_attempts+1 WHERE id=?').bind(leadId).run();
  }catch{}
}
export default { async scheduled(event,env,ctx){
  if(!env?.DB||env?.LEAD_NOTIFY_ENABLED!=='true') return;
  const cutoff=new Date(Date.now()-5*60*1000).toISOString();
  const {results=[]}=await env.DB.prepare("SELECT id,intent,created_at FROM leads WHERE status='pending_review' AND notified_at IS NULL AND notify_attempts<12 AND created_at<? ORDER BY created_at LIMIT 20").bind(cutoff).all();
  for(const row of results) await notifyLead(env,row.id,row.intent,row.created_at);
}, async fetch(request,env,ctx){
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
    const createdAt=new Date().toISOString();
    const result=await env.DB.prepare(`INSERT INTO leads (created_at,name,contact,intent,message,source,status,outreach_mode,outreach_draft,idempotency_key)
      VALUES (?,?,?,?,?,?,'pending_review','draft_only',?,?) ON CONFLICT(idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING`)
      .bind(createdAt,lead.name,lead.contact,lead.intent,lead.message,lead.source,outreachDraft(lead),lead.idempotencyKey).run();
    if(result?.success!==true) return ans(503,{error:'lead_queue_unavailable'});
    if(result.meta?.changes===0){
      if(!lead.idempotencyKey) return ans(503,{error:'lead_queue_unavailable'});
      const existing=await env.DB.prepare('SELECT id FROM leads WHERE idempotency_key=?').bind(lead.idempotencyKey).first();
      if(!existing) return ans(503,{error:'lead_queue_unavailable'});
      return ans(202,{status:'pending_review',duplicate:true,note:'Received for review. Nothing is booked or charged yet.'});
    }
    if(result.meta?.changes!==1) return ans(503,{error:'lead_queue_unavailable'});
    const notify=notifyLead(env,result.meta.last_row_id??null,lead.intent,createdAt);
    if(ctx?.waitUntil) ctx.waitUntil(notify); else await notify;
  }catch{ return ans(503,{error:'lead_queue_unavailable'}); }
  return ans(202,{status:'pending_review',note:'Received for review. Nothing is booked or charged yet.'});
}};
