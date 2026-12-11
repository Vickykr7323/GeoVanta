# GeoVanta deployment — Render

GeoVanta is a monorepo with three services:

- `geovanta-web`: React + Vite static frontend.
- `geovanta-api`: Node.js + Express API.
- `geovanta-ai`: private Python + FastAPI raster-processing service.

The root `render.yaml` defines the services in Singapore. The AI engine is a **private service** (not internet-facing); the API reaches it through Render's private network. The browser calls only the Express API. The API's allowed CORS origin is populated from the static site's Render URL, and the frontend's API hostname is populated from the API service. Automatic deployments are gated on passing GitHub Actions checks. The static site includes an SPA fallback rewrite and baseline browser security headers.

## Required external dependency

The application uses MongoDB, not Render Postgres. Create a MongoDB Atlas database and database user before deploying. Configure Atlas network access according to its current guidance and the deployment environment; avoid leaving unrestricted access enabled longer than necessary.

## Deployment sequence

1. Push the `main` branch of `Vickykr7323/GeoVanta` to GitHub.
2. In Render, create a Blueprint from this repository and select the root `render.yaml`.
3. When prompted, provide `MONGODB_URI` for `geovanta-api` through the Render Dashboard. Do not commit it or share it in chat. URL-encode special characters in the database user's credentials.
4. Review the generated `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `GEOVANTA_INTERNAL_API_KEY`. Render generates these values; they must remain private and must never be exposed through a `VITE_*` variable.
5. Review the service plans and estimated charges before confirming resource creation. The API uses the smallest paid web plan in this Blueprint; the private raster-processing service is configured with 1 CPU / 2 GB RAM. Static hosting does not use a compute plan.
6. Deploy the Blueprint and wait for all services to finish building. Subsequent commits deploy only after the configured CI checks pass.

## Runtime wiring

- `CLIENT_ORIGIN` references the static site's `RENDER_EXTERNAL_URL`.
- `VITE_API_HOST` references the API's `RENDER_EXTERNAL_HOSTNAME`.
- The static-site rewrite serves `index.html` for client-side routes; security headers are applied at the CDN edge, and hashed Vite assets receive long-lived immutable caching.
- `AI_ENGINE_URL` references the private AI service's `hostport`; the API normalizes it to an internal HTTP URL.
- `GEOVANTA_INTERNAL_API_KEY` is shared only by the API and AI services through the Render environment group.
- The AI service is private, so its health route is not publicly accessible. The API's health endpoint is the public readiness check and reports HTTP 503 until MongoDB is connected.

## Post-deploy verification

1. Open `https://<geovanta-api-host>/api/v1/health`. Expect HTTP 200 and JSON with `success: true` and `database: "connected"`.
2. Open the frontend URL and register a test account.
3. Sign in, create a project, draw and save a polygon region.
4. Search for Sentinel-2 scenes for a supported date range.
5. Run NDVI on a suitable scene and confirm that the result appears in saved analysis history.
6. Confirm the browser network panel shows requests going to the deployed API, not `localhost`.

## Operational and scientific limitations

- MongoDB Atlas is external; the Blueprint does not create a MongoDB database.
- Raster processing uses remote Sentinel-2 cloud-optimized GeoTIFF assets and has an interactive pixel cap. Large regions may need to be subdivided.
- NDVI class thresholds are indicative, not universal ecological cut-offs.
- Multi-date trend currently compares area-level summary means. It is not pixel-level change detection.
- The deployment configuration is prepared, but a successful live deploy, real database connection, end-to-end raster run, security review, load test, and production acceptance test must still be verified in the deployed environment.

## Local commands

Frontend:
```bash
cd client
npm install
npm run build
```

API:
```bash
cd server
npm install
npm start
```

AI engine:
```bash
cd ai-engine
python -m pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
