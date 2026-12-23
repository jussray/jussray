// Canon emblem per app (Ray 2026-12-17): image-to-production identity on every
// eco card. Static trusted SVG only; no user data enters this markup.
const E = (label, a, b, body) => Object.freeze({label, a, b, body});
export const EMBLEMS = Object.freeze({
  "Se'kret Bip": E('lotus keyhole','#9A7CFF','#F5C14B','<path d="M32 12c5 7 5 14 0 21-5-7-5-14 0-21Z"/><path d="M14 24c8 1 14 6 18 14-8-1-15-6-18-14Zm36 0c-8 1-14 6-18 14 8-1 15-6 18-14Z"/><circle cx="32" cy="42" r="4"/><path d="M32 46v6"/>'),
  'Founder Control Room': E('sunrise','#FF8A5B','#F5C14B','<path d="M14 44a18 18 0 0 1 36 0Z"/><path d="M32 14v8M16 22l5 6M48 22l-5 6M10 52h44M16 58h32"/>'),
  'Chief AI': E('lion mane','#F5C14B','#FF8A5B','<circle cx="32" cy="32" r="12"/><path d="M32 8l4 10M48 14l-6 9M56 32H46M48 50l-9-6M32 56l-4-10M16 50l6-9M8 32h10M16 14l9 6"/><circle cx="27" cy="30" r="1.6" fill="currentColor"/><circle cx="37" cy="30" r="1.6" fill="currentColor"/><path d="M28 38c3 2 5 2 8 0"/>'),
  'Chief AI (FCR edition)': E('lion mane with FCR authority crest','#F5C14B','#E8C8FF','<circle cx="30" cy="29" r="11"/><path d="M30 6l4 10M45 12l-6 9M53 29H43M17 45l6-8M7 29h10M15 12l8 6"/><circle cx="26" cy="27" r="1.5" fill="currentColor"/><circle cx="34" cy="27" r="1.5" fill="currentColor"/><path d="M26 35q4 3 8 0M44 40l9 3v8l-9 6-9-6v-8Z"/><path d="m40 48 3 3 5-6"/>'),
  'Juss Beautiful Hair': E('crown hair wave','#C98BFF','#F5C14B','<path d="M12 26l8 8 12-16 12 16 8-8-4 22H16Z"/><path d="M18 54c8-6 20 4 28-2"/>'),
  'StoryEngine': E('neon book crown','#FF5CA8','#3BE3FF','<path d="M32 24c-6-5-14-6-20-4v30c6-2 14-1 20 4 6-5 14-6 20-4V20c-6-2-14-1-20 4Zm0 0v30"/><path d="M22 14l6 5 4-8 4 8 6-5-2 8H24Z"/>'),
  'Sync Party': E('linked rings','#3BE3FF','#9A7CFF','<circle cx="24" cy="32" r="13"/><circle cx="40" cy="32" r="13"/>'),
  'SYNC Party': E('linked rings','#3BE3FF','#9A7CFF','<circle cx="24" cy="32" r="13"/><circle cx="40" cy="32" r="13"/>'),
  'Bip Jr': E('young lotus','#B9A7FF','#FFD98A','<path d="M32 18c4 6 4 11 0 17-4-6-4-11 0-17Z"/><path d="M18 30c7 1 12 5 14 11-7-1-12-5-14-11Zm28 0c-7 1-12 5-14 11 7-1 12-5 14-11ZM14 50h36"/>'),
  'PromptOS': E('emerald cube','#2EE6A8','#0E9F6E','<path d="M32 10 52 21v22L32 54 12 43V21Z"/><path d="M12 21l20 11 20-11M32 32v22"/>'),
  'PromptOS (FCR edition)': E('emerald governance cube','#2EE6A8','#D2FFD9','<path d="M29 8 47 18v20L29 48 11 38V18Z"/><path d="M11 18l18 10 18-10M29 28v20M44 42l9 3v8l-9 6-9-6v-8Z"/><path d="m40 49 3 3 5-6"/>'),
  'SolContinuity': E('continuity loop','#14F195','#3BE3FF','<path d="M20 44a16 16 0 1 1 24-18"/><path d="M46 14v12H34"/><circle cx="32" cy="34" r="4"/>'),
  'SOL (FCR edition)': E('continuity loop with verified-path crest','#14F195','#D3F6FF','<path d="M18 41a16 16 0 1 1 24-18M44 12v12H32"/><circle cx="30" cy="31" r="4"/><path d="M45 40l9 3v8l-9 6-9-6v-8Z"/><path d="m41 48 3 3 5-6"/>'),
  'Untold Stories': E('book feather','#FF8A5B','#F5C14B','<path d="M16 14h28v38H16z"/><path d="M44 14c6 2 8 8 6 14l-8 10"/><path d="M22 26h14M22 34h14"/>'),
  'SWEATS': E('soft wave hanger','#E8E6E3','#C98BFF','<circle cx="32" cy="14" r="4"/><path d="M32 18v6M12 44l20-16 20 16M16 52c10-7 22 5 32-2"/>'),
  'SleepWealth Agent': E('moon coin','#6CCFF6','#F5C14B','<path d="M42 12a20 20 0 1 0 10 28A24 24 0 0 1 42 12Z"/><circle cx="44" cy="42" r="9"/><path d="M44 37v10M41 40h6"/>'),
  'Solwealth': E('sun coin','#14F195','#F5C14B','<circle cx="32" cy="32" r="13"/><path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6"/>'),
  'Think Tank': E('purple portal','#9A7CFF','#F5C14B','<ellipse cx="32" cy="32" rx="16" ry="22"/><ellipse cx="32" cy="32" rx="7" ry="13"/><path d="M12 54h40"/>'),
  'Alexa Commerce Engine': E('commerce wave','#4CB5FF','#2EE6A8','<path d="M12 18h6l5 28h24l5-20H22"/><circle cx="26" cy="54" r="3"/><circle cx="46" cy="54" r="3"/>'),
  'Ayure': E('leaf drop','#C98BFF','#2EE6A8','<path d="M32 8c10 14 16 22 16 32a16 16 0 1 1-32 0c0-10 6-18 16-32Z"/><path d="M32 26v24M32 38c-6 0-9-3-10-8 6 0 9 3 10 8Zm0 4c6 0 9-3 10-8-6 0-9 3-10 8Z"/>'),
  'AYURE': E('leaf drop','#C98BFF','#2EE6A8','<path d="M32 8c10 14 16 22 16 32a16 16 0 1 1-32 0c0-10 6-18 16-32Z"/><path d="M32 26v24"/>'),
  'JussPay': E('gold pay coin','#F5C14B','#FF8A5B','<circle cx="32" cy="32" r="22"/><path d="M40 20c-8 2-14 8-14 16 0 7 5 10 10 10 6 0 9-4 9-10V20"/><path d="M26 20h18"/>'),
  'Mood Board': E('palette','#E9B8A4','#C98BFF','<circle cx="32" cy="32" r="22"/><circle cx="24" cy="26" r="3" fill="currentColor"/><circle cx="38" cy="22" r="3" fill="currentColor"/><circle cx="44" cy="34" r="3" fill="currentColor"/><path d="M24 46c6 4 16 2 20-4"/>'),
  'Visual Makeover': E('wand frame','#8B5CF6','#3BE3FF','<rect x="12" y="16" width="34" height="34" rx="4"/><path d="M40 40 56 12M48 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>'),
  'Truth Weaver': E('gold thread scale','#F5C14B','#E8E6E3','<path d="M32 12v36M16 20h32M16 20l-7 14h14ZM48 20l-7 14h14M22 54h20"/><path d="M9 34a7 7 0 0 0 14 0M41 34a7 7 0 0 0 14 0"/>'),
  'Truth Weaver Counsel': E('gold thread scale','#F5C14B','#E8E6E3','<path d="M32 12v36M16 20h32M16 20l-7 14h14ZM48 20l-7 14h14M22 54h20"/>'),
  'Truth Compass': E('compass','#F5C14B','#3BE3FF','<circle cx="32" cy="32" r="22"/><path d="M42 22l-6 14-14 6 6-14Z"/><circle cx="32" cy="32" r="2" fill="currentColor"/>'),
  'Exact Match Engine': E('target check','#2EE6A8','#F5C14B','<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="12"/><path d="m24 33 6 6 11-13"/>'),
  'Living Truth': E('sprout book','#2EE6A8','#F5C14B','<path d="M14 24c6-2 12-1 18 3 6-4 12-5 18-3v28c-6-2-12-1-18 3-6-4-12-5-18-3Z"/><path d="M32 27V14M32 18c-6 0-9-3-10-8 6 0 9 3 10 8Zm0 2c6 0 9-3 10-8-6 0-9 3-10 8Z"/>'),
  'Proof Core': E('shield check','#3BE3FF','#F5C14B','<path d="M32 8l20 7v16c0 13-8 21-20 25C20 52 12 44 12 31V15Z"/><path d="m23 32 6 6 12-13"/>'),
  'LUMORA': E('glow moon','#B9A7FF','#3BE3FF','<path d="M42 12a20 20 0 1 0 10 28A24 24 0 0 1 42 12Z"/><path d="M46 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>'),
  'ChatQuest': E('chat sword','#3BE3FF','#F5C14B','<path d="M14 16h36v26H28l-12 10v-10h-2Z"/><path d="M24 29h16"/>'),
  'Bip & Seek': E('seek lotus','#9A7CFF','#3BE3FF','<circle cx="28" cy="28" r="15"/><path d="M39 39 54 54M28 20c3 4 3 8 0 12-3-4-3-8 0-12Z"/>'),
  'Jungle Jinx': E('jungle leaf','#2EE6A8','#F5C14B','<path d="M50 12C30 14 16 28 14 50c22-2 36-16 38-38Z"/><path d="M14 50C24 36 36 24 50 12"/>'),
  'Last Laugh': E('laugh mask','#FF5CA8','#F5C14B','<circle cx="32" cy="32" r="22"/><circle cx="24" cy="27" r="2" fill="currentColor"/><circle cx="40" cy="27" r="2" fill="currentColor"/><path d="M20 38c7 8 17 8 24 0"/>'),
});
export function emblemFor(name){ return EMBLEMS[name] || EMBLEMS[String(name).replace(/’/g,"'")] || null; }
export function emblemSvg(name){
  const e = emblemFor(name); if(!e) return '';
  const key = name.replace(/[^a-z0-9]/gi,'');
  const gradient = `eg-${key}`, plate = `ep-${key}`;
  return `<svg viewBox="0 0 64 64" role="img" aria-label="${name} emblem: ${e.label}" style="--ea:${e.a};--eb:${e.b}"><defs><linearGradient id="${gradient}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${e.a}"/><stop offset=".58" stop-color="${e.b}"/><stop offset="1" stop-color="${e.a}"/></linearGradient><radialGradient id="${plate}" cx=".27" cy=".2" r=".86"><stop offset="0" stop-color="${e.a}" stop-opacity=".32"/><stop offset=".6" stop-color="#1b123b" stop-opacity=".55"/><stop offset="1" stop-color="#090616" stop-opacity=".87"/></radialGradient></defs><circle cx="32" cy="32" r="29.5" fill="url(#${plate})" stroke="url(#${gradient})" stroke-opacity=".38" stroke-width="1.3"/><circle cx="32" cy="32" r="26.5" fill="none" stroke="#fff4db" stroke-opacity=".14" stroke-width=".8"/><path d="M10.6 22.5A24.5 24.5 0 0 1 25.7 8.3M38.8 55.7A24.5 24.5 0 0 0 53.4 42" fill="none" stroke="url(#${gradient})" stroke-width="1.2" stroke-linecap="round" stroke-opacity=".72"/><g fill="none" stroke="#090613" stroke-opacity=".7" stroke-width="4.7" stroke-linecap="round" stroke-linejoin="round" color="${e.b}">${e.body}</g><g fill="none" stroke="url(#${gradient})" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" color="${e.b}">${e.body}</g></svg>`;
}
