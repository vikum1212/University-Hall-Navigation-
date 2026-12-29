const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const IMG_DIR = path.join(ROOT, 'assets', 'images');
const MAP_DIR = path.join(ROOT, 'assets', 'maps');

fs.mkdirSync(IMG_DIR, { recursive: true });
fs.mkdirSync(MAP_DIR, { recursive: true });

// 1. Official-style Rajarata University of Sri Lanka Emblem (SVG)
const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="Rajarata University of Sri Lanka Emblem">
  <defs>
    <linearGradient id="crestBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8C1D24"/>
      <stop offset="100%" stop-color="#5B1016"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F8CF54"/>
      <stop offset="100%" stop-color="#D4941A"/>
    </linearGradient>
  </defs>
  <path d="M60 6 L106 24 L106 62 C106 89 86 106 60 115 C34 106 14 89 14 62 L14 24 Z" fill="url(#crestBg)" stroke="url(#goldGrad)" stroke-width="4.5"/>
  <path d="M60 14 L98 29 L98 61 C98 83 82 98 60 106 C38 98 22 83 22 61 L22 29 Z" fill="none" stroke="rgba(248,207,84,0.45)" stroke-width="1.5"/>
  <!-- Stylized Lotus & Sun Crest -->
  <circle cx="60" cy="40" r="12" fill="url(#goldGrad)" opacity="0.95"/>
  <path d="M60 22 L63 29 L60 27 L57 29 Z M77 32 L71 36 L72 33 Z M43 32 L49 36 L48 33 Z" fill="#F8CF54"/>
  <!-- Open Academic Book / Ola Manuscript -->
  <path d="M33 65 Q46 58 60 65 Q74 58 87 65 L87 77 Q74 71 60 77 Q46 71 33 77 Z" fill="#FFF8EB" stroke="#D4941A" stroke-width="2"/>
  <line x1="60" y1="65" x2="60" y2="77" stroke="#8C1D24" stroke-width="2"/>
  <!-- Lotus Petals -->
  <path d="M60 83 C52 83 45 87 40 91 C48 93 55 92 60 90 C65 92 72 93 80 91 C75 87 68 83 60 83 Z" fill="url(#goldGrad)"/>
  <text x="60" y="55" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="13" fill="#FFF8EB" letter-spacing="1.5">RUSL</text>
</svg>`;
fs.writeFileSync(path.join(IMG_DIR, 'rusl-logo.svg'), logoSvg, 'utf8');

// 2. Fallback Placeholder Image
const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" role="img" aria-label="Campus location image placeholder">
  <defs>
    <linearGradient id="fb" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3B1217"/>
      <stop offset="100%" stop-color="#800000"/>
    </linearGradient>
  </defs>
  <rect width="640" height="420" fill="url(#fb)"/>
  <circle cx="520" cy="90" r="90" fill="rgba(229,168,35,0.14)"/>
  <rect x="210" y="135" width="220" height="140" rx="10" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
  <polygon points="195,140 320,85 445,140" fill="rgba(229,168,35,0.85)"/>
  <rect x="295" y="210" width="50" height="65" rx="4" fill="rgba(255,255,255,0.85)"/>
  <text x="320" y="330" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="600" fill="#FFF8EB">Rajarata University — Mihintale Campus</text>
  <text x="320" y="360" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="rgba(255,248,235,0.75)">Campus photograph pending upload</text>
</svg>`;
fs.writeFileSync(path.join(IMG_DIR, 'placeholder.svg'), fallbackSvg, 'utf8');

// 3. Architectural Location Card Illustrations (640x420 crisp editorial campus visuals)
const locationArtwork = [
  { file: 'loc-main-gate.svg', title: 'Main Entrance Gate', sub: 'A12 Highway • Security & Bus Halt', sky1: '#1E3A5F', sky2: '#5B8FB9', accent: '#F8C810', roof: '#800000', style: 'gate' },
  { file: 'loc-admin-building.svg', title: 'Senate & Administration', sub: 'Building A-01 • Central Lawn', sky1: '#4A1820', sky2: '#9E3B42', accent: '#F3C653', roof: '#5B1016', style: 'admin' },
  { file: 'loc-main-library.svg', title: 'Main University Library', sub: 'Building L-01 • Quiet Study & Archives', sky1: '#16324F', sky2: '#2A628F', accent: '#F8C810', roof: '#1D4ED8', style: 'library' },
  { file: 'loc-fas-main.svg', title: 'Faculty of Applied Sciences', sub: 'Building B-04 • Science Quad', sky1: '#0D4A47', sky2: '#23857E', accent: '#F5C451', roof: '#0F766E', style: 'academic' },
  { file: 'loc-lecture-hall.svg', title: 'Main Lecture Hall Complex', sub: 'Tiered Undergraduate Teaching Block', sky1: '#5C2C0C', sky2: '#B45309', accent: '#FDE68A', roof: '#800000', style: 'hall' },
  { file: 'loc-fms-main.svg', title: 'Faculty of Management Studies', sub: 'Building B-09 • Management Avenue', sky1: '#3B1E54', sky2: '#7C3E66', accent: '#F5C451', roof: '#800000', style: 'academic' },
  { file: 'loc-fssh-main.svg', title: 'Social Sciences & Humanities', sub: 'Building B-12 • Heritage Courtyard', sky1: '#5A2A27', sky2: '#A3483A', accent: '#F3C653', roof: '#800000', style: 'courtyard' },
  { file: 'loc-fot-main.svg', title: 'Faculty of Technology', sub: 'Building B-15 • ICT & Engineering', sky1: '#132A4A', sky2: '#2C5E9E', accent: '#38BDF8', roof: '#1E293B', style: 'modern' },
  { file: 'loc-cits-lab.svg', title: 'CITS Computing Centre', sub: 'Building T-02 • IT & LMS Services', sky1: '#0F3D3E', sky2: '#1E6F72', accent: '#34D399', roof: '#134E4A', style: 'modern' },
  { file: 'loc-canteen.svg', title: 'Campus Canteen & Milk Bar', sub: 'Student Dining & Refreshments', sky1: '#6B2D14', sky2: '#C2592A', accent: '#FDE047', roof: '#9A3412', style: 'pavilion' },
  { file: 'loc-medical-centre.svg', title: 'University Medical Centre', sub: 'Building M-01 • Health & First Aid', sky1: '#63171B', sky2: '#B91C1C', accent: '#FFFFFF', roof: '#991B1B', style: 'medical' },
  { file: 'loc-hostel.svg', title: 'Student Residential Hostel', sub: 'Mihintale On-Campus Accommodation', sky1: '#3B1D5E', sky2: '#6D3B96', accent: '#F8CF54', roof: '#581C87', style: 'hostel' },
  { file: 'loc-playground.svg', title: 'University Playground', sub: 'Athletics Track & Sports Pavilion', sky1: '#14532D', sky2: '#2E7D32', accent: '#FACC15', roof: '#166534', style: 'sports' },
  { file: 'loc-bank-atm.svg', title: 'Campus Banking & ATM', sub: 'BOC • People\'s Bank • Services', sky1: '#0C4A6E', sky2: '#0284C7', accent: '#FACC15', roof: '#075985', style: 'pavilion' },
  { file: 'loc-auditorium.svg', title: 'Main University Auditorium', sub: 'Building A-02 • Convocation & Events', sky1: '#4C1D24', sky2: '#882935', accent: '#F8CF54', roof: '#6B141C', style: 'hall' }
];

function buildArchitecture(style, roof, accent) {
  if (style === 'gate') {
    return `
      <rect x="130" y="165" width="44" height="145" rx="4" fill="#F8F3E6"/>
      <rect x="466" y="165" width="44" height="145" rx="4" fill="#F8F3E6"/>
      <path d="M120 170 Q320 95 520 170 L520 192 Q320 125 120 192 Z" fill="${roof}"/>
      <rect x="174" y="255" width="292" height="12" rx="4" fill="${accent}"/>
      <circle cx="320" cy="146" r="18" fill="${accent}"/>
      <path d="M235 310 L290 250 L350 250 L405 310 Z" fill="rgba(255,255,255,0.22)"/>
    `;
  }
  if (style === 'sports') {
    return `
      <ellipse cx="320" cy="295" rx="250" ry="70" fill="#15803D" stroke="#FEF08A" stroke-width="4" stroke-dasharray="10 6"/>
      <ellipse cx="320" cy="295" rx="180" ry="44" fill="#16A34A"/>
      <rect x="200" y="145" width="240" height="75" rx="6" fill="#F8F3E6"/>
      <polygon points="182,148 320,105 458,148" fill="${roof}"/>
      <rect x="225" y="170" width="190" height="28" rx="3" fill="${roof}" opacity="0.22"/>
    `;
  }
  if (style === 'medical') {
    return `
      <rect x="165" y="150" width="310" height="155" rx="8" fill="#FFFFFF"/>
      <rect x="150" y="138" width="340" height="22" rx="4" fill="${roof}"/>
      <rect x="292" y="178" width="56" height="56" rx="10" fill="#DC2626"/>
      <rect x="313" y="188" width="14" height="36" rx="2" fill="#FFFFFF"/>
      <rect x="302" y="199" width="36" height="14" rx="2" fill="#FFFFFF"/>
      <rect x="200" y="185" width="58" height="45" rx="4" fill="#E2E8F0"/>
      <rect x="382" y="185" width="58" height="45" rx="4" fill="#E2E8F0"/>
      <rect x="290" y="248" width="60" height="57" rx="4" fill="#CBD5E1"/>
    `;
  }
  if (style === 'modern') {
    return `
      <rect x="135" y="130" width="370" height="175" rx="8" fill="#F1F5F9"/>
      <rect x="125" y="118" width="390" height="18" rx="4" fill="${roof}"/>
      <rect x="160" y="152" width="100" height="54" rx="4" fill="#0F172A" opacity="0.8"/>
      <rect x="275" y="152" width="100" height="54" rx="4" fill="#0F172A" opacity="0.8"/>
      <rect x="390" y="152" width="90" height="54" rx="4" fill="#0F172A" opacity="0.8"/>
      <rect x="160" y="220" width="120" height="45" rx="4" fill="${accent}" opacity="0.35"/>
      <rect x="300" y="225" width="70" height="80" rx="4" fill="#334155"/>
      <rect x="390" y="220" width="90" height="45" rx="4" fill="${accent}" opacity="0.35"/>
    `;
  }
  if (style === 'hostel') {
    return `
      <rect x="145" y="110" width="350" height="195" rx="6" fill="#FAF5FF"/>
      <polygon points="130,115 320,70 510,115" fill="${roof}"/>
      ${[0,1,2].map(row => [0,1,2,3,4].map(col =>
        `<rect x="${170 + col*65}" y="${132 + row*44}" width="40" height="26" rx="3" fill="${roof}" opacity="0.28"/>`
      ).join('')).join('')}
      <rect x="292" y="262" width="56" height="43" rx="3" fill="${roof}"/>
    `;
  }
  // Default classic Sri Lankan university campus building
  return `
    <rect x="140" y="150" width="360" height="155" rx="6" fill="#FBF7EE"/>
    <polygon points="122,154 320,90 518,154" fill="${roof}"/>
    <rect x="135" y="150" width="370" height="10" fill="${accent}"/>
    ${[0,1,2,3,4].map(i => `<rect x="${168 + i*68}" y="176" width="32" height="52" rx="16" fill="${roof}" opacity="0.22"/>`).join('')}
    <rect x="285" y="236" width="70" height="69" rx="4" fill="${roof}"/>
    <rect x="140" y="294" width="360" height="12" fill="#D6C7B2"/>
  `;
}

for (const art of locationArtwork) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" role="img" aria-label="${art.title}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="${art.sky1}"/>
      <stop offset="100%" stop-color="${art.sky2}"/>
    </linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2D5A3C"/>
      <stop offset="100%" stop-color="#1B3A26"/>
    </linearGradient>
  </defs>
  <rect width="640" height="420" fill="url(#bg)"/>
  <circle cx="535" cy="78" r="52" fill="${art.accent}" opacity="0.2"/>
  <circle cx="535" cy="78" r="28" fill="${art.accent}" opacity="0.32"/>
  <!-- Mihintale Distant Hills -->
  <path d="M0 290 Q150 220 310 265 Q480 205 640 260 L640 420 L0 420 Z" fill="rgba(15,23,42,0.22)"/>
  <!-- Campus Lawn -->
  <rect x="0" y="296" width="640" height="124" fill="url(#ground)"/>
  <!-- Campus Trees -->
  <circle cx="88" cy="248" r="44" fill="#1F5132" opacity="0.85"/>
  <circle cx="556" cy="242" r="48" fill="#1F5132" opacity="0.85"/>
  <rect x="83" y="278" width="10" height="28" fill="#5C3D2E"/>
  <rect x="551" y="274" width="10" height="32" fill="#5C3D2E"/>
  <!-- Building -->
  ${buildArchitecture(art.style, art.roof, art.accent)}
  <!-- Bottom Caption Ribbon -->
  <rect x="0" y="338" width="640" height="82" fill="rgba(15,23,42,0.72)"/>
  <rect x="28" y="354" width="4" height="48" rx="2" fill="${art.accent}"/>
  <text x="44" y="376" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${art.title}</text>
  <text x="44" y="400" font-family="system-ui, -apple-system, sans-serif" font-size="14" fill="rgba(255,255,255,0.82)">${art.sub} • Rajarata University of Sri Lanka</text>
</svg>`;
  fs.writeFileSync(path.join(IMG_DIR, art.file), svg, 'utf8');
}

// 4. Official Original Numbered Campus Map Diagram (SVG)
const campusMapSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 720" role="img" aria-label="Official Numbered Campus Map of Rajarata University of Sri Lanka, Mihintale">
  <defs>
    <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#DCE5D7" stroke-width="1"/>
    </pattern>
  </defs>
  <!-- Background Terrain -->
  <rect width="1000" height="720" fill="#F1F5EC"/>
  <rect width="1000" height="720" fill="url(#grid)"/>

  <!-- Campus Green Zones -->
  <path d="M40 60 Q260 20 520 40 Q820 30 960 90 L960 620 L40 620 Z" fill="#E3EEDB" stroke="#9EB896" stroke-width="2"/>
  <!-- Sports Ground Oval -->
  <ellipse cx="400" cy="135" rx="95" ry="52" fill="#C7E4B8" stroke="#6E9E5B" stroke-width="2.5"/>
  <text x="400" y="139" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#2F5E2B">UNIVERSITY PLAYGROUND</text>

  <!-- A12 Main Highway (South Boundary) -->
  <rect x="0" y="645" width="1000" height="44" fill="#475569"/>
  <line x1="0" y1="667" x2="1000" y2="667" stroke="#F8FAFC" stroke-width="2.5" stroke-dasharray="18 14"/>
  <text x="190" y="672" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#F8FAFC" letter-spacing="1">← ANURADHAPURA (A12 HIGHWAY)</text>
  <text x="690" y="672" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#F8FAFC" letter-spacing="1">MIHINTALE / TRINCOMALEE →</text>

  <!-- Main Campus Paved Roads & Walkways -->
  <g fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
    <path d="M500 645 L500 480 L520 365 L540 120"/>
    <path d="M500 635 L350 570 L250 530 L310 445 L390 315 L280 265 L350 200 L400 130 L540 115"/>
    <path d="M500 635 L610 560 L840 520"/>
    <path d="M500 480 L590 425 L680 430 L730 315 L780 230 L540 210"/>
    <path d="M500 480 L310 445"/>
    <path d="M520 365 L390 315"/>
    <path d="M520 365 L730 315"/>
    <path d="M280 265 L160 295 L190 110 L400 130"/>
  </g>
  <g fill="none" stroke="#CBD5E1" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
    <path d="M500 645 L500 480 L520 365 L540 120"/>
    <path d="M500 635 L350 570 L250 530 L310 445 L390 315 L280 265 L350 200 L400 130 L540 115"/>
    <path d="M500 635 L610 560 L840 520"/>
    <path d="M500 480 L590 425 L680 430 L730 315 L780 230 L540 210"/>
    <path d="M500 480 L310 445"/>
    <path d="M520 365 L390 315"/>
    <path d="M520 365 L730 315"/>
    <path d="M280 265 L160 295 L190 110 L400 130"/>
  </g>

  <!-- Stylized Building Footprints -->
  <g fill="#D8CFC2" stroke="#800000" stroke-width="1.5">
    <rect x="462" y="458" width="76" height="44" rx="4"/> <!-- Admin 02 -->
    <rect x="486" y="344" width="68" height="44" rx="4"/> <!-- Library 03 -->
    <rect x="235" y="242" width="88" height="48" rx="4"/> <!-- FAS 04 -->
    <rect x="320" y="182" width="60" height="36" rx="4"/> <!-- FAS LH-1 05 -->
    <rect x="690" y="294" width="82" height="44" rx="4"/> <!-- FMS 06 -->
    <rect x="748" y="210" width="64" height="36" rx="4"/> <!-- FMS LH-1 07 -->
    <rect x="642" y="408" width="76" height="42" rx="4"/> <!-- FSSH 08 -->
    <rect x="498" y="92" width="86" height="44" rx="4"/>  <!-- FOT 09 -->
    <rect x="360" y="296" width="58" height="36" rx="4"/> <!-- CITS 10 -->
    <rect x="278" y="426" width="64" height="38" rx="4"/> <!-- Main Canteen 11 -->
    <rect x="132" y="278" width="56" height="34" rx="4"/> <!-- FAS Canteen 12 -->
    <rect x="218" y="512" width="64" height="36" rx="4"/> <!-- Medical 13 -->
    <rect x="802" y="496" width="78" height="46" rx="4"/> <!-- Girls Hostel 14 -->
    <rect x="150" y="88" width="80" height="42" rx="4"/>  <!-- Boys Hostel 15 -->
    <rect x="578" y="540" width="64" height="36" rx="4"/> <!-- Bank 17 -->
    <rect x="558" y="404" width="64" height="38" rx="4"/> <!-- Auditorium 18 -->
  </g>

  <!-- Title Cartouche -->
  <rect x="24" y="20" width="315" height="68" rx="8" fill="#FFFFFF" fill-opacity="0.94" stroke="#800000" stroke-width="2"/>
  <text x="40" y="46" font-family="Georgia, serif" font-size="15" font-weight="700" fill="#800000">RAJARATA UNIVERSITY OF SRI LANKA</text>
  <text x="40" y="66" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#475569">OFFICIAL NUMBERED CAMPUS MAP • MIHINTALE</text>

  <!-- Compass Rose -->
  <g transform="translate(925, 68)">
    <circle cx="0" cy="0" r="28" fill="#FFFFFF" fill-opacity="0.92" stroke="#800000" stroke-width="1.5"/>
    <polygon points="0,-20 6,0 0,-4 -6,0" fill="#800000"/>
    <polygon points="0,20 6,0 0,4 -6,0" fill="#94A3B8"/>
    <text x="0" y="-22" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="#800000">N</text>
  </g>
</svg>`;
fs.writeFileSync(path.join(MAP_DIR, 'official-campus-map.svg'), campusMapSvg, 'utf8');

console.log('Generated RUSL logo, official campus map, and', locationArtwork.length + 1, 'location artwork SVGs.');
