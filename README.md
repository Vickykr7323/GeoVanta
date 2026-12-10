# GeoVanta

**Understand Places. Predict Risks. Transform Decisions.**

GeoVanta is an AI-powered geospatial intelligence platform for exploring geographical data, assessing environmental and infrastructure risks, monitoring change, and producing explainable decision-support reports.

> GeoVanta is a decision-support system. Model outputs are estimates, not guaranteed forecasts or substitutes for qualified emergency, engineering, or planning advice.

## Product modules

1. **GeoExplorer** — interactive maps, location search, GeoJSON import/export, geometry drawing and measurement.
2. **GeoRisk AI** — configurable flood-susceptibility, heat-risk and environmental-risk assessments.
3. **TerraVision AI** — satellite imagery ingestion, land-cover classification and image change analysis.
4. **GeoMind** — natural-language questions grounded in selected regions and available datasets.
5. **Infrastructure Intelligence** — map infrastructure assets, record field observations and prioritize inspections.
6. **GeoMonitor** — track indicators and compare regions and time periods.
7. **GeoReports** — generate sourced assessments, maps, charts and exportable reports.

## Architecture

- `client/` — React + Vite web application.
- `server/` — Node.js + Express API.
- `ai-engine/` — Python + FastAPI geospatial and machine-learning service.
- `shared/` — API contracts and shared schemas.
- `infrastructure/` — containers, deployment and monitoring.
- `docs/` — architecture, API, database and user documentation.

MongoDB GeoJSON and 2dsphere indexes will support application spatial queries. Large raster workloads and advanced spatial SQL may require a dedicated geospatial store such as PostGIS.

## Initial setup

```bash
git clone https://github.com/Vickykr7323/GeoVanta.git
cd GeoVanta
```

See [Project Setup](docs/architecture/PROJECT_SETUP.md) and the [Roadmap](docs/architecture/ROADMAP.md).

## Secrets

Never commit API keys, database credentials, access tokens or real user datasets. Copy `.env.example` files to local environment files and use deployment secret managers in production.

## Current milestone

Repository foundation and project architecture. Application scaffolding follows in Phase 1.
