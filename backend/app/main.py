import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import tasks


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Todo API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    # Adresses autorisées à appeler l'API, séparées par des virgules.
    # Sur Railway : variable CORS_ORIGINS = adresse du site Amplify.
    allow_origins=os.getenv("CORS_ORIGINS", "https://mellow-playfulness-production-a721577d.up.railway.app").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tasks.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}