# Data Dictionary — RUSL Campus Navigation Website

All runtime campus data is stored as static JSON under `data/` and maintained from spreadsheet/CSV templates under `data/source/`.

## 1. `data/locations.json` (`data/source/locations.csv`)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | Yes | Stable unique system identifier (e.g. `loc-fas-main`), distinct from `mapRef` (FR-007). |
| `mapRef` | string | Yes | Official numbered campus map reference (e.g. `"04"`), preserved separately from `id` (FR-025). |
| `category` | string | Yes | One of the 11 category IDs in `data/categories.json` (FR-006). |
| `faculty` | string \| null | No | Parent faculty name used to disambiguate similarly named buildings (FR-008). |
| `buildingNumber` | string \| null | No | Campus building code (e.g. `B-04A`, `B-09B`). |
| `name` | `{ en, si, ta }` | Yes | Multilingual location name (falls back to `en` if a translation is missing). |
| `aliases` | string[] | No | Multilingual abbreviations, transliterations, and common names indexed by search. |
| `description` | `{ en, si, ta }` | Yes | Concise outdoor building overview. |
| `facilities` | string[] | No | List of verified facilities/services at the building. |
| `roomsInfo` | string[] | No | Informational-only list of halls/rooms inside the building (does **not** imply indoor navigation, FR-017). |
| `openingHours` | string \| null | No | Verified operating hours. Leave empty (`null`) when unverified so UI shows "Not yet verified / Unavailable". |
| `entranceDetails` | string \| null | No | Outdoor building entrance guidance. |
| `lat`, `lng` | number | Yes | WGS 84 outdoor entrance coordinates (decimal degrees). |
| `mapX`, `mapY` | number | Yes | Percentage coordinates (0–100) for plotting the numbered marker on `assets/maps/official-campus-map.svg`. |
| `routeNodeId` | string | Yes | Foreign key referencing a node in `data/route-nodes.json`. |
| `images` | string[] | No | Relative paths under `assets/images/`. Falls back to `placeholder.svg` if missing. |
| `verificationStatus` | `"verified"` \| `"pending"` | Yes | On-campus field verification status (Section 5.4). |
| `accessibility` | object | Yes | `{ status: "verified" \| "unknown", wheelchairAccessible: boolean \| null, hasRamp: boolean \| null, notes: string }`. Never set `wheelchairAccessible: true` unless verified (FR-043). |

## 2. `data/route-nodes.json` (`data/source/route-nodes.csv`)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | Yes | Unique walking-path junction or building-entrance node ID. |
| `lat`, `lng` | number | Yes | WGS 84 node coordinates. |
| `label` | string | Yes | Human-readable junction/entrance label. |
| `verificationStatus` | `"verified"` \| `"pending"` | Yes | Field verification status. |

## 3. `data/route-segments.json` (`data/source/route-segments.csv`)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | Yes | Unique undirected walking segment ID. |
| `from`, `to` | string | Yes | Endpoint node IDs referencing `route-nodes.json`. |
| `pathName` | `{ en, si, ta }` | Yes | Multilingual path/walkway name used in step-by-step instructions. |
| `distance` | number | Yes | Verified walking distance in meters. |
| `surface` | string | Yes | Path surface (`paved`, `interlock`, `gravel`, `steps`). |
| `hasStairs` | boolean | Yes | `true` if segment includes steps/stairs. |
| `hasRamp` | boolean | Yes | `true` if segment has a verified step-free ramp or flush level pavement. |
| `hasLift` | boolean | Yes | `true` if segment uses a verified lift. |
| `accessibilityVerified` | boolean | Yes | `true` only after on-campus accessibility verification (FR-043, FR-044). |
| `verificationStatus` | `"verified"` \| `"pending"` | Yes | Field verification status. |
