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
from rasterio.warp import Resampling, reproject, transform_bounds, transform_geom
from rasterio.transform import array_bounds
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


@app.get("/health")
def health():
    return {"service": "geovanta-ai-engine", "status": "ok"}


class NdviPreviewRequest(BaseModel):
    red_url: str = Field(min_length=1, max_length=2048)
    nir_url: str = Field(min_length=1, max_length=2048)
    scl_url: str = Field(min_length=1, max_length=2048)
    red_scale: float | None = None
    red_offset: float | None = None
    nir_scale: float | None = None
    nir_offset: float | None = None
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


def read_clipped_band(url: str, geometry: dict, scale_override=None, offset_override=None):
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
        metadata_scale = float(dataset.scales[0]) if dataset.scales else 1.0
        metadata_offset = float(dataset.offsets[0]) if dataset.offsets else 0.0
        scale = scale_override if scale_override is not None else metadata_scale
        offset = offset_override if offset_override is not None else metadata_offset
        if not np.isfinite(scale) or not np.isfinite(offset):
            raise HTTPException(status_code=422, detail="Band reflectance scale/offset metadata is invalid.")
        values = values * float(scale) + float(offset)
        return values, np.ma.getmaskarray(data), dataset.nodata, transform, dataset.crs.to_string()
    finally:
        dataset.close()
        env.__exit__(None, None, None)



def read_scl_on_grid(url: str, geometry: dict, target_shape, target_transform, target_crs):
    env, dataset = open_remote_band(url)
    try:
        if dataset.crs is None:
            raise HTTPException(status_code=422, detail="SCL asset has no coordinate reference system.")
        projected_geometry = transform_geom("EPSG:4326", dataset.crs, geometry, precision=6)
        try:
            window = geometry_window(dataset, [projected_geometry]).round_offsets().round_lengths()
        except WindowError as exc:
            raise HTTPException(status_code=422, detail="The selected region does not overlap the SCL asset.") from exc
        if window.width <= 0 or window.height <= 0 or window.width * window.height > MAX_PIXELS:
            raise HTTPException(status_code=413, detail="SCL crop is empty or too large for an interactive preview.")
        clipped, scl_transform = mask(dataset, [projected_geometry], crop=True, filled=True, indexes=1)
        destination = np.zeros(target_shape, dtype=np.uint8)
        reproject(
            source=np.asarray(clipped, dtype=np.uint8),
            destination=destination,
            src_transform=scl_transform,
            src_crs=dataset.crs,
            src_nodata=dataset.nodata,
            dst_transform=target_transform,
            dst_crs=target_crs,
            dst_nodata=0,
            resampling=Resampling.nearest,
        )
        return destination
    finally:
        dataset.close()
        env.__exit__(None, None, None)


def classify_ndvi(values: np.ndarray):
    # Indicative display ranges; ecological thresholds vary by region and season.
    ranges = [
        ("water_or_negative", "Water / negative", -1.0, 0.0, "#2864a5"),
        ("very_low", "Very low / bare", 0.0, 0.2, "#c7b58b"),
        ("sparse", "Sparse vegetation", 0.2, 0.4, "#d8df72"),
        ("moderate", "Moderate vegetation", 0.4, 0.6, "#83c95b"),
        ("dense", "Dense vegetation", 0.6, 1.000001, "#238443"),
    ]
    total = max(int(values.size), 1)
    result = []
    for key, label, lower, upper, color in ranges:
        count = int(np.count_nonzero((values >= lower) & (values < upper)))
        result.append({
            "key": key, "label": label, "minimum": lower,
            "maximum": 1.0 if upper > 1 else upper,
            "pixelCount": count, "percentage": round(count * 100.0 / total, 2),
            "color": color,
        })
    return result


def make_preview(ndvi: np.ndarray, valid: np.ndarray) -> str:
    rgba = np.zeros((*ndvi.shape, 4), dtype=np.uint8)
    palette = [
        (-1.0, 0.0, (40, 100, 165)),
        (0.0, 0.2, (199, 181, 139)),
        (0.2, 0.4, (216, 223, 114)),
        (0.4, 0.6, (131, 201, 91)),
        (0.6, 1.000001, (35, 132, 67)),
    ]
    for lower, upper, color in palette:
        selected = valid & (ndvi >= lower) & (ndvi < upper)
        rgba[selected, :3] = color
        rgba[selected, 3] = 255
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
    scl_url = validate_raster_url(payload.scl_url)
    geometry = validate_geometry(payload.geometry)

    try:
        red, red_mask, _, red_transform, red_crs = read_clipped_band(
            red_url, geometry, payload.red_scale, payload.red_offset
        )
        nir, nir_mask, _, nir_transform, nir_crs = read_clipped_band(
            nir_url, geometry, payload.nir_scale, payload.nir_offset
        )
        scl = read_scl_on_grid(scl_url, geometry, red.shape, red_transform, red_crs)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Unable to read the selected Sentinel-2 raster assets.") from exc

    if red.shape != nir.shape or red_transform != nir_transform or red_crs != nir_crs:
        raise HTTPException(status_code=422, detail="Red and NIR assets are not aligned. A resampling workflow is required.")

    denominator = nir + red
    # SCL: no-data, defective, dark/shadow, unclassified, cloud and snow classes.
    masked_scl_classes = np.isin(scl, [0, 1, 2, 3, 7, 8, 9, 10, 11])
    valid = (
        ~(red_mask | nir_mask)
        & ~masked_scl_classes
        & np.isfinite(red)
        & np.isfinite(nir)
        & (np.abs(denominator) > 1e-8)
    )
    if not np.any(valid):
        raise HTTPException(status_code=422, detail="No valid cloud-free overlapping pixels were found inside this region.")

    ndvi = np.zeros(red.shape, dtype=np.float32)
    ndvi[valid] = (nir[valid] - red[valid]) / denominator[valid]
    ndvi = np.clip(ndvi, -1.0, 1.0)
    values = ndvi[valid]
    class_summary = classify_ndvi(values)
    left, bottom, right, top = array_bounds(ndvi.shape[0], ndvi.shape[1], red_transform)
    west, south, east, north = transform_bounds(red_crs, "EPSG:4326", left, bottom, right, top, densify_pts=21)
    preview_coordinates = [[west, north], [east, north], [east, south], [west, south]]
    region_pixel_mask = ~(red_mask | nir_mask)
    region_pixel_count = int(np.count_nonzero(region_pixel_mask))
    cloud_masked_count = int(np.count_nonzero(masked_scl_classes & region_pixel_mask))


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
            "cloudAndQualityMaskedPixelCount": cloud_masked_count,
            "regionPixelCount": region_pixel_count,
            "validPixelPercentage": round(float(values.size * 100.0 / max(region_pixel_count, 1)), 2),
            "width": int(ndvi.shape[1]),
            "height": int(ndvi.shape[0]),
            "crs": red_crs,
            "previewCoordinates": preview_coordinates,
            "classification": class_summary,
            "classThresholdNote": "Display thresholds are indicative and should be interpreted in local ecological and seasonal context.",
            "previewPngBase64": make_preview(ndvi, valid),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "limitations": [
                "SCL masking excludes no-data, defective, dark/shadow, unclassified, cloud and snow classes; classification errors can remain.",
                "SCL is resampled to the red-band grid using nearest-neighbour interpolation.",
                "Reflectance scale and offset are taken from STAC raster:bands metadata when provided, otherwise raster metadata.",
                "The result is an exploratory indicator, not a field measurement or downloadable analysis raster."
            ]
        }
    }
