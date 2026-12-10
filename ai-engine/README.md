# GeoVanta AI Engine

Private geospatial processing service built with FastAPI, Rasterio, NumPy and Shapely.

## Run locally

Use Python 3.11 or 3.12 in a virtual environment.

```bash
python -m venv .venv
# Windows
.venv\\Scripts\\activate
# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt
```

Configure a long random internal key in the environment before starting the service:

```bash
# Windows PowerShell
$env:GEOVANTA_INTERNAL_API_KEY="replace-with-a-long-random-secret"
# macOS/Linux
export GEOVANTA_INTERNAL_API_KEY="replace-with-a-long-random-secret"

uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check: `GET http://127.0.0.1:8000/health`.

## NDVI preview endpoint

`POST /analysis/ndvi/preview`

Required header: `X-GeoVanta-Internal-Key`.

Request body:

```json
{
  "red_url": "https://sentinel-cogs.s3.us-west-2.amazonaws.com/approved-scene/red.tif",
  "nir_url": "https://sentinel-cogs.s3.us-west-2.amazonaws.com/approved-scene/nir.tif",
  "geometry": {
    "type": "Polygon",
    "coordinates": [[[85.10, 25.58], [85.12, 25.58], [85.12, 25.60], [85.10, 25.60], [85.10, 25.58]]]
  }
}
```

The endpoint validates the internal key, restricts raster URLs to the configured public Sentinel COG host, validates WGS84 polygon geometry, clips both bands to the region, checks band alignment, calculates NDVI and returns summary statistics plus a small PNG preview encoded as base64.

## Security and processing limits

- Do not expose this service directly to the public internet. Only the authenticated Express API should call it over a private network.
- Keep `GEOVANTA_INTERNAL_API_KEY` private and use the same value in the Express server environment.
- Only HTTPS assets from `sentinel-cogs.s3.us-west-2.amazonaws.com` are accepted. If the catalog provider changes asset hosts, review and explicitly update the allowlist.
- Region area is capped at 4 square degrees and output at 4 million pixels.
- Remote reads have a 20-second GDAL timeout and one retry.
- No arbitrary file paths, user-selected URLs, or local file URLs are accepted.
- Cloud/shadow masking, resampling, persistent GeoTIFF outputs, job queues and automated integration tests are not included yet.

## Scientific limitations

NDVI is computed as `(NIR - Red) / (NIR + Red)`. The service uses scale/offset metadata exposed by Rasterio when present. Sentinel-2 processing-baseline offsets and provider-specific asset conventions must be validated against the actual STAC item and asset metadata before treating results as production-grade. Cloud and shadow pixels can bias the statistics because quality masking is not yet implemented.
