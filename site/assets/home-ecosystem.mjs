/** Build the homepage from the approved public product catalogs, never raw repository listings. */

// Public Game Hub listings; preview and held states are not release attestations.
export const GAME_CARDS = Object.freeze([
  {
    "name": "Sync Party",
    "searchName": "SYNC",
    "label": "Main CI green · runtime recheck pending",
    "st": "progress",
    "url": "https://sync.jussco.company/"
  },
  {
    "name": "LUMORA",
    "label": "Playable preview",
    "st": "preview",
    "url": "https://games.jussco.company/lumora/",
    "art": "lumora"
  },
  {
    "name": "ChatQuest",
    "label": "Playable prototype",
    "st": "preview",
    "url": "https://games.jussco.company/chatquest/",
    "art": "chatquest"
  },
  {
    "name": "Bip & Seek",
    "label": "In development",
    "st": "building",
    "url": "https://games.jussco.company/#bipseek-world",
    "art": "bipseek"
  },
  {
    "name": "Jungle Jinx",
    "label": "In development",
    "st": "building",
    "url": "https://games.jussco.company/#junglejinx-world",
    "art": "junglejinx"
  },
  {
    "name": "Last Laugh",
    "label": "Private prototype",
    "st": "building",
    "url": "https://games.jussco.company/#lastlaugh-world",
    "art": "lastlaugh"
  }
].map(Object.freeze));

const PRIORITY = [
  'Founder Control Room', 'Chief AI', 'PromptOS', "Se'kret Bip", 'SolContinuity',
  'Think Tank', 'Truth Weaver Counsel', 'SleepWealth Agent', 'Juss Beautiful Hair',
];
const identity = name => name.toLowerCase().replace(/[’']/g, '').trim().replace(/\s+/g, ' ');
const aliases = new Map([['chief ai machine', 'chief ai'], ['sync', 'sync party']]);
const homeIdentity = name => aliases.get(identity(name)) ?? identity(name);

export function ecosystemEntries(worlds = [], projects = [], includeGames = false) {
  const entries = new Map();
  for (const world of worlds) {
    if (!world || typeof world.name !== 'string' || !world.name.trim()) continue;
    const key = homeIdentity(world.name);
    if (!entries.has(key)) entries.set(key, world);
  }
  const canonicalSlugs = new Set();
  for (const project of projects) {
    if (!project || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug ?? '') ||
        typeof project.name !== 'string' || !project.name.trim() ||
        typeof project.publicLabel !== 'string' || !project.publicLabel.trim() ||
        canonicalSlugs.has(project.slug)) continue;
    canonicalSlugs.add(project.slug);
    const keys = [project.name, ...(Array.isArray(project.aliases)
      ? project.aliases.filter(alias => typeof alias === 'string') : [])].map(homeIdentity);
    if (keys.some(key => entries.has(key))) continue;
    // Catalog-only entries expose an internal public listing, not a guessed
    // deployment URL or an underlying private GitHub repository.
    entries.set(keys[0], {name:project.name, label:project.publicLabel, st:'portfolio',
      link:{url:'/portfolio.html#map-title', text:'View portfolio listing'}});
  }
  if (includeGames) for (const game of GAME_CARDS) {
    const key = homeIdentity(game.name);
    // The public Game Hub catalog owns game identity, status and destination.
    entries.set(key, {name:game.name,label:game.label,st:game.st,link:{url:game.url}});
  }
  const rank = name => { const i = PRIORITY.indexOf(name); return i < 0 ? PRIORITY.length : i; };
  // A homepage position is editorial, not a launch or billing attestation.
  const tier = world => {
    if (homeIdentity(world.name) === 'jusspay') return 0;
    if (world.st === 'live' && world.label === 'Live' &&
        ecosystemDestination(world).text === 'Visit public site') return 1;
    if (typeof world.label === 'string' && world.label.startsWith('Published build') &&
        !/paid reports gated/i.test(world.label)) return 2;
    return 3;
  };
  return [...entries.values()].sort((a, b) => tier(a) - tier(b) || rank(a.name) - rank(b.name));
}

// Exact public front doors with independently observed Cloudflare-served product
// titles and final hosts (2026-12-06). This is routing evidence only, not auth,
// billing, deployment provenance, or permission to change Cloudflare.
const CLOUDFLARE_FRONT_DOORS = new Map([
  ["Se'kret Bip", 'https://sekretbip.net/'],
  ['Founder Control Room', 'https://foundercontrolroom.org/'],
  // Chief public welcome observed separately on 2026-12-11; private routes remain distinct.
  ['Chief AI', 'https://chief.jussco.company/'],
  ['Juss Beautiful Hair', 'https://jussbeautifulhair.com/'],
  ['JussPay', 'https://jusspay.jussco.company/'],
  ['StoryEngine', 'https://storyengine.jussco.company/'],
  ['Sync Party', 'https://sync.jussco.company/'],
  ['PromptOS', 'https://www.promptos.jussco.company/'],
  ['SolContinuity', 'https://sol.jussco.company/'],
  ['Think Tank', 'https://thinktank.jussco.company/'],
]);

export function ecosystemDestination(world) {
  const listing = '/portfolio.html#map-title';
  const candidate = world?.link?.url;
  if (typeof candidate !== 'string') return {url:listing, text:'View portfolio listing'};
  try {
    const requested = new URL(candidate);
    const game = GAME_CARDS.find(g => g.name === world.name && g.url === requested.href);
    if (game) return {url:game.url,text:game.st === 'live' ? 'Visit public site' : game.st === 'preview' ? 'Open game preview' : 'View game details'};
    if (CLOUDFLARE_FRONT_DOORS.get(world.name) === requested.href) {
      return {url:requested.href,text:world.name === 'JussPay' ? 'Open the JussPay preview' : 'Visit public site'};
    }
  } catch {
    // Relative, malformed or unverified URLs are not app front doors.
  }
  return {url:listing,text:'View portfolio listing'};
}
