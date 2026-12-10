# GeoVanta Spatial Intelligence Engine

## Purpose

The spatial engine converts stored GeoJSON regions and observation points into queryable spatial information.

## Architecture

- Express routes are protected by the existing JWT authentication middleware.
- Spatial controllers verify that the requested project belongs to the authenticated user.
- Region-based operations verify that the selected region belongs to the same project and owner.
- MongoDB performs indexed spatial filtering.
- Turf.js calculates polygon area and great-circle point distance.
- React GeoExplorer exposes boundary-based observation, intersection and area-analysis actions.

## Implemented operations

### Observations inside polygon

MongoDB query: `location: { $geoWithin: { $geometry: region.geometry } }`

Only Polygon and MultiPolygon saved regions are accepted. Results are constrained to the current project and owner.

### Intersecting regions

MongoDB query: `geometry: { $geoIntersects: { $geometry: region.geometry } }`

The selected region is excluded from its own intersection result.

### Nearest observations

MongoDB aggregation begins with `$geoNear` using the observation location 2dsphere index. Distance is returned in meters. Search radius is capped at 100 km and result count at 100.

### Area measurement

Turf.js area returns square meters, converted to square kilometers and hectares. This is an analytical spherical estimate, not a legal or cadastral survey.

### Point-to-point distance

Turf.js great-circle distance returns meters and kilometers from two [longitude, latitude] points.

## Coordinate convention

All GeoJSON and point inputs use WGS84 longitude-first order: [longitude, latitude]. MongoDB 2dsphere distance values use meters.

## Security model

- Authentication is required at the projects router.
- Project ownership is verified before every analysis.
- Region ownership and project association are verified before region-based queries.
- Client-supplied owner identifiers are never trusted.
- Measurement endpoints also verify project ownership even though calculations are based on supplied geometry or coordinates.

## Frontend

GeoExplorer provides a saved-region selector and actions to:
- Find observations inside the selected polygon.
- Find other regions intersecting the selected polygon.
- Calculate selected polygon area.

## Limitations and next improvements

- Add automated tests against a disposable MongoDB instance.
- Validate polygon topology (self-intersections, holes and ring winding) before measurement and persistence.
- Add pagination/cursors for high-volume observations.
- Add point-in-polygon and bounding-box query tools.
- Add distance units and configurable nearest-neighbor radius in the UI.
- Add spatial query result highlighting on the map.
- Add query logging, performance monitoring and production rate limits.
- Area and distance calculations are estimates and should not replace authoritative surveying.
