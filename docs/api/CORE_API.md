# GeoVanta Core API

Base URL: `http://localhost:5000/api/v1`

All project and geospatial-resource endpoints require an access token:

```
Authorization: Bearer <accessToken>
```

The token is returned by the authentication register/login/refresh endpoints. The refresh token remains in an HttpOnly cookie.

## Projects

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects | List the signed-in user's projects |
| POST | /projects | Create a project |
| GET | /projects/:projectId | Get project and resource counts |
| PATCH | /projects/:projectId | Update project fields |
| DELETE | /projects/:projectId | Delete project and its regions, datasets and observations |

Create project example:

```json
{
  "name": "Patna Urban Heat Study",
  "description": "Explore urban heat indicators and green cover.",
  "domain": "urban-planning",
  "tags": ["urban heat", "green cover"]
}
```

Supported domains: `environment`, `urban-planning`, `agriculture`, `infrastructure`, `disaster-risk`, `other`.

## GeoJSON regions

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:projectId/regions | List project regions |
| POST | /projects/:projectId/regions | Add a GeoJSON region |
| DELETE | /projects/:projectId/regions/:regionId | Delete a region |

Example region:

```json
{
  "name": "Study boundary",
  "description": "Example polygon for a project area.",
  "geometry": {
    "type": "Polygon",
    "coordinates": [[
      [85.10, 25.60],
      [85.20, 25.60],
      [85.20, 25.70],
      [85.10, 25.70],
      [85.10, 25.60]
    ]]
  },
  "source": "sample-data"
}
```

GeoJSON coordinate order is longitude, latitude. Coordinates are checked for valid ranges and polygon rings must be closed. Regions have a MongoDB 2dsphere index for later spatial queries.

## Dataset registry

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:projectId/datasets | List registered datasets |
| POST | /projects/:projectId/datasets | Register dataset metadata |

Example:

```json
{
  "name": "Sentinel-2 land cover sample",
  "format": "geotiff",
  "description": "Metadata record only; no raster file is uploaded.",
  "source": "Copernicus Data Space",
  "license": "Check source terms before reuse",
  "metadata": { "resolution": "10m" }
}
```

Supported formats: `geojson`, `csv`, `geotiff`, `shapefile`, `raster`, `other`. This registry stores metadata only; upload, object storage, scanning and processing are future work.

## Field observations

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:projectId/observations | List project observations |
| POST | /projects/:projectId/observations | Create a point observation |

Example:

```json
{
  "title": "Tree canopy field note",
  "category": "environment",
  "notes": "Example field observation.",
  "location": { "type": "Point", "coordinates": [85.1376, 25.5941] },
  "attributes": { "canopy": "present" }
}
```

Supported categories: `environment`, `infrastructure`, `land-use`, `hazard`, `other`. An optional `datasetId` must belong to the same project and owner.

## Security and data isolation

- Every project query is scoped to the authenticated user's ID.
- Region, dataset and observation access is scoped to both owner and project.
- Clients cannot set the owner field; the API derives it from the access token.
- Invalid GeoJSON coordinates are rejected before storage.
- List endpoints return bounded results. Projects support page/limit pagination; observations are currently capped at 500 per request.
- Deleting a project also deletes its associated region, dataset and observation records. This cascade is implemented as multiple database operations, not a transaction; production deployment should move it to a MongoDB transaction and add audit logging.

## Not yet implemented

Full-resolution raster uploads/exports, object storage, advanced spatial search, team workspaces, organization membership, object-level sharing, API keys, broader AI inference, Swagger/OpenAPI generation, and automated integration tests remain future milestones.


## Spatial analysis

All endpoints below are authenticated and scoped to the signed-in user's project.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:projectId/spatial/observations-in-region?regionId=:regionId | Find observations inside a saved polygon |
| GET | /projects/:projectId/spatial/intersecting-regions?regionId=:regionId | Find saved polygons that intersect a selected polygon |
| GET | /projects/:projectId/spatial/nearest-observations?lng=:lng&lat=:lat | Find nearest observations |
| POST | /projects/:projectId/spatial/measure-area | Calculate Polygon/MultiPolygon area |
| POST | /projects/:projectId/spatial/measure-distance | Calculate great-circle distance between two points |

### Observations inside a region

```http
GET /api/v1/projects/PROJECT_ID/spatial/observations-in-region?regionId=REGION_ID&limit=100
Authorization: Bearer <accessToken>
```

The region must be a Polygon or MultiPolygon. MongoDB applies `$geoWithin` to observation Point locations.

### Intersecting regions

```http
GET /api/v1/projects/PROJECT_ID/spatial/intersecting-regions?regionId=REGION_ID
Authorization: Bearer <accessToken>
```

Uses MongoDB `$geoIntersects` and returns other saved regions in the same project that intersect the selected polygon.

### Nearest observations

```http
GET /api/v1/projects/PROJECT_ID/spatial/nearest-observations?lng=85.1376&lat=25.5941&maxDistance=5000&limit=20
Authorization: Bearer <accessToken>
```

- `lng` and `lat` are WGS84 longitude/latitude.
- `maxDistance` is in meters and is capped at 100,000.
- `limit` is capped at 100.
- MongoDB `$geoNear` returns `distanceMeters` with each observation.

### Area measurement

```http
POST /api/v1/projects/PROJECT_ID/spatial/measure-area
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "geometry": {
    "type": "Polygon",
    "coordinates": [[
      [85.10, 25.60],
      [85.20, 25.60],
      [85.20, 25.70],
      [85.10, 25.70],
      [85.10, 25.60]
    ]]
  }
}
```

Returns square meters, square kilometers and hectares. Area is calculated using Turf.js. This is a spherical geospatial estimate; it is not a cadastral/legal survey.

### Point-to-point distance

```http
POST /api/v1/projects/PROJECT_ID/spatial/measure-distance
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "from": [85.1376, 25.5941],
  "to": [85.20, 25.65]
}
```

Returns meters and kilometers using Turf.js great-circle distance. The endpoint is project-authenticated to keep the analysis API within the workspace security boundary, although the calculation itself uses only the supplied coordinates.

### Spatial query notes

MongoDB geospatial queries depend on the `2dsphere` indexes on `GeoRegion.geometry` and `Observation.location`. Ensure indexes have been created in the active database before testing these endpoints.


## Satellite scene discovery

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:projectId/satellite/scenes | Search Sentinel-2 scenes intersecting a saved project region |

Example:

```http
GET /api/v1/projects/PROJECT_ID/satellite/scenes?regionId=REGION_ID&startDate=2026-01-01&endDate=2026-12-11&cloudCover=30&limit=10
Authorization: Bearer <accessToken>
```

The endpoint searches the Element84 Earth Search STAC catalog collection `sentinel-2-l2a`. It requires a project-owned Polygon or MultiPolygon region, a YYYY-MM-DD date interval no longer than 366 days, cloud cover from 0 to 100, and a result limit capped at 20. It returns scene metadata, optional previews and HTTPS asset references. It does not download or process imagery. See `docs/architecture/TERRAVISION.md` for the full workflow and limitations.


## Satellite NDVI preview

`POST /api/v1/projects/:projectId/satellite/ndvi`

Requires a bearer access token and a JSON body:

```json
{
  "regionId": "YOUR_SAVED_REGION_ID",
  "sceneId": "STAC_ITEM_ID"
}
```

The authenticated API verifies project and region ownership, retrieves the scene from the fixed Sentinel-2 L2A catalog, validates the red, NIR and SCL asset origins, and calls the private AI Engine. The browser never supplies raster asset URLs. The processor applies SCL quality masking and returns NDVI statistics, indicative class percentages, preview coordinates and a Base64 PNG preview. Successful results are saved as a project-scoped `SatelliteAnalysis` record and the response includes its `analysisId`.

Configure `AI_ENGINE_URL` and the same `GEOVANTA_INTERNAL_API_KEY` in the Express and Python service environments. Keep the Python service private. Results retain summary statistics, source/algorithm provenance and a small PNG preview; full-resolution GeoTIFF outputs are not yet stored.

## Persistent satellite analysis history

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:projectId/satellite/analyses?regionId=:regionId&limit=20 | List recent saved analyses for a project, optionally filtered by region |
| GET | /projects/:projectId/satellite/analyses/:analysisId | Retrieve a saved analysis including its preview |

Both endpoints require a bearer access token and verify the authenticated user's ownership of the project and analysis. History is sorted newest first and capped at 50 records per request. The list response omits the Base64 preview to keep responses small; the detail endpoint returns it for rendering. GeoExplorer also derives an area-level multi-date trend from up to 20 listed records for the selected region, using distinct acquisition dates and each scene's saved mean NDVI. The trend is a summary comparison only; it does not perform pixel-level raster subtraction or identify the locations of vegetation gain/loss.

Each record stores the project and region references, scene ID/date, catalog collection, cloud cover and platform metadata, source asset keys/host, algorithm version and SCL mask classes, NDVI summary statistics, class percentages, preview coordinates and generated preview. Deleting a project or region also deletes its associated satellite analysis records.
