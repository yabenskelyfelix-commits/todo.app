#!/usr/bin/env bash
# ------------------------------------------------------------------
# Script de déploiement Railway — backend FastAPI + SQLite
#
# Prérequis : Railway CLI installé (npm install -g @railway/cli)
#
# Utilisation, depuis le dossier backend/ :
#   ./deploy-railway.sh setup    -> 1re fois : crée le projet et le configure
#   ./deploy-railway.sh          -> les fois suivantes : redéploie le code
#
# Railway construit l'API à partir du Dockerfile de ce dossier.
# ------------------------------------------------------------------
set -euo pipefail

# Adresse du frontend Amplify, autorisée par le CORS de l'API
FRONTEND_URL="${FRONTEND_URL:-https://main.xxxxx.amplifyapp.com}"

# Le script doit être lancé depuis backend/ (là où est le Dockerfile)
cd "$(dirname "$0")"

# 1. Vérifier que la CLI Railway est installée
if ! command -v railway >/dev/null 2>&1; then
  echo "Railway CLI introuvable. Installe-la avec : npm install -g @railway/cli"
  exit 1
fi

# 2. Se connecter si besoin (ouvre le navigateur)
railway whoami >/dev/null 2>&1 || railway login

if [ "${1:-}" = "setup" ]; then
  echo "== Première configuration =="

  # 3. Créer le projet Railway et le lier à ce dossier
  railway init --name todo-backend

  # 4. Premier envoi du code : Railway crée le service et construit le Dockerfile
  railway up --detach

  # 5. Choisir le service qui vient d'être créé (question dans le terminal)
  railway service

  # 6. Volume : garde la base SQLite entre deux déploiements
  railway volume add --mount-path /app/data

  # 7. Variable : autorise le frontend Amplify à appeler l'API
  railway variable set "CORS_ORIGINS=${FRONTEND_URL}"

  # 8. Adresse publique de l'API (à copier dans NEXT_PUBLIC_API_URL sur Amplify)
  railway domain
fi

# 9. Déployer la version actuelle du code
echo "== Déploiement =="
railway up --detach

echo "Terminé. Vérifie : https://<ton-domaine>.up.railway.app/health -> {\"status\":\"ok\"}"
