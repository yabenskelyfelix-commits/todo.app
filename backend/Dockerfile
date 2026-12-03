# ------------------------------------------------------------------
# Script de déploiement Railway — backend FastAPI + SQLite
# Railway détecte ce Dockerfile et l'utilise pour construire l'API.
# Réglage Railway : Settings > Source > Root Directory = backend
# ------------------------------------------------------------------
FROM python:3.12-slim

# Pas de fichiers .pyc, et des logs affichés tout de suite
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# 1. Dépendances d'abord (mises en cache entre deux déploiements)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Code de l'application
COPY app ./app

# 3. Dossier de la base SQLite (sqlite:///./data/todo.db -> /app/data)
#    Sur Railway, y monter un Volume pour ne pas perdre les tâches
RUN mkdir -p /app/data

# 4. Démarrage : Railway fournit le port dans la variable PORT
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
