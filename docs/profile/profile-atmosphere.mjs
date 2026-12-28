/* Personal-page adapter for the site's established local-clock, season, and
 * mood concepts. Keep the approved landscape; no location, remote calls, or
 * identifier collection. Storage is optional and expires after seven days. */
export const PREF_KEY = 'jussray-profile-atmosphere-v1';
export const TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DEFAULT_PREFS = Object.freeze({daypart:'auto',season:'auto',mood:'violet',intensity:70,reduceMotion:false});
const DAYPARTS = ['auto','dawn','day','sunset','night'];
const SEASONS = ['auto','spring','summer','autumn','winter'];
const MOODS = ['violet','rose','amber','emerald','sky'];
const GLOW = {violet:'150,95,255',rose:'255,95,150',amber:'255,170,60',emerald:'60,200,140',sky:'80,160,255'};
const SEASON_GLOW = {spring:'255,204,224',summer:'255,222,141',autumn:'255,170,80',winter:'239,247,255'};

export function timePhase(date = new Date()) {
  const h = date.getHours();
  return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night';
}
export function seasonFor(date = new Date()) {
  const month = date.getMonth();
  return month === 11 || month < 2 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn';
}
export function cleanPrefs(raw = {}) {
  raw = raw && typeof raw === 'object' ? raw : {};
  return {
    daypart:DAYPARTS.includes(raw.daypart)?raw.daypart:DEFAULT_PREFS.daypart,
    season:SEASONS.includes(raw.season)?raw.season:DEFAULT_PREFS.season,
    mood:MOODS.includes(raw.mood)?raw.mood:DEFAULT_PREFS.mood,
    intensity:Number.isFinite(raw.intensity)?Math.round(Math.min(100,Math.max(0,raw.intensity))):DEFAULT_PREFS.intensity,
    reduceMotion:typeof raw.reduceMotion==='boolean'?raw.reduceMotion:DEFAULT_PREFS.reduceMotion
  };
}
export function resolveAtmosphere(raw, date = new Date(), osReduce = false) {
  const p = cleanPrefs(raw);
  const season = p.season === 'auto' ? seasonFor(date) : p.season;
  return {daypart:p.daypart==='auto'?timePhase(date):p.daypart,season,mood:p.mood,intensity:p.intensity,
    glow:GLOW[p.mood],seasonGlow:SEASON_GLOW[season],reduceMotion:Boolean(osReduce||p.reduceMotion)};
}
export function readPreference(storage, now = Date.now()) {
  try {
    const raw=JSON.parse(storage?.getItem(PREF_KEY)||'null');
    if(raw && Number.isFinite(raw.expiresAt) && raw.expiresAt > now && raw.expiresAt <= now+TTL_MS && raw.remember===true) {
      return {prefs:cleanPrefs(raw.prefs),remember:true};
    }
    storage?.removeItem(PREF_KEY);
  } catch { /* Unavailable or blocked local storage: defaults still work. */ }
  return {prefs:{...DEFAULT_PREFS},remember:false};
}
export function writePreference(storage, raw, consent, now = Date.now()) {
  try {
    if(!consent){storage?.removeItem(PREF_KEY);return false;}
    if(!storage)return false;
    storage.setItem(PREF_KEY,JSON.stringify({remember:true,expiresAt:now+TTL_MS,prefs:cleanPrefs(raw)}));
    return true;
  } catch { /* In-memory choices remain usable in restricted browsing. */ return false; }
}

function attach(doc, win) {
  const panel=doc.getElementById('profile-preferences');
  if(!panel)return;
  const byId=id=>doc.getElementById('profile-'+id);
  const field={daypart:byId('daypart'),season:byId('season'),mood:byId('mood'),intensity:byId('intensity'),reduceMotion:byId('reduce'),remember:byId('remember'),status:byId('atmosphere-status'),reset:byId('reset')};
  if(Object.values(field).some(x=>!x))return;
  let storage;try{storage=win.localStorage;}catch{}
  let {prefs,remember}=readPreference(storage);
  const os=win.matchMedia('(prefers-reduced-motion: reduce)');
  const root=doc.documentElement;
  const names={dawn:'Dawn',day:'Daylight',sunset:'Sunset',night:'Night'};
  function syncControls(){
    for(const name of ['daypart','season','mood','intensity'])field[name].value=String(prefs[name]);
    field.reduceMotion.checked=prefs.reduceMotion;field.remember.checked=remember;
  }
  function apply(){
    const state=resolveAtmosphere(prefs,new Date(),os.matches);
    root.dataset.profileDaypart=state.daypart;
    root.dataset.profileSeason=state.season;
    root.dataset.profileMood=state.mood;
    root.dataset.profileMotion=state.reduceMotion?'reduced':'normal';
    root.style.setProperty('--profile-glow',state.glow);
    root.style.setProperty('--profile-season-glow',state.seasonGlow);
    root.style.setProperty('--profile-intensity',String(state.intensity/100));
    const status=names[state.daypart]+' · '+state.season+' · '+state.mood+(state.reduceMotion?' · Reduced motion':'')+(remember?' · Saved here for 7 days':' · This visit only');
    if(field.status.textContent!==status)field.status.textContent=status;
  }
  function change(){
    prefs=cleanPrefs({daypart:field.daypart.value,season:field.season.value,mood:field.mood.value,intensity:Number(field.intensity.value),reduceMotion:field.reduceMotion.checked});
    remember=writePreference(storage,prefs,field.remember.checked);field.remember.checked=remember;apply();
  }
  for(const name of ['daypart','season','mood','reduceMotion','remember'])field[name].addEventListener('change',change);
  field.intensity.addEventListener('input',change);
  field.reset.addEventListener('click',()=>{prefs={...DEFAULT_PREFS};remember=false;writePreference(storage,prefs,false);syncControls();apply()});
  os.addEventListener('change',apply);
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)apply()});
  win.setInterval(()=>{if(!doc.hidden)apply()},60000);
  syncControls();apply();panel.hidden=false;
}
if(typeof document!=='undefined'&&typeof window!=='undefined')attach(document,window);
