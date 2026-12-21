// Portfolio Universe is a public projection, not an operational evidence ledger.
// Return only a field name on failure; never echo rejected text to build logs.
const INTERNAL = /\b[A-Fa-f0-9]{40}\b|\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b|\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){1,}\b|\b(?:worker version|service binding|cloudflare access|pull request|test ledger|merge sha|runtime receipt id|durable object|webhook signature)\b|https?:\/\//i;
const PRIVATE_FIELDS = /^(?:ip(?:address)?|clientip|userip|prompt(?:s|history)?|systemprompt|developerprompt|conversation(?:s|history)?|transcript(?:s)?|chat(?:log|history)|(?:private|internal)(?:skills|frameworks|os|notes|conversations|prompts))$/i;
const IP_ADDRESS = /\b(?:\d{1,3}\.){3}\d{1,3}\b|(?:\b[0-9a-f]{1,4}:){2}[0-9a-f:]*|\b[0-9a-f]{1,4}::[0-9a-f:]*|::[0-9a-f]{1,4}\b/i;
const RAW_KEYS = /^(?:evidence|credentials?|secret|runtimeConfig|deploymentReceipt|diagnostics|apiKey|token|providerPayload)$/i;
export function portfolioPublicCopyError(record) {
  if (!record || typeof record !== 'object') return 'record';
  const fields={name:100,category:90,role:110,description:195,publicLabel:100,portfolioStatus:80};
  for (const [key,max] of Object.entries(fields)) {
    const value=record[key];
    if (key==='description' && (typeof value!=='string'||!value.trim())) return key;
    if (value !== undefined && (typeof value!=='string'||value.length>max||(INTERNAL.test(value)||IP_ADDRESS.test(value)))) return key;
  }
  if (Array.isArray(record.aliases) && record.aliases.some(x=>typeof x!=='string'||x.length>100||(INTERNAL.test(x)||IP_ADDRESS.test(x)))) return 'aliases';
  if (Object.hasOwn(record,'previewUrl') && !publicPortfolioPreview(record)) return 'previewUrl';
  return Object.keys(record).find(key=>RAW_KEYS.test(key)||PRIVATE_FIELDS.test(key.replace(/[_-]/g,''))) ?? null;
}
export function publicPortfolioStateColor(label) {
  const value=String(label??'').trim();
  return /^live$/i.test(value) ? '#3cf0a0'
    : /blocked|gated|unverified|sleeping|building|prelaunch|opening/i.test(value) ? '#f5c14b'
    : /emerging|candidate/i.test(value) ? '#c98bff'
    : /progress|active/i.test(value) ? '#5ea8ff' : '#b6aed8';
}

// Explicitly reviewed public preview only; never an account or checkout link.
export function publicPortfolioPreview(record) {
  return record?.slug === 'jusspay' && record.repository === 'jussray/JussPay' &&
    record.previewUrl === 'https://jusspay.jussco.company/' ? record.previewUrl : '';
}
