import logging
import os
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.database import init_db
from app.logging_config import setup_logging
from app.routers import auth, forum, tasks

setup_logging()
logger = logging.getLogger("todo.api")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    logger.info("API démarrée, base SQLite prête")
    yield
    logger.info("API arrêtée")


app = FastAPI(title="To-Do & Forum API", version="1.1.0", lifespan=lifespan)

# Adresses autorisées à appeler l'API, séparées par des virgules.
# Sur Railway : variable CORS_ORIGINS. Par défaut : les sites Railway + le local.
default_origins = (
    "https://mellow-playfulness-production-a721577d.up.railway.app,"
    "https://frontend-production-92fb137a.up.railway.app,"
    "http://localhost:3000,"
    "http://127.0.0.1:3000"
)
cors_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", default_origins).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    # Permet au frontend de lire l'identifiant de requête renvoyé
    expose_headers=["X-Request-ID"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Écrit une ligne de log par requête : méthode, chemin, code, durée.

    Chaque requête porte un identifiant (X-Request-ID). Le frontend envoie
    le sien : on retrouve ainsi la même requête dans la console du
    navigateur et dans les logs du serveur.
    """
    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:8]
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception(
            "[%s] %s %s -> erreur non gérée",
            request_id, request.method, request.url.path,
        )
        raise
    duration_ms = (time.perf_counter() - start) * 1000
    level = logging.WARNING if response.status_code >= 400 else logging.INFO
    logger.log(
        level, "[%s] %s %s -> %s (%.1f ms)",
        request_id, request.method, request.url.path,
        response.status_code, duration_ms,
    )
    response.headers["X-Request-ID"] = request_id
    return response


app.include_router(tasks.router)
app.include_router(auth.router)
app.include_router(forum.router)

# Les images envoyées sont servies à l'adresse /uploads/<nom-du-fichier>
app.mount("/uploads", StaticFiles(directory=str(tasks.UPLOAD_DIR)), name="uploads")


@app.get("/health")
def health_check():
    return {"status": "ok"}
