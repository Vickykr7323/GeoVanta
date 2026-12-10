# TerraVision Raster Processing — NDVI Preview

## Milestone scope

The private Python AI Engine exposes an authenticated NDVI preview processor, orchestrated by the authenticated Express API and surfaced in GeoExplorer. Express retrieves approved red and near-infrared (NIR) COG assets from the fixed Sentinel-2 catalog, then sends them with the saved region geometry to the private processor. The processor clips both bands to the region, verifies alignment, calculates NDVI and returns summary statistics and a small PNG preview.

## Processing flow

1. Express authenticates the user and verifies ownership of the project and saved region.
2. Express retrieves the selected STAC item from the fixed Earth Search catalog.
3. Express resolves the collection's approved red and NIR assets; clients must never supply asset URLs directly.
4. Express calls the private FastAPI service with the internal shared key.
5. Rasterio reads the remote COGs and clips them to the region.
6. NumPy calculates NDVI for valid pixels.
7. The API returns minimum, maximum, mean, median, valid-pixel count and a PNG preview.

## Python endpoint

`POST /analysis/ndvi/preview`

Header: `X-GeoVanta-Internal-Key`

Body fields: `red_url`, `nir_url`, and GeoJSON `geometry`.

The service restricts URLs to HTTPS on the approved Sentinel COG host, requires valid WGS84 Polygon/MultiPolygon geometry, caps geometry area and output pixels, and applies a GDAL remote-read timeout.

## Formula

`NDVI = (NIR - Red) / (NIR + Red)`

Zero/near-zero denominators, masked pixels and non-finite values are excluded from summary statistics.

## Limitations and next work

- The Express endpoint and GeoExplorer action are integrated; the live end-to-end workflow still requires local configuration and runtime verification.
- Cloud/shadow masking is not included.
- Red/NIR grid mismatch currently returns a validation error rather than silently resampling.
- Provider-specific reflectance offsets and scaling must be checked against the actual STAC asset metadata and processing baseline.
- Results are returned as a preview and statistics; no persistent GeoTIFF, object storage or processing-job record is created yet.
- A production deployment must keep FastAPI private and rotate the internal shared secret.
