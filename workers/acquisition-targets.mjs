export const TARGETS = Object.freeze([
  { id: "sekret-bip", name: "Se’kret Bip", kind: "product", category: "Family product", description: "A journaling and wellbeing product for teens and families." },
  { id: "chief-ai-machine", name: "Chief AI", kind: "product", category: "AI systems", description: "A decision-support and orchestration system." },
  { id: "promptos", name: "PromptOS", kind: "product", category: "AI systems", description: "Reusable, governed prompt and workflow tooling." },
  { id: "founder-control-room", name: "Founder Control Room", kind: "product", category: "Founder software", description: "A founder workspace for evidence, project status and governed decisions." },
  { id: "truth-weaver", name: "Truth Weaver", kind: "product", category: "Evidence software", description: "Legal knowledge and evidence-based decision support." },
  { id: "jusspay", name: "JussPay", kind: "platform", category: "Payments infrastructure", description: "Shared checkout and billing infrastructure; live paid fulfillment is not asserted." },
  { id: "olympus", name: "Olympus Cybersecurity Suite", kind: "product_family", category: "Cybersecurity", description: "Cybersecurity product family; component boundaries and transferable rights require review." },
  { id: "medusa", name: "Medusa", kind: "product", category: "Cybersecurity", description: "Evidence review and threat-intelligence platform." },
  { id: "sarissa", name: "Sarissa", kind: "product", category: "Cybersecurity", description: "Cybersecurity assessment and defense-validation tool." },
  { id: "talk2me-stork-live", name: "Talk2Me + Stork Live", kind: "product_family", category: "Conversational AI", description: "Conversational experience and real-time delivery concepts; provider and live status require verification." },
  { id: "cf-503-scanner", name: "CF 503 Scanner", kind: "tool", category: "DevOps", description: "Domain-health assessment and HTTP 503 evidence scanner concept." },
  { id: "jungle-jinx", name: "Jungle Jinx", kind: "game", category: "Family learning", description: "A family-oriented learning game concept within the Se’kret Bip creative ecosystem." },
  { id: "jussco-ecosystem", name: "Entire Juss & Co ecosystem", kind: "portfolio", category: "Portfolio", description: "Portfolio-level strategic interest, subject to ownership, rights and due-diligence review." }
]);
export const TARGET_BY_ID = new Map(TARGETS.map(target => [target.id, target]));
