import base64
import hmac
import io
import os
from datetime import datetime, timezone
from urllib.parse import urlparse

import numpy as np
import rasterio
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel, Field
from rasterio.errors import WindowError
from rasterio.features import geometry_window
from rasterio.mask import mask
from rasterio.warp import transform_geom
from shapely.geometry import shape
from shapely.validation import explain_validity

app = FastAPI(
    title="GeoVanta AI Engine",
    description="Private geospatial processing and machine-learning service.",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)

# Only the public Sentinel-2 COG origin used by the configured Earth Search
# collection is accepted. Never let a caller turn this service into a URL fetcher.
ALLOWED_RASTER_HOSTS = {"sentinel-cogs.s3.us-west-2.amazonaws.com"}
MAX_PIXELS = 4_000_000
MAX_GEOMETRY_AREA_DEGREES = 4.0


class NdviPreviewRequest(BaseModel):
    red_url: str = Field(min_length=1, max_length=2048)
    nir_url: str = Field(min_length=1, max_length=2048)
    geometry: dict


def require_internal_key(x_geovanta_internal_key: str | None) -> None:
    expected = os.getenv("GEOVANTA_INTERNAL_API_KEY", "")
    if not expected:
        raise HTTPException(status_code=503, detail="Internal processing key is not configured.")
    if not x_geovanta_internal_key or not hmac.compare_digest(
        x_geovanta_internal_key, expected
    ):
        raise HTTPException(status_code=401, detail="Unauthorized processing request.")


def validate_raster_url(value: str) -> str:
    parsed = urlparse(value)
    if (
        parsed.scheme != "https"
        or parsed.hostname not in ALLOWED_RASTER_HOSTS
        or parsed.username
        or parsed.password
        or parsed.port not in (None, 443)
    ):
        raise HTTPException(status_code=400, detail="Raster asset URL is not from an approved HTTPS source.")
    return value


def validate_geometry(geometry: dict) -> dict:
    if not isinstance(geometry, dict) or geometry.get("type") not in {"Polygon", "MultiPolygon"}:
        raise HTTPException(status_code=400, detail="A GeoJSON Polygon or MultiPolygon is required.")
    try:
        geom = shape(geometry)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid GeoJSON geometry.") from exc
    if geom.is_empty or not geom.is_valid:
        raise HTTPException(status_code=400, detail=f"Invalid polygon geometry: {explain_validity(geom)}")
    if geom.bounds[0] < -180 or geom.bounds[2] > 180 or geom.bounds[1] < -90 or geom.bounds[3] > 90:
        raise HTTPException(status_code=400, detail="Geometry must use WGS84 longitude/latitude coordinates.")
    if geom.area <= 0 or geom.area > MAX_GEOMETRY_AREA_DEGREES:
        raise HTTPException(status_code=400, detail="Region is empty or exceeds the preview area limit.")
    return geometry


def open_remote_band(url: str):
    # Rasterio/GDAL uses HTTP range reads for tiled remote GeoTIFFs/COGs.
    env = rasterio.Env(
        GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
        CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif,.TIF,.tiff,.TIFF",
        GDAL_HTTP_TIMEOUT="20",
        GDAL_HTTP_MAX_RETRY="1",
        VSI_CACHE="TRUE",
        VSI_CACHE_SIZE="67108864",
    )
    env.__enter__()
    try:
        dataset = rasterio.open(url)
        return env, dataset
    except Exception:
        env.__exit__(None, None, None)
        raise


def read_clipped_band(url: str, geometry: dict):
    env, dataset = open_remote_band(url)
    try:
        if dataset.crs is None:
            raise HTTPException(status_code=422, detail="Raster asset has no coordinate reference system.")
        projected_geometry = transform_geom("EPSG:4326", dataset.crs, geometry, precision=6)
        # Estimate the crop window before reading pixels to enforce the memory cap early.
        try:
            window = geometry_window(dataset, [projected_geometry]).round_offsets().round_lengths()
        except WindowError as exc:
            raise HTTPException(status_code=422, detail="The selected region does not overlap this raster asset.") from exc
        if window.width <= 0 or window.height <= 0:
            raise HTTPException(status_code=422, detail="The selected region does not overlap this raster asset.")
        if window.width * window.height > MAX_PIXELS:
            raise HTTPException(status_code=413, detail="Selected region is too large for an interactive preview.")
        data, transform = mask(dataset, [projected_geometry], crop=True, filled=False, indexes=1)
        values = np.asarray(data, dtype=np.float32)
        scale = float(dataset.scales[0]) if dataset.scales else 1.0
        offset = float(dataset.offsets[0]) if dataset.offsets else 0.0
        values = values * scale + offset
        return values, np.ma.getmaskarray(data), dataset.nodata, transform, dataset.crs.to_string()
    finally:
        dataset.close()
        env.__exit__(None, None, None)


def make_preview(ndvi: np.ndarray, valid: np.ndarray) -> str:
    # Compact visual preview only; numerical outputs remain the source of truth.
    clipped = np.clip((ndvi + 1.0) / 2.0, 0.0, 1.0)
    red = np.clip(255 * (1.0 - clipped), 0, 255)
    green = np.clip(255 * clipped, 0, 255)
    blue = np.full_like(red, 40)
    rgba = np.stack([red, green, blue, np.where(valid, 255, 0)], axis=-1).astype(np.uint8)
    image = Image.fromarray(rgba, mode="RGBA")
    image.thumbnail((512, 512))
    output = io.BytesIO()
    image.save(output, format="PNG", optimize=True)
    return base64.b64encode(output.getvalue()).decode("ascii")


@app.get("/")
async def root():
    return {"service": "geovanta-ai-engine", "status": "ok", "message": "GeoVanta AI Engine is running."}


@app.get("/health")
async def health():
    return {
        "success": True,
        "service": "geovanta-ai-engine",
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/analysis/ndvi/preview")
async def ndvi_preview(
    payload: NdviPreviewRequest,
    x_geovanta_internal_key: str | None = Header(default=None),
):
    require_internal_key(x_geovanta_internal_key)
    red_url = validate_raster_url(payload.red_url)
    nir_url = validate_raster_url(payload.nir_url)
    geometry = validate_geometry(payload.geometry)

    try:
        red, red_mask, _, red_transform, red_crs = read_clipped_band(red_url, geometry)
        nir, nir_mask, _, nir_transform, nir_crs = read_clipped_band(nir_url, geometry)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Unable to read the selected satellite raster assets.") from exc

    if red.shape != nir.shape or red_transform != nir_transform or red_crs != nir_crs:
        raise HTTPException(status_code=422, detail="Red and NIR assets are not aligned. A resampling workflow is required.")

    denominator = nir + red
    valid = ~(red_mask | nir_mask) & np.isfinite(red) & np.isfinite(nir) & (np.abs(denominator) > 1e-8)
    if not np.any(valid):
        raise HTTPException(status_code=422, detail="No valid overlapping pixels were found inside this region.")

    ndvi = np.zeros(red.shape, dtype=np.float32)
    ndvi[valid] = (nir[valid] - red[valid]) / denominator[valid]
    ndvi = np.clip(ndvi, -1.0, 1.0)
    values = ndvi[valid]

    return {
        "success": True,
        "data": {
            "index": "NDVI",
            "formula": "(NIR - Red) / (NIR + Red)",
            "minimum": round(float(np.min(values)), 4),
            "maximum": round(float(np.max(values)), 4),
            "mean": round(float(np.mean(values)), 4),
            "median": round(float(np.median(values)), 4),
            "validPixelCount": int(values.size),
            "width": int(ndvi.shape[1]),
            "height": int(ndvi.shape[0]),
            "crs": red_crs,
            "previewPngBase64": make_preview(ndvi, valid),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "limitations": [
                "Preview is clipped to the supplied region and is not a downloadable analysis raster.",
                "Cloud and shadow masking is not included in this first processing milestone.",
                "Reflectance scale and offset use raster band metadata when available; provider-specific processing baselines must be verified.",
                "The result is an exploratory indicator, not a field measurement."
            ]
        }
    }
