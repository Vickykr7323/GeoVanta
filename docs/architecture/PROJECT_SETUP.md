# GeoVanta — Project Setup

## System boundaries

- **React client:** map exploration, project workspaces, risk visualizations, reports and organization settings. It must not contain privileged credentials.
- **Express API:** identity, authorization, organizations, projects, dataset metadata, observations, assessments, audit records and service orchestration.
- **Python AI service:** raster/vector processing, feature engineering, model inference, image analysis and model metadata. Keep it private; browsers must not call it directly.

## Request flow

1. A user signs in through the client.
2. The client sends an authenticated request to Express.
3. Express validates identity, organization membership, permissions and request data.
4. Express retrieves authorized data and invokes the private AI service when required.
5. The AI service validates inputs and executes a versioned workflow.
6. Express persists the assessment and audit metadata.
7. The client displays results with data sources, timestamps, model version and uncertainty.

## Geospatial data rules

- GeoJSON coordinates use longitude, latitude order (x, y) in WGS 84 unless a source explicitly declares another CRS.
- Validate geometry type, coordinate ranges, feature count and payload size.
- Reproject incoming data before spatial calculations when needed.
- Use MongoDB 2dsphere indexes for supported point, line and polygon queries.
- Store large raster files in object storage; retain metadata and references in MongoDB.
- Record source, acquisition time, processing time, resolution, license and quality notes.

## AI explainability

Every prediction should record input dataset identifiers and versions, area of interest, analysis period, model and preprocessing versions, output scale, uncertainty, known limitations, validation metrics and timestamp. Do not imply that model outputs are official warnings or guaranteed forecasts. Require human review for consequential planning and emergency decisions.

## Local development sequence

1. Install supported Node.js and Python versions.
2. Create service-specific environment files from examples.
3. Start MongoDB and Redis locally (container configuration will be added).
4. Install client and server dependencies.
5. Install Python requirements in a virtual environment.
6. Run each service independently and verify health endpoints.
7. Add automated tests before connecting external data providers.

## Secrets

Never commit real credentials. Keep local environment files untracked and use deployment secret managers in production.
