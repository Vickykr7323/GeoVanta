from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="GeoVanta AI Engine",
    description="Private geospatial processing and machine-learning service.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "service": "geovanta-ai-engine",
        "status": "ok",
        "message": "GeoVanta AI Engine is running.",
    }


@app.get("/health")
async def health():
    return {
        "success": True,
        "service": "geovanta-ai-engine",
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
