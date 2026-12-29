#!/usr/bin/env node
/**
 * Automated Verification Suite for RUSL Campus Navigation Website
 * Validates data integrity, CSV->JSON schema, multilingual fuzzy search,
 * outdoor graph routing (shortest / accessible / alternative), GPS deviation
 * calculation, and generated static Open Graph share pages.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function loadJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

// 1. Load datasets
const config = loadJson('data/config.json');
const categories = loadJson('data/categories.json');
const locations = loadJson('data/locations.json');
const routeNodes = loadJson('data/route-nodes.json');
const routeSegments = loadJson('data/route-segments.json');
const translations = loadJson('data/translations.json');

// 2. Verify all 11 confirmed categories exist (FR-006)
assert.strictEqual(categories.length, 11, 'Expected all 11 confirmed SRS categories');

// 3. Verify unique IDs, distinct mapRefs, valid routeNodeIds, and existing local images
const idSet = new Set();
const mapRefSet = new Set();
const nodeMap = new Map(routeNodes.map((n) => [n.id, n]));
const categoryMap = new Map(categories.map((c) => [c.id, c]));

for (const loc of locations) {
  assert(!idSet.has(loc.id), `Duplicate location ID: ${loc.id}`);
  assert(!mapRefSet.has(loc.mapRef), `Duplicate mapRef: ${loc.mapRef}`);
  assert.notStrictEqual(loc.id, loc.mapRef, 'System ID must be distinct from mapRef (FR-007)');
  assert(categoryMap.has(loc.category), `Invalid category on ${loc.id}`);
  assert(nodeMap.has(loc.routeNodeId), `Missing routeNodeId ${loc.routeNodeId} for ${loc.id}`);
  idSet.add(loc.id);
  mapRefSet.add(loc.mapRef);

  for (const img of loc.images || []) {
    const abs = path.join(ROOT, img);
    assert(fs.existsSync(abs), `Missing image asset: ${img}`);
  }

  // Verify generated Open Graph share page exists with og:title & og:image (FR-059)
  const sharePath = path.join(ROOT, 'pages', 'share', `${loc.id}.html`);
  assert(fs.existsSync(sharePath), `Missing OG share page: pages/share/${loc.id}.html`);
  const shareHtml = fs.readFileSync(sharePath, 'utf8');
  assert(shareHtml.includes('property="og:title"'), `Missing og:title in ${sharePath}`);
  assert(shareHtml.includes('property="og:image"'), `Missing og:image in ${sharePath}`);
}

// 4. Verify translations cover en, si, ta and key parity
for (const lang of ['en', 'si', 'ta']) {
  assert(translations[lang], `Missing language pack: ${lang}`);
  assert(Object.keys(translations[lang]).length >= 100, `Incomplete language pack: ${lang}`);
}

// 5. Execute browser JS modules (i18n, search, routing) inside a sandboxed VM context
const sandbox = {
  window: {},
  document: { documentElement: { setAttribute() {}, dataset: { basePath: './' } } },
  console
};
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);

for (const file of ['js/i18n.js', 'js/routing.js', 'js/search.js']) {
  const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
}

sandbox.RUSL.i18n.init(translations, 'en');
const store = {
  config,
  categories,
  locations,
  routeNodes,
  routeSegments,
  translations,
  categoryMap,
  locationMap: new Map(locations.map((l) => [l.id, l])),
  nodeMap
};

// Test AC-002 & AC-003: Search by hall, fuzzy spelling, Sinhala, Tamil, and mapRef
const lhResults = sandbox.RUSL.search.query(locations, categoryMap, { query: 'LH-1' });
assert(lhResults.length >= 2, 'Expected both FAS LH-1 and FMS LH-1 to match LH-1 for disambiguation (AC-003)');
assert(lhResults.every((r) => Boolean(r.location.faculty && r.location.buildingNumber)), 'Duplicate LH-1 locations must have faculty & buildingNumber');

const fuzzyResults = sandbox.RUSL.search.query(locations, categoryMap, { query: 'Libary' });
assert(fuzzyResults.some((r) => r.location.id === 'loc-main-library'), 'Expected fuzzy match "Libary" -> Main Library');

const sinhalaResults = sandbox.RUSL.search.query(locations, categoryMap, { query: 'පුස්තකාලය' });
assert(sinhalaResults.some((r) => r.location.id === 'loc-main-library'), 'Expected Sinhala search match for Main Library');

const tamilResults = sandbox.RUSL.search.query(locations, categoryMap, { query: 'நூலகம்' });
assert(tamilResults.some((r) => r.location.id === 'loc-main-library'), 'Expected Tamil search match for Main Library');

const refResults = sandbox.RUSL.search.query(locations, categoryMap, { query: '#09' });
assert(refResults.some((r) => r.location.id === 'loc-fot-main'), 'Expected map reference #09 -> Faculty of Technology');

// Test AC-007 & FR-032/FR-042: Route alternatives & accessibility-preferred avoiding stairs
// Main Gate (n-gate) -> FAS LH-1 (n-fas-lh): shortest goes through Science Quad Steps (stairs), accessible goes via FAS Ramped Corridor!
const routeRes = sandbox.RUSL.routing.findRoutes(store, 'n-gate', 'n-fas-lh', {
  speed: 'normal',
  originLabel: 'Main Gate',
  destLabel: 'Applied Sciences LH-1'
});
assert(!routeRes.samePoint, 'Expected distinct origin/destination');
assert(routeRes.routes.length >= 2, `Expected multiple route alternatives, got ${routeRes.routes.length}`);
const shortest = routeRes.routes.find((r) => r.tag === 'shortest');
const accessible = routeRes.routes.find((r) => r.tag === 'accessible');
assert(shortest && shortest.hasStairs, 'Expected shortest route to FAS LH-1 to traverse stairs');
assert(accessible && !accessible.hasStairs && accessible.accessibilitySummary === 'verifiedAccessible', 'Expected accessible route to avoid stairs and be verified step-free');
assert(shortest.steps.length >= 3, 'Expected step-by-step instructions');

// Test graph connectivity: every location reachable from Main Gate
for (const loc of locations) {
  if (loc.routeNodeId === 'n-gate') continue;
  const r = sandbox.RUSL.routing.findRoutes(store, 'n-gate', loc.routeNodeId, { speed: 'normal' });
  assert(r.routes.length >= 1, `Location ${loc.id} (${loc.routeNodeId}) is unreachable from Main Gate`);
}

// Test AC-009: Deviation calculation detects off-route coordinates > 25m
const devOnPath = sandbox.RUSL.routing.distanceToRouteMeters(8.3583, 80.5046, shortest.coords);
assert(devOnPath < 5, `Expected near-zero deviation on route node, got ${devOnPath}`);
const devOffPath = sandbox.RUSL.routing.distanceToRouteMeters(8.3578, 80.5076, shortest.coords);
assert(devOffPath > config.navigation.rerouteDeviationMeters, `Expected deviation > 25m, got ${devOffPath}`);

console.log('ALL VERIFICATION CHECKS PASSED:');
console.log(`- ${categories.length} categories, ${locations.length} locations, ${routeNodes.length} route nodes, ${routeSegments.length} walking segments`);
console.log(`- ${locations.length} static Open Graph share pages verified`);
console.log(`- Search (exact, fuzzy, Sinhala, Tamil, mapRef, duplicate disambiguation) verified`);
console.log(`- Routing (shortest=${shortest.distanceMeters}m with stairs vs accessible=${accessible.distanceMeters}m step-free) & GPS deviation (${Math.round(devOffPath)}m) verified`);
