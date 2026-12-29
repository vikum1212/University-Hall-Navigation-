#!/usr/bin/env node
/**
 * RUSL Campus Navigation — Data Maintenance Pipeline
 * Fulfills FR-059, FR-062, FR-063, FR-064, NFR-020, AC-014:
 *
 * Usage:
 *   node scripts/export-data.js --to-csv      Export current data/*.json to data/source/*.csv templates
 *   node scripts/export-data.js               Validate data/source/*.csv -> export data/*.json + generate pages/share/*.html
 *   node scripts/export-data.js --share-only  Generate crawler-readable Open Graph pages/share/*.html from data/locations.json
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SOURCE_DIR = path.join(DATA_DIR, 'source');
const SHARE_DIR = path.join(ROOT, 'pages', 'share');

function escapeCsvCell(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function writeCsv(filePath, headers, rows) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.some((cell) => cell.trim() !== ''))
    .map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = (r[idx] || '').trim();
      });
      return obj;
    });
}

function exportJsonToCsv() {
  const locations = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'locations.json'), 'utf8'));
  const nodes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'route-nodes.json'), 'utf8'));
  const segments = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'route-segments.json'), 'utf8'));

  writeCsv(
    path.join(SOURCE_DIR, 'locations.csv'),
    [
      'id', 'mapRef', 'category', 'faculty', 'buildingNumber',
      'name_en', 'name_si', 'name_ta', 'aliases',
      'desc_en', 'desc_si', 'desc_ta',
      'facilities', 'roomsInfo', 'openingHours', 'entranceDetails',
      'lat', 'lng', 'mapX', 'mapY', 'routeNodeId', 'images',
      'verificationStatus', 'acc_status', 'acc_wheelchair', 'acc_ramp', 'acc_notes'
    ],
    locations.map((l) => ({
      id: l.id,
      mapRef: l.mapRef,
      category: l.category,
      faculty: l.faculty || '',
      buildingNumber: l.buildingNumber || '',
      name_en: l.name.en || '',
      name_si: l.name.si || '',
      name_ta: l.name.ta || '',
      aliases: (l.aliases || []).join(' | '),
      desc_en: l.description.en || '',
      desc_si: l.description.si || '',
      desc_ta: l.description.ta || '',
      facilities: (l.facilities || []).join(' | '),
      roomsInfo: (l.roomsInfo || []).join(' | '),
      openingHours: l.openingHours || '',
      entranceDetails: l.entranceDetails || '',
      lat: l.lat,
      lng: l.lng,
      mapX: l.mapX,
      mapY: l.mapY,
      routeNodeId: l.routeNodeId,
      images: (l.images || []).join(' | '),
      verificationStatus: l.verificationStatus,
      acc_status: (l.accessibility && l.accessibility.status) || 'unknown',
      acc_wheelchair:
        l.accessibility && typeof l.accessibility.wheelchairAccessible === 'boolean'
          ? String(l.accessibility.wheelchairAccessible)
          : '',
      acc_ramp:
        l.accessibility && typeof l.accessibility.hasRamp === 'boolean'
          ? String(l.accessibility.hasRamp)
          : '',
      acc_notes: (l.accessibility && l.accessibility.notes) || ''
    }))
  );

  writeCsv(
    path.join(SOURCE_DIR, 'route-nodes.csv'),
    ['id', 'lat', 'lng', 'label', 'verificationStatus'],
    nodes
  );

  writeCsv(
    path.join(SOURCE_DIR, 'route-segments.csv'),
    [
      'id', 'from', 'to', 'pathName_en', 'pathName_si', 'pathName_ta',
      'distance', 'surface', 'hasStairs', 'hasRamp', 'hasLift',
      'accessibilityVerified', 'verificationStatus'
    ],
    segments.map((s) => ({
      id: s.id,
      from: s.from,
      to: s.to,
      pathName_en: s.pathName.en || '',
      pathName_si: s.pathName.si || '',
      pathName_ta: s.pathName.ta || '',
      distance: s.distance,
      surface: s.surface,
      hasStairs: String(s.hasStairs),
      hasRamp: String(s.hasRamp),
      hasLift: String(s.hasLift),
      accessibilityVerified: String(s.accessibilityVerified),
      verificationStatus: s.verificationStatus
    }))
  );

  console.log('Exported CSV templates to data/source/ (locations.csv, route-nodes.csv, route-segments.csv).');
}

function splitPipe(str) {
  if (!str) return [];
  return str
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseBoolOrNull(val) {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return null;
}

function importCsvToJson() {
  const categories = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'categories.json'), 'utf8'));
  const validCategories = new Set(categories.map((c) => c.id));

  const rawNodes = parseCsv(fs.readFileSync(path.join(SOURCE_DIR, 'route-nodes.csv'), 'utf8'));
  const nodes = rawNodes.map((r) => ({
    id: r.id,
    lat: Number(r.lat),
    lng: Number(r.lng),
    label: r.label,
    verificationStatus: r.verificationStatus || 'pending'
  }));
  const nodeIds = new Set();
  for (const n of nodes) {
    if (!n.id || nodeIds.has(n.id)) throw new Error(`Invalid or duplicate route node ID: ${n.id}`);
    if (!Number.isFinite(n.lat) || !Number.isFinite(n.lng)) throw new Error(`Invalid coords on node ${n.id}`);
    nodeIds.add(n.id);
  }

  const rawSegments = parseCsv(fs.readFileSync(path.join(SOURCE_DIR, 'route-segments.csv'), 'utf8'));
  const segments = rawSegments.map((r) => ({
    id: r.id,
    from: r.from,
    to: r.to,
    pathName: {
      en: r.pathName_en,
      si: r.pathName_si || r.pathName_en,
      ta: r.pathName_ta || r.pathName_en
    },
    distance: Number(r.distance),
    surface: r.surface || 'paved',
    hasStairs: r.hasStairs === 'true',
    hasRamp: r.hasRamp === 'true',
    hasLift: r.hasLift === 'true',
    accessibilityVerified: r.accessibilityVerified === 'true',
    verificationStatus: r.verificationStatus || 'pending'
  }));
  const segIds = new Set();
  for (const s of segments) {
    if (!s.id || segIds.has(s.id)) throw new Error(`Invalid or duplicate segment ID: ${s.id}`);
    if (!nodeIds.has(s.from) || !nodeIds.has(s.to)) {
      throw new Error(`Segment ${s.id} references unknown node (${s.from} -> ${s.to})`);
    }
    if (!Number.isFinite(s.distance) || s.distance <= 0) {
      throw new Error(`Segment ${s.id} must have a positive numeric distance`);
    }
    segIds.add(s.id);
  }

  const rawLocations = parseCsv(fs.readFileSync(path.join(SOURCE_DIR, 'locations.csv'), 'utf8'));
  const locations = rawLocations.map((r) => ({
    id: r.id,
    mapRef: r.mapRef,
    category: r.category,
    faculty: r.faculty || null,
    buildingNumber: r.buildingNumber || null,
    name: {
      en: r.name_en,
      si: r.name_si || r.name_en,
      ta: r.name_ta || r.name_en
    },
    aliases: splitPipe(r.aliases),
    description: {
      en: r.desc_en,
      si: r.desc_si || r.desc_en,
      ta: r.desc_ta || r.desc_en
    },
    facilities: splitPipe(r.facilities),
    roomsInfo: splitPipe(r.roomsInfo),
    openingHours: r.openingHours || null,
    entranceDetails: r.entranceDetails || null,
    lat: Number(r.lat),
    lng: Number(r.lng),
    mapX: Number(r.mapX),
    mapY: Number(r.mapY),
    routeNodeId: r.routeNodeId,
    images: splitPipe(r.images),
    verificationStatus: r.verificationStatus || 'pending',
    accessibility: {
      status: r.acc_status || 'unknown',
      wheelchairAccessible: parseBoolOrNull(r.acc_wheelchair),
      hasRamp: parseBoolOrNull(r.acc_ramp),
      notes: r.acc_notes || ''
    }
  }));

  const locIds = new Set();
  for (const l of locations) {
    if (!l.id || locIds.has(l.id)) throw new Error(`Invalid or duplicate location ID: ${l.id}`);
    if (!validCategories.has(l.category)) throw new Error(`Unknown category "${l.category}" on ${l.id}`);
    if (!nodeIds.has(l.routeNodeId)) throw new Error(`Location ${l.id} references unknown routeNodeId "${l.routeNodeId}"`);
    if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng)) throw new Error(`Invalid WGS84 coords on ${l.id}`);
    locIds.add(l.id);
  }

  fs.writeFileSync(path.join(DATA_DIR, 'route-nodes.json'), JSON.stringify(nodes, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'route-segments.json'), JSON.stringify(segments, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'locations.json'), JSON.stringify(locations, null, 2) + '\n', 'utf8');

  console.log(`Validated and exported ${locations.length} locations, ${nodes.length} nodes, and ${segments.length} segments to data/*.json.`);
  return locations;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Generate crawler-readable per-location Open Graph HTML pages (FR-058, FR-059)
function generateSharePages() {
  const config = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'config.json'), 'utf8'));
  const locations = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'locations.json'), 'utf8'));
  const baseUrl = (config.baseUrl || '').replace(/\/?$/, '/');

  fs.mkdirSync(SHARE_DIR, { recursive: true });

  for (const loc of locations) {
    const title = `${loc.name.en} — Rajarata University of Sri Lanka`;
    const metaParts = [];
    if (loc.faculty) metaParts.push(loc.faculty);
    if (loc.buildingNumber) metaParts.push(`Building ${loc.buildingNumber}`);
    metaParts.push(`Map Ref #${loc.mapRef}`);
    const description = `${metaParts.join(' • ')} — ${loc.description.en}`;
    const imageRel = (loc.images && loc.images[0]) || 'assets/images/placeholder.svg';
    const imageAbs = `${baseUrl}${imageRel.replace(/^\.?\//, '')}`;
    const shareUrl = `${baseUrl}pages/share/${encodeURIComponent(loc.id)}.html`;
    const targetHref = `../location.html?id=${encodeURIComponent(loc.id)}`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <!-- Crawler-readable Open Graph metadata for WhatsApp & social link previews (FR-059) -->
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Rajarata University of Sri Lanka — Campus Navigation" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(imageAbs)}" />
  <meta property="og:url" content="${escapeHtml(shareUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(imageAbs)}" />
  <meta http-equiv="refresh" content="0; url=${escapeHtml(targetHref)}" />
  <link rel="stylesheet" href="../../css/variables.css" />
  <link rel="stylesheet" href="../../css/base.css" />
  <link rel="stylesheet" href="../../css/components.css" />
</head>
<body style="display:flex;align-items:center;justify-content:center;padding:24px;">
  <main style="max-width:720px;width:100%;">
    <div class="share-preview-card">
      <div class="share-preview-details">
        <div class="share-preview-brand">
          <img src="../../assets/images/rusl-crest.png" alt="RUSL Crest" />
          <div class="share-preview-campus">Rajarata University of Sri Lanka<br/><span style="font-weight:600;color:var(--text-muted);">Mihintale Campus</span></div>
        </div>
        <h1 class="share-preview-title">${escapeHtml(loc.name.en)}</h1>
        ${loc.faculty ? `<div class="share-preview-faculty">${escapeHtml(loc.faculty)}</div>` : ''}
        <div class="share-preview-info">
          <div>${escapeHtml(metaParts.join(' • '))}</div>
          ${loc.entranceDetails ? `<div><strong>Entrance:</strong> ${escapeHtml(loc.entranceDetails)}</div>` : ''}
        </div>
        <div class="share-preview-site-box">
          <div class="share-preview-site-label">Campus Navigation Site</div>
          <a class="share-preview-link" href="${escapeHtml(targetHref)}">${escapeHtml(shareUrl)}</a>
        </div>
        <a class="btn btn-primary btn-sm" style="margin-top:8px;align-self:flex-start;" href="${escapeHtml(targetHref)}">Open Location Details</a>
      </div>
      <div class="share-preview-media">
        <img src="../../${escapeHtml(imageRel)}" alt="${escapeHtml(loc.name.en)}" />
        <span class="share-preview-media-badge">Map Ref #${escapeHtml(loc.mapRef)}</span>
      </div>
    </div>
  </main>
  <script>window.location.replace(${JSON.stringify(targetHref)});</script>
</body>
</html>
`;
    fs.writeFileSync(path.join(SHARE_DIR, `${loc.id}.html`), html, 'utf8');
  }

  console.log(`Generated ${locations.length} static Open Graph share pages in pages/share/.`);
}

const args = process.argv.slice(2);
if (args.includes('--to-csv')) {
  exportJsonToCsv();
  generateSharePages();
} else if (args.includes('--share-only')) {
  generateSharePages();
} else {
  importCsvToJson();
  generateSharePages();
}
