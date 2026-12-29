# Maintenance & Deployment Guide

This website is a **100% static web application** designed for **GitHub Pages** with zero backend server, database, or paid API keys.

## 1. Updating Campus Locations & Walking Paths (Google Sheets / CSV Workflow)

1. Open the CSV source sheets in `data/source/` (`locations.csv`, `route-nodes.csv`, `route-segments.csv`) in Google Sheets or Excel.
2. Edit or add rows (use `|` to separate multiple items in `aliases`, `facilities`, `roomsInfo`, and `images`).
3. Leave `openingHours` blank and set `acc_status` to `unknown` whenever an attribute has not been physically verified on campus.
4. Export the updated sheets back to `data/source/*.csv`.
5. Run the validation, JSON export, and Open Graph share-page generator:

```bash
node scripts/export-data.js
```

This script:
- Validates unique IDs, category names, WGS 84 coordinate numbers, and walking-graph node links.
- Writes updated `data/locations.json`, `data/route-nodes.json`, and `data/route-segments.json`.
- Regenerates crawler-readable Open Graph HTML share pages in `pages/share/<id>.html` for rich WhatsApp previews (FR-059).

## 2. Local Preview & Verification

Serve the repository root with any static HTTP server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080/index.html`.

Run the automated data & routing verification suite:

```bash
node scripts/verify.js
```

## 3. Publishing to GitHub Pages

1. Commit your updated `data/`, `assets/`, and generated `pages/share/` files.
2. Push to the `main` branch of the GitHub repository.
3. In GitHub repository **Settings → Pages**, set **Source** to **Deploy from a branch** (`main`, `/ (root)`).
4. Update `baseUrl` in `data/config.json` if the repository name or custom domain changes, then re-run `node scripts/export-data.js --share-only`.

## 4. Items to Confirm Before Official Launch (SRS Section 11)

- **Tile provider**: Confirm OpenStreetMap or an approved tile server's usage policy in `data/config.json` (`map.tileUrl`).
- **Official branding & photos**: Replace `assets/images/rusl-logo.svg`, `assets/maps/official-campus-map.svg`, and `assets/images/loc-*.svg` with approved official university crest, numbered campus map, and compressed campus photographs.
- **Field verification**: Update `verificationStatus` and `accessibility` flags after physical walk-throughs on the Mihintale premises.
