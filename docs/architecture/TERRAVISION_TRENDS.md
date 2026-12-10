# TerraVision — Multi-date NDVI trend (Phase 7E)

## Scope

This milestone adds an area-level time-series summary to GeoExplorer. It compares the saved mean NDVI statistic from distinct Sentinel-2 acquisition dates for the currently selected saved region.

## Calculation

1. Read the most recent saved NDVI analysis records already returned by the project-scoped history endpoint.
2. Keep records with a valid acquisition date and numeric mean NDVI.
3. Keep one saved analysis per acquisition date.
4. Sort dates from earliest to latest.
5. Calculate the difference between the earliest and latest saved mean NDVI:
   `latest mean NDVI - earliest mean NDVI`.
6. Display the values as a chronological bar series and report the absolute NDVI-point difference.

The UI labels the output as higher mean NDVI, lower mean NDVI or little net change using a descriptive threshold of ±0.05. This is a display interpretation, not a statistical significance test.

## Scientific interpretation and limitations

- This is an **area-level summary trend**, not a pixel-level change-detection map.
- It does not calculate NDVI raster differences, vegetation gain/loss masks, or affected area.
- Different acquisition dates may have different valid-pixel coverage, atmospheric conditions, phenology, sun angles and residual cloud/shadow errors.
- Users should inspect valid-pixel percentages, dates, quality metadata and the saved previews before interpreting the trend.
- The history endpoint is capped at 50 records and the UI requests 20 records. The trend therefore describes the available recent saved analyses, not necessarily the complete historical record.

## Next scientific milestone

True spatial change detection requires persisted numeric NDVI rasters, not the colour-rendered PNG previews. The next raster milestone should store aligned, georeferenced NDVI outputs in object storage with CRS, affine transform, resolution, nodata mask, algorithm version and checksums. A later workflow can then validate grid alignment, compute `NDVI_date2 - NDVI_date1`, apply an explicitly documented noise threshold, and calculate area using a suitable projected CRS.
