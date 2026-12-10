# GeoVanta

**Understand Places. Predict Risks. Transform Decisions.**

GeoVanta is an AI-assisted geospatial intelligence platform for exploring geographic data, analyzing environmental indicators, and monitoring change over time.

> GeoVanta is a decision-support system. Outputs are estimates, not official warnings or substitutes for qualified emergency, engineering, or planning advice.

## Product modules

1. **GeoExplorer** — interactive maps, place search, polygon drawing, saved regions and spatial queries.
2. **TerraVision AI** — Sentinel-2 scene discovery, SCL-masked NDVI previews, saved analysis history and area-level multi-date trends.
3. **GeoRisk AI** — planned configurable environmental-risk assessments.
4. **GeoMind** — planned natural-language questions grounded in selected regions and datasets.
5. **Infrastructure Intelligence** — planned infrastructure asset mapping and inspection workflows.
6. **GeoMonitor** — planned indicator monitoring and region comparisons.
7. **GeoReports** — planned sourced assessments and exportable reports.

## Architecture

- `client/` — React + Vite + MapLibre frontend.
- `server/` — Node.js + Express + MongoDB API.
- `ai-engine/` — Python + FastAPI raster-processing service.
- `docs/` — architecture, API and deployment documentation.
- `render.yaml` — Render Blueprint for the three application services.

## Quick start

```bash
git clone https://github.com/Vickykr7323/GeoVanta.git
cd GeoVanta
```

See [Project Setup](docs/architecture/PROJECT_SETUP.md), [Core API](docs/api/CORE_API.md), and [Render Deployment](docs/deployment/RENDER.md).

## Current implemented scope

- Authenticated projects and saved GeoJSON regions.
- Spatial queries and Turf.js geometry measurements.
- Sentinel-2 STAC scene discovery.
- SCL-masked NDVI preview processing.
- Persistent NDVI summary statistics, provenance and preview history.
- Multi-date **area-level mean-NDVI trend** from saved analysis records.

Pixel-level change maps are not implemented yet because full numeric NDVI rasters are not currently persisted. The area-level trend must not be interpreted as a pixel-level vegetation gain/loss map.

## Secrets

Never commit API keys, database credentials, access tokens or real user datasets. Use local environment files and deployment secret managers.
