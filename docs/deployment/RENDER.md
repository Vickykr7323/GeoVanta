# GeoVanta deployment — Render

This repository is a monorepo with three deployable services:

- `geovanta-web`: React + Vite static frontend.
- `geovanta-api`: Node.js + Express API.
- `geovanta-ai`: Python + FastAPI raster-processing service.

The root `render.yaml` defines all three services in the Singapore region. The API calls the AI service over Render's private network using its internal host:port and shared key. The browser only calls the Express API. The frontend uses the API service's public Render hostname; the API CORS origin is configured as the default static-site URL `https://geovanta-web.onrender.com`.

## Before deployment

1. Push the repository's `main` branch to GitHub.
2. Create a MongoDB Atlas database and a database user. Allow network access from Render according to your Atlas network policy; avoid leaving unrestricted access enabled longer than necessary.
3. In Render, create a new Blueprint from `Vickykr7323/GeoVanta` and select `render.yaml`.
4. When prompted, provide `MONGODB_URI` for the `geovanta-api` service. Use the Atlas connection string and encode special characters in the database user's password.
5. Review the generated `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and shared `GEOVANTA_INTERNAL_API_KEY`. Render generates these values; do not commit them to Git.
6. Deploy the Blueprint. The frontend API host and API-to-AI private host are wired from Render service properties. The API CORS origin is set to the default static-site hostname `https://geovanta-web.onrender.com`; if you rename the static service or add a custom domain, update `CLIENT_ORIGIN` to the exact frontend origin.

## Post-deploy checks

- Open `https://<geovanta-api-host>/api/v1/health`. Expect JSON with `success: true`; the database field should report a connected state.
- Open `https://<geovanta-ai-host>/health`. Expect `{"service":"geovanta-ai-engine","status":"ok"}`.
- Open the frontend URL, register a test account, sign in, create a project and polygon region, then try satellite scene search.
- Run NDVI only after scene search returns a supported Sentinel-2 scene. Check that the analysis appears in saved history.

## Important production notes

- The Python service is a Render web service with a public URL, but its processing endpoint requires the generated `GEOVANTA_INTERNAL_API_KEY`. The Express API calls it over the private network. The key is shared only by the API and AI services and must never be added to a `VITE_*` variable.
- Render starter services are paid, and the AI workload may need more memory for larger raster windows. Monitor usage and upgrade capacity only after measuring actual workload.
- MongoDB Atlas is external; this Blueprint does not create a MongoDB database.
- Configure a custom domain only after the default service URLs and CORS flow are verified.
- The AI service's `/health` endpoint is intentionally public and returns no secrets.
- This is an initial deployment topology, not a claim that security review, load testing, or production acceptance testing is complete.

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
