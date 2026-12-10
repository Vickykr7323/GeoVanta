# TerraVision Raster Processing — NDVI Preview

## Milestone scope

The private Python AI Engine exposes an authenticated NDVI preview processor, orchestrated by the authenticated Express API and surfaced in GeoExplorer. Express retrieves approved red and near-infrared (NIR) COG assets from the fixed Sentinel-2 catalog, then sends them with the saved region geometry to the private processor. The processor clips red, NIR and SCL assets to the region, aligns SCL to the red-band grid, masks low-quality pixels, verifies red/NIR alignment, calculates NDVI and returns summary statistics, indicative classes and a georeferenced PNG preview.

## Processing flow

1. Express authenticates the user and verifies ownership of the project and saved region.
2. Express retrieves the selected STAC item from the fixed Earth Search catalog.
3. Express resolves the collection's approved red, NIR and SCL assets; clients must never supply asset URLs directly.
4. Express calls the private FastAPI service with the internal shared key and the STAC raster-band scale/offset metadata when available.
5. Rasterio reads the remote COGs and clips them to the region.
6. SCL classes 0, 1, 2, 3, 7, 8, 9, 10 and 11 are excluded from the valid-pixel mask; water class 6 remains measurable.
7. NumPy calculates NDVI for valid pixels and summarizes indicative ranges: negative, 0–0.2, 0.2–0.4, 0.4–0.6 and above 0.6.
8. The API returns minimum, maximum, mean, median, valid-pixel count, SCL-masked count, class percentages, preview coordinates and a PNG preview. GeoExplorer displays the preview as a MapLibre image overlay.

## Python endpoint

`POST /analysis/ndvi/preview`

Header: `X-GeoVanta-Internal-Key`

Body fields: `red_url`, `nir_url`, `scl_url`, optional `red_scale`, `red_offset`, `nir_scale`, `nir_offset`, and GeoJSON `geometry`.

The service restricts URLs to HTTPS on the approved Sentinel COG host, requires valid WGS84 Polygon/MultiPolygon geometry, caps geometry area and output pixels, and applies a GDAL remote-read timeout.

## Formula

`NDVI = (NIR - Red) / (NIR + Red)`

Zero/near-zero denominators, masked pixels and non-finite values are excluded from summary statistics.

## Limitations and next work

- The authenticated Express endpoint, persistent analysis record, history/detail APIs and GeoExplorer history panel are integrated; the live end-to-end workflow still requires local configuration and runtime verification.
- SCL masking is included, but the SCL algorithm can misclassify pixels and does not remove every atmospheric or adjacency effect.
- Red/NIR grid mismatch currently returns a validation error rather than silently resampling.
- Reflectance scale and offset are read from the STAC `raster:bands` fields when available; the Earth Search collection documentation explains that processing baseline changes can require offsets and that asset metadata indicates whether an offset has already been applied.
- Completed preview statistics, class percentages, provenance and a bounded Base64 PNG are persisted in the project-scoped SatelliteAnalysis collection. Full-resolution GeoTIFF/object-storage output and processing-job queues are not included yet.
- NDVI class thresholds are indicative display ranges, not universal ecological cut-offs.
- A production deployment must keep FastAPI private and rotate the internal shared secret.
