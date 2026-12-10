# GeoExplorer Architecture

GeoExplorer is the first interactive mapping workspace in the GeoVanta React client.

## Technology

- MapLibre GL JS renders the interactive map.
- OpenStreetMap raster tiles provide the default basemap.
- CARTO dark raster tiles provide an alternate visual style.
- OpenStreetMap Nominatim provides place search.
- The GeoVanta Express API stores project-scoped GeoJSON regions in MongoDB.

## User workflow

1. The authenticated client requests the user's projects.
2. The user selects a project or creates one.
3. The map starts centered on Patna as a sample development view.
4. The user activates polygon drawing and clicks at least three map points.
5. GeoExplorer closes the polygon ring and sends a GeoJSON Polygon to the API.
6. The API validates coordinate ranges and stores the region.
7. GeoExplorer reloads the project's saved regions and renders them as a map layer.

## Coordinate reference

GeoJSON coordinates use WGS84 longitude/latitude order: [longitude, latitude]. MapLibre's click event returns longitude and latitude, which are serialized in that order.

## External services and operational notes

- OpenStreetMap and CARTO tile services have their own usage policies and attribution requirements. Review their current terms and use an appropriate hosted tile provider before production-scale traffic.
- Nominatim is a community geocoding service with a usage policy and request limits. This implementation makes a user-triggered single-result lookup; production should use a compliant geocoding provider or a self-hosted service.
- No API key is embedded in the client.
- The map requires internet access to load external tiles and geocoding results.

## Current scope and limitations

Implemented: map navigation, zoom controls, metric scale, two basemap styles, place search, project selection/creation, polygon drawing, GeoJSON persistence and saved-region display.

Not yet implemented: editing/deleting existing geometry from the map, point/line drawing tools, spatial filtering, file import/export, raster rendering, offline maps, geocoding proxy/cache, and automated browser/API integration tests.
