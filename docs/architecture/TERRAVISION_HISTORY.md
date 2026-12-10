# TerraVision — Persistent Analysis History

## Purpose

Completed NDVI previews are saved as project-owned analysis records so users can revisit prior results without repeating satellite processing.

## Data model

The `SatelliteAnalysis` collection stores:

- Owner, project and saved-region references.
- Region name snapshot, STAC scene ID, acquisition date, collection, platform and cloud cover.
- Catalog name, approved source asset keys and asset host (not raw remote URLs).
- Index formula, processor version, SCL mask class list and class-threshold note.
- Minimum, maximum, mean, median, valid-pixel counts, quality-masked count, valid percentage, raster dimensions and CRS.
- NDVI class counts and percentages.
- Preview image coordinates, generated timestamp and a bounded Base64 PNG preview.

The preview is excluded from ordinary list queries and loaded only by the detail endpoint. The model caps its encoded preview field at 4,000,000 characters to keep records below MongoDB's document-size limit with room for metadata. Full-resolution GeoTIFF output is not persisted in this milestone.

## API

All routes are under the authenticated projects router.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/projects/:projectId/satellite/ndvi` | Run NDVI and persist a completed analysis |
| GET | `/projects/:projectId/satellite/analyses?regionId=:regionId&limit=20` | List recent analysis summaries |
| GET | `/projects/:projectId/satellite/analyses/:analysisId` | Retrieve one saved analysis including its preview |

List results are newest-first and capped at 50. The list omits the preview image. Detail access is scoped to both the authenticated owner and project.

## Lifecycle and data isolation

- Every analysis is written with the authenticated owner, verified project and verified saved region.
- Project deletion removes its satellite analysis records.
- Region deletion removes analyses associated with that region.
- Remote source URLs are not stored; provenance records the catalog, asset keys and approved host.
- The preview is stored in MongoDB as a bounded Base64 string. This is appropriate for this small preview milestone, not for full-resolution raster archives.

## Frontend

GeoExplorer loads history when a project and saved region are selected. A successful NDVI run refreshes the list. Selecting **Load result** retrieves the stored preview and statistics and reuses the existing map overlay and classification panel.

## Remaining work

- Replace database-embedded previews with object storage when output sizes grow.
- Persist full-resolution Cloud Optimized GeoTIFFs and their checksums.
- Add pagination/cursors for long histories.
- Add retention controls and audit events.
- Add automated tests for ownership isolation, cascade deletion, malformed processor output and history retrieval.
- Add date-to-date comparisons and change-detection products in a later phase.

## Verification status

Source changes are committed to GitHub. Database migrations/index creation, live API calls, image retrieval and browser rendering still require verification in a configured local or deployed environment.
