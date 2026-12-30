// Juss & Co lead queue. Fail-closed: no DB or rate-limit binding -> 503.
// Leads land as pending_review with draft_only outreach. Nothing auto-sends
// to the lead. Internal counts/IDs-only notifications require the explicit flag.
export const CONTACT_CONFIG = Object.freeze({
  whatsappNumber: null,
  instagramBusiness: 'jussnco',
  email: 'founder@jussco.company',
});
export const INTENTS = Object.freeze(['health-check-25','quick-audit-49','fix-sprint-149','launch-diagnosis-149','build-sprint-399','workshop-a-399','workshop-b-79','chief','sol','fcr','other']);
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
// Internal review notification only. An attempted request without durable
// acknowledgement is uncertain; never automatically resend it. A stable
// downstream key helps a receiver that independently supports idempotency,
// but does not establish exactly-once delivery.
const LEASE_MS=60_000, SEND_TIMEOUT_MS=10_000;
// Choose exactly one channel before claiming. Never fail over after a send attempt.
function notificationChannel(env){
  if(env?.LEAD_NOTIFY_ENABLED!=='true'||typeof env?.DB?.prepare!=='function') return null;
  if(env.LEAD_NOTIFY_EMAIL!=null){
    const binding=env.LEAD_NOTIFY_EMAIL;
    const from=env.LEAD_NOTIFY_FROM||'leads@jussco.company', to=env.LEAD_NOTIFY_TO||'founder@sekretbip.net';
    const safeAddress=value=>typeof value==='string'&&/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(value);
    return typeof binding.send==='function'&&safeAddress(from)&&safeAddress(to)?{kind:'email',binding,from,to}:null;
  }
  try{
    const url=new URL(env.LEAD_NOTIFY_WEBHOOK);
    return url.protocol==='https:'&&!url.username&&!url.password&&
      typeof env.LEAD_NOTIFY_TOKEN==='string'&&env.LEAD_NOTIFY_TOKEN.length>0?{kind:'webhook'}:null;
  }catch{return null;}
}
async function boundedEmailSend(binding,message){
  // Email binding cannot be aborted; a timeout is ambiguous and permanently held.
  let timer;
  try{
    await Promise.race([Promise.resolve().then(()=>binding.send(message)),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('notification_unconfirmed')),SEND_TIMEOUT_MS);})]);
  }finally{clearTimeout(timer);}
}
export function notifyPayload(leadId,intent,createdAt,pendingCount){
  // Counts/ids only: no name/contact/message ever leaves the store.
  return {event:'lead_pending_review',leadId,intent,createdAt,pendingCount:pendingCount??null};
}
async function sendNotifyEmail(env,payload,channel){
  const {binding,from,to}=channel;
  const subject=`New Juss & Co lead #${payload.leadId} (${payload.intent}) pending review`;
  const body=[`A new services lead is waiting for founder review.`,'',
    `Lead id: ${payload.leadId}`,`Intent: ${payload.intent}`,
    `Received: ${payload.createdAt}`,
    payload.pendingCount==null?'':`Pending review count: ${payload.pendingCount}`,'',
    'Counts/ids only by design: name/contact/message stay in the lead queue.',
    'Triage: review the pending_review queue, confirm scope in writing before any payment.'].filter(Boolean).join('\r\n');
  const raw=[`From: Juss & Co Leads <${from}>`,`To: <${to}>`,`Subject: ${subject}`,
    `Message-ID: <jussco-lead-notify-v1-${payload.leadId}@jussco.company>`, 'MIME-Version: 1.0','Content-Type: text/plain; charset=utf-8','',body].join('\r\n');
  const EmailMessage=env.EmailMessage||(await import('cloudflare:email')).EmailMessage;
  await boundedEmailSend(binding,new EmailMessage(from,to,raw));
}
async function notifyLead(env,leadId){
  const channel=notificationChannel(env);
  if(!channel||!Number.isSafeInteger(leadId)||leadId<1) return;
  const token=crypto.randomUUID(), now=new Date(), expires=new Date(now.getTime()+LEASE_MS).toISOString();
  let claimed;
  try{
    // One SQL UPDATE is the atomic claim. No lookup followed by a separate write.
    claimed=await env.DB.prepare(`UPDATE leads SET notify_state='sending',
      notify_lease_token=?, notify_lease_expires_at=?, notify_attempts=notify_attempts+1
      WHERE id=? AND status='pending_review' AND notified_at IS NULL AND notify_state='pending'
      RETURNING id,intent,created_at`).bind(token,expires,leadId).first();
    if(!claimed) return;
    let pendingCount=null;
    try{ const row=await env.DB.prepare("SELECT COUNT(*) AS n FROM leads WHERE status='pending_review'").first(); pendingCount=row?.n??null; }catch{}
    const payload=notifyPayload(claimed.id,claimed.intent,claimed.created_at,pendingCount);
    if(channel.kind==='email') await sendNotifyEmail(env,payload,channel);
    else{
      const send=env.fetch||fetch;
      const r=await send(env.LEAD_NOTIFY_WEBHOOK,{method:'POST',redirect:'error',
        signal:AbortSignal.timeout(SEND_TIMEOUT_MS),headers:{
        'Content-Type':'application/json',Authorization:'Bearer '+env.LEAD_NOTIFY_TOKEN,
        'Idempotency-Key':'jussco-lead-notify-v1-'+claimed.id},body:JSON.stringify(payload)});
      if(!r?.ok) throw Error('notification_unconfirmed');
    }
    // A late completion cannot modify an expired or superseded claim.
    await env.DB.prepare(`UPDATE leads SET notify_state='sent',notified_at=?,
      notify_lease_token=NULL,notify_lease_expires_at=NULL WHERE id=? AND notify_state='sending'
      AND notify_lease_token=? AND notify_lease_expires_at>?`)
      .bind(new Date().toISOString(),leadId,token,new Date().toISOString()).run();
  }catch{
    // Transport failure, non-2xx, or a post-send persistence failure is ambiguous.
    // If the DB is also unavailable, the later sweep holds the expired lease.
    if(claimed) try{
      await env.DB.prepare(`UPDATE leads SET notify_state='uncertain',
        notify_lease_token=NULL,notify_lease_expires_at=NULL
        WHERE id=? AND notify_state='sending' AND notify_lease_token=?`).bind(leadId,token).run();
    }catch{}
  }
}
export default { async scheduled(event,env,ctx){
  if(!env?.DB||env?.LEAD_NOTIFY_ENABLED!=='true') return;
  // Expiry is a hold, never a new send permission. Absent credentials do not
  // prevent expired claims from becoming visible for manual reconciliation.
  await env.DB.prepare(`UPDATE leads SET notify_state='uncertain',
    notify_lease_token=NULL,notify_lease_expires_at=NULL
    WHERE notify_state='sending' AND notify_lease_expires_at<=?`).bind(new Date().toISOString()).run();
  if(!notificationChannel(env)) return;
  const cutoff=new Date(Date.now()-5*60*1000).toISOString();
  const {results=[]}=await env.DB.prepare("SELECT id FROM leads WHERE status='pending_review' AND notified_at IS NULL AND notify_state='pending' AND created_at<? ORDER BY created_at LIMIT 20").bind(cutoff).all();
  for(const row of results) await notifyLead(env,row.id);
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
      const existing=await env.DB.prepare(`SELECT CASE WHEN name=? AND contact=? AND intent=? AND message=? AND source=?
        THEN 1 ELSE 0 END AS same_payload FROM leads WHERE idempotency_key=?`)
        .bind(lead.name,lead.contact,lead.intent,lead.message,lead.source,lead.idempotencyKey).first();
      if(!existing||![0,1].includes(existing.same_payload)) return ans(503,{error:'lead_queue_unavailable'});
      if(existing.same_payload===0) return ans(409,{error:'conflicting_replay'});
      return ans(202,{status:'pending_review',duplicate:true,note:'Received for review. Nothing is booked or charged yet.'});
    }
    if(result.meta?.changes!==1) return ans(503,{error:'lead_queue_unavailable'});
    const notify=notifyLead(env,result.meta.last_row_id??null);
    if(ctx?.waitUntil) ctx.waitUntil(notify); else await notify;
  }catch{ return ans(503,{error:'lead_queue_unavailable'}); }
  return ans(202,{status:'pending_review',note:'Received for review. Nothing is booked or charged yet.'});
}};
