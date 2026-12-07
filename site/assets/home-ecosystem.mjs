/** Build the homepage from the approved public product catalogs, never raw repository listings. */
const PRIORITY = [
  'Founder Control Room', 'Chief AI', 'PromptOS', "Se'kret Bip", 'SolContinuity',
  'Think Tank', 'Truth Weaver Counsel', 'SleepWealth Agent', 'Juss Beautiful Hair',
];
const identity = name => name.toLowerCase().replace(/[’']/g, '').trim().replace(/\s+/g, ' ');
const aliases = new Map([['chief ai machine', 'chief ai']]);
const homeIdentity = name => aliases.get(identity(name)) ?? identity(name);
const validSlug = slug => typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const listingFor = slug => validSlug(slug) ? `/portfolio.html#project-${slug}` : '/portfolio.html#map-title';

export function ecosystemEntries(worlds = [], projects = [], overlays = []) {
  const entries = new Map();
  for (const world of worlds) {
    if (!world || typeof world.name !== 'string' || !world.name.trim()) continue;
    const key = homeIdentity(world.name);
    if (!entries.has(key)) {
      // Resolve only from the approved identity and overlay catalogs below.
      const {portfolioSlug: _untrustedSlug, ...worldFields} = world;
      entries.set(key, worldFields);
    }
  }
  const canonicalSlugs = new Set();
  for (const project of projects) {
    if (!project || !validSlug(project.slug) ||
        typeof project.name !== 'string' || !project.name.trim() ||
        typeof project.publicLabel !== 'string' || !project.publicLabel.trim() ||
        canonicalSlugs.has(project.slug)) continue;
    canonicalSlugs.add(project.slug);
    const keys = [project.name, ...(Array.isArray(project.aliases)
      ? project.aliases.filter(alias => typeof alias === 'string') : [])].map(homeIdentity);
    const existing = keys.find(key => entries.has(key));
    if (existing) {
      entries.set(existing, {...entries.get(existing),portfolioSlug:project.slug});
      continue;
    }
    // Catalog-only entries expose an internal public listing, not a guessed
    // deployment URL or an underlying private GitHub repository.
    entries.set(keys[0], {name:project.name, label:project.publicLabel, st:'portfolio', portfolioSlug:project.slug,
      link:{url:listingFor(project.slug), text:'View portfolio listing'}});
  }
  for (const overlay of overlays) {
    if (!overlay || overlay.canonicalIdentity !== false || !validSlug(overlay.slug) ||
        canonicalSlugs.has(overlay.slug) || typeof overlay.name !== 'string') continue;
    const key = homeIdentity(overlay.name);
    if (entries.has(key) && !entries.get(key).portfolioSlug) {
      entries.set(key, {...entries.get(key),portfolioSlug:overlay.slug});
    }
  }
  const rank = name => { const i = PRIORITY.indexOf(name); return i < 0 ? PRIORITY.length : i; };
  // A homepage position is editorial, not a launch or billing attestation.
  const tier = world => {
    if (homeIdentity(world.name) === 'jusspay') return 0;
    if (world.st === 'live' && world.label === 'Live' &&
        ecosystemDestination(world).text === 'Visit public site') return 1;
    if (world.label === 'Published build') return 2;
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
  ['Juss Beautiful Hair', 'https://jussbeautifulhair.com/'],
  ['JussPay', 'https://jusspay.jussco.company/'],
  ['StoryEngine', 'https://storyengine.jussco.company/'],
  ['Sync Party', 'https://sync.jussco.company/'],
  ['PromptOS', 'https://www.promptos.jussco.company/'],
  ['SolContinuity', 'https://sol.jussco.company/'],
  ['Think Tank', 'https://thinktank.jussco.company/'],
]);

export function ecosystemDestination(world) {
  const listing = listingFor(world?.portfolioSlug);
  const candidate = world?.link?.url;
  if (typeof candidate !== 'string') return {url:listing, text:'View portfolio listing'};
  try {
    const requested = new URL(candidate);
    if (CLOUDFLARE_FRONT_DOORS.get(world.name) === requested.href) {
      return {url:requested.href,text:'Visit public site'};
    }
  } catch {
    // Relative, malformed or unverified URLs are not app front doors.
  }
  return {url:listing,text:'View portfolio listing'};
}
