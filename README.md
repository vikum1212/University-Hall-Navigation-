# Rajarata University of Sri Lanka — Campus Navigation Website

A public, responsive, static outdoor campus navigation web application for the **Rajarata University of Sri Lanka (Mihintale Campus)** built with **HTML5, CSS3, vanilla JavaScript, JSON, and Leaflet (OpenStreetMap)** — designed for **GitHub Pages** with no login, no registration, and no paid APIs.

## Key Features Implemented (SRS v1.0)

- **Public Access & Home Hub (FR-001 – FR-004)**: Instant search entry point, all 11 campus location categories, live Leaflet + official numbered campus map overview, and one-tap GPS locate.
- **Multilingual Fuzzy Search & Disambiguation (FR-005 – FR-014)**: Search across English, Sinhala (`සිංහල`), and Tamil (`தமிழ்`) names, aliases, faculty abbreviations (`FAS`, `FMS`, `FSSH`, `FOT`), building numbers (`B-04A`), room/hall terms (`LH-1`), and official map references (`#05`), displaying image cards that open full-page details.
- **Dedicated Full-Page Location Details (FR-015 – FR-020, FR-060 – FR-061)**: Building entrance details, verified/unavailable opening hours, informational-only hall lists with outdoor-only notice, mini interactive map, nearby places, and clearly separated OpenStreetMap / Google Maps external links.
- **Dual Map Experience (FR-021 – FR-026)**: Seamless switch between the modern interactive Leaflet map and the zoomable/pannable **Official Numbered Campus Map** with clickable reference pins.
- **Outdoor Walking Navigation & Auto-Rerouting (FR-027 – FR-044)**:
  - Origin via GPS, searchable campus location list, or tapping directly on the map.
  - Client-side graph routing presenting **Shortest**, **Accessibility-Preferred** (avoiding stairs and preferring verified ramps without claiming unverified paths are accessible), and **Alternative** routes.
  - Configurable walking speed (**Slow / Normal / Fast**).
  - Desktop split-screen layout (**Instructions on Left, Interactive Map on Right**) adapting cleanly for mobile.
  - Live GPS tracking with automatic route-deviation recalculation + built-in **GPS Deviation Simulator** for testing AC-009.
- **Local Favourites, Recent Searches, Themes & Languages (FR-045 – FR-052)**: Persisted purely in `localStorage` with English/Sinhala/Tamil switcher and Light/Dark university themes.
- **Location Sharing & Open Graph Previews (FR-053 – FR-059)**: Horizontal share preview card (`160×120` top-right thumbnail, details & clickable URL on left), WhatsApp share, Copy Link, and statically generated `pages/share/<id>.html` crawler-readable Open Graph pages.
- **Limited Offline Support & CSV Pipeline (FR-062 – FR-069)**: Service worker (`sw.js`) with offline status banner plus `scripts/export-data.js` for Google Sheets/CSV → JSON + OG share-page generation.

## Quick Start

```bash
# 1. Regenerate JSON & Open Graph share pages from data/source/*.csv
node scripts/export-data.js

# 2. Run automated verification checks
node scripts/verify.js

# 3. Preview locally
python -m http.server 8080
```

See [documentation/DATA_DICTIONARY.md](documentation/DATA_DICTIONARY.md) and [documentation/MAINTENANCE_GUIDE.md](documentation/MAINTENANCE_GUIDE.md) for full details.
