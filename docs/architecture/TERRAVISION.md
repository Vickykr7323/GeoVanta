# TerraVision Satellite Discovery

## Scope

TerraVision provides authenticated Sentinel-2 Level-2A scene discovery and an NDVI preview workflow for saved GeoVanta polygons. The private Python AI Engine processes red, NIR and SCL COG assets, applies SCL quality masking, computes NDVI classes and returns a georeferenced preview for the MapLibre map. See TERRAVISION_NDVI.md.

## Data catalog

- Provider: Element84 Earth Search (public STAC API)
- Search endpoint: `https://earth-search.aws.element84.com/v1/search`
- Collection: `sentinel-2-l2a`
- Request: STAC Item Search POST
- Spatial filter: `intersects` using the saved region geometry
- Temporal filter: UTC date interval
- Cloud filter: `eo:cloud_cover` less than or equal to the requested percentage
- Result limit: maximum 20 scenes per request

Earth Search is a best-effort public service and does not provide a production availability guarantee. Review provider terms and operational constraints before relying on it in production.

## API

```
GET /api/v1/projects/:projectId/satellite/scenes
  ?regionId=:regionId
  &startDate=2026-01-01
  &endDate=2026-12-11
  &cloudCover=30
  &limit=10
```

The route is mounted below the authenticated projects router. The controller verifies that the project and saved region belong to the signed-in user.

### Validation and limits

- Project and region IDs must be valid MongoDB ObjectIds.
- Region must belong to the requested project and authenticated owner.
- Geometry must be Polygon or MultiPolygon.
- Dates must use YYYY-MM-DD format and start must not exceed end.
- Date window is limited to 366 days.
- Cloud cover must be between 0 and 100.
- Result limit is between 1 and 20.
- Upstream request timeout is 20 seconds.
- Catalog errors are returned as 502; timeout as 504.

## Response fields

Each scene returns its STAC item ID, collection, acquisition datetime, cloud cover, platform, instrument, processing level, geometry, bounding box, thumbnail when available, and asset metadata including links.

Asset links point to the catalog's referenced assets. This UI does not download them. Availability, access policies and licensing depend on the data provider and asset.

## Frontend workflow

1. Open GeoExplorer.
2. Select a project and saved polygon region.
3. Choose start and end dates.
4. Set maximum cloud cover.
5. Search scenes.
6. Inspect scene metadata and asset references.

## Security and reliability

- The browser never chooses the upstream STAC URL; the server uses a fixed catalog endpoint.
- Catalog searches are scoped to a project and region owned by the authenticated user.
- Query duration and result count are bounded.
- The endpoint does not accept arbitrary URLs, preventing user-controlled server-side fetch targets.

## Not yet implemented

- Full-resolution GeoTIFF export and object-storage persistence.
- Advanced cloud probability models, cloud-edge dilation and atmospheric-quality assessment beyond SCL classes.
- Time-series comparison and land-cover classification.
- Persistent scene records, processing jobs, retry queue and provenance audit trail.
- Automated tests and production rate limiting.
