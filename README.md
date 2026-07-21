# Icons Hub

NestJS + React workspace that scrapes / proxies Flaticon and exposes a **consumer SVG Icon Catalog API** for SmartБотанik `admin-vue`.

## Apps

| App | Path | Dev |
|-----|------|-----|
| Backend | `apps/backend` | `npm run dev:backend` → `http://localhost:3001/api` |
| Frontend (local Flaticon UI) | `apps/frontend` | `npm run dev:frontend` → `http://localhost:5173` |

## Catalog API (consumer contract)

Base URL for admin: `http://localhost:3001/api/v1`  
(`VITE_SVG_ICON_CATALOG_URL=http://localhost:3001/api/v1`)

Contract source: `svg-icon-catalog-api.md` (Growing App packages/contracts).

### Search

```http
GET /api/v1/icons/search?q=tomato&offset=0&limit=24
```

- Empty / whitespace `q` → **400** `{ "message": "...", "code": "EMPTY_QUERY" }`
- Default `limit=24`, max `48`
- Success:

```json
{
  "items": [
    {
      "id": "mock_tomato_01",
      "title": "Tomato outline",
      "subtitle": "Vegetables / Free",
      "previewUrl": "data:image/svg+xml;utf8,...",
      "tags": ["tomato", "vegetable", "outline"],
      "mimeType": "image/svg+xml",
      "width": 24,
      "height": 24
    }
  ],
  "page": { "offset": 0, "limit": 24, "total": 1, "hasMore": false }
}
```

### Resolve download

```http
GET /api/v1/icons/{id}/download
```

```json
{
  "id": "mock_tomato_01",
  "title": "Tomato outline",
  "fileName": "tomato-outline.svg",
  "mimeType": "image/svg+xml",
  "downloadUrl": "http://localhost:3001/api/v1/icons/mock_tomato_01/file"
}
```

### SVG bytes

```http
GET /api/v1/icons/{id}/file
```

Returns `Content-Type: image/svg+xml` (under 256 KiB).

### Example curl

```bash
curl "http://localhost:3001/api/v1/icons/search?q=tomato&offset=0&limit=24"
curl "http://localhost:3001/api/v1/icons/mock_tomato_01/download"
curl "http://localhost:3001/api/v1/icons/mock_tomato_01/file" -o tomato.svg
```

OpenAPI: [`apps/backend/openapi-catalog.yaml`](apps/backend/openapi-catalog.yaml)

## Providers

| `CATALOG_PROVIDER` | Behavior |
|--------------------|----------|
| `scrape` (default without API key) | **Puppeteer** loads Flaticon search HTML → Cheerio parse |
| `flaticon` | Official Flaticon API v3 via `FLATICON_API_KEY` |
| `mock` | In-memory SVG fixtures for offline admin integration |

Puppeteer config: `PUPPETEER_EXECUTABLE_PATH`, `PUPPETEER_HEADLESS`, `PUPPETEER_TIMEOUT_MS`.  
Probe script: `npm run probe:flaticon --workspace=apps/backend`

Optional `FLATICON_REFRESH_TOKEN` (browser `FI_REFRESH_TOKEN` cookie) can resolve SVG via Flaticon’s editor endpoint when the API download path is unavailable.

When no native SVG source is available (typical for `CATALOG_PROVIDER=scrape` without API key/token), the catalog **falls back to PNG→SVG**: fetches the best Flaticon CDN PNG (default **512px**) and traces it locally with imagetracerjs.

## PNG → SVG tools

Standalone convert routes (for the next iteration / direct use):

```http
POST /api/v1/convert/png-to-svg
Content-Type: multipart/form-data
# field: file (PNG)

POST /api/v1/convert/png-to-svg/from-url
{ "url": "https://cdn-icons-png.flaticon.com/128/.../id.png", "iconId": "123" }

GET /api/v1/convert/icons/{id}/png-to-svg
```

Response: `image/svg+xml` bytes. Headers may include `X-Png-Cdn-Size` (e.g. `512`) and `X-Png-Source-Size`.

## Env

Copy `apps/backend/.env.example` → `apps/backend/.env`.

| Variable | Purpose |
|----------|---------|
| `PUBLIC_BASE_URL` | Host embedded in `downloadUrl` |
| `CORS_ORIGINS` | Includes admin Vite `:5175` |
| `FLATICON_API_KEY` | Official API |
| `CATALOG_PROVIDER` | `mock` \| `flaticon` \| `scrape` |
| `PNG_TO_SVG_ENABLED` | `true` (default) — local PNG→SVG fallback / convert tools |
| `PNG_TO_SVG_MAX_SIZE` | Peak Flaticon CDN size to try (default `512`) |
| `PNG_TO_SVG_CDN_SIZES` | Optional comma list, highest first (default `512,256,128,64`) |

Auth: not required yet (Bearer JWT TBD). CORS allows browser calls from listed origins.

## Legacy UI scrape routes

Still available for the local React UI:

- `GET /api/icons/search?word=...&page=1`
- `GET /api/icons/:id`
- `GET /api/icons/history` / `saved`

## Setup

```bash
npm install
cd apps/backend && npx prisma migrate dev && npx prisma generate
npm run dev:backend
# optional UI
npm run dev:frontend
```
