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

File uploads and raster processing, spatial search endpoints, team workspaces, organization membership, object-level sharing, API keys, AI inference, Swagger/OpenAPI generation, and automated integration tests remain future milestones.
