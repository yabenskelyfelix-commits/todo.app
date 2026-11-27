# ------------------------------------------------------------------
# Script de déploiement Railway — version Windows (PowerShell)
# Même rôle que deploy-railway.sh
#
# Utilisation, depuis le dossier backend\ :
#   .\deploy-railway.ps1 setup    -> 1re fois
#   .\deploy-railway.ps1          -> redéploiement
# ------------------------------------------------------------------
param([string]$Mode = "")
$ErrorActionPreference = "Stop"

$FrontendUrl = if ($env:FRONTEND_URL) { $env:FRONTEND_URL } else { "https://main.xxxxx.amplifyapp.com" }
Set-Location $PSScriptRoot

if (-not (Get-Command railway -ErrorAction SilentlyContinue)) {
    Write-Host "Railway CLI introuvable. Installe-la avec : npm install -g @railway/cli"
    exit 1
}

railway whoami *> $null
if ($LASTEXITCODE -ne 0) { railway login }

if ($Mode -eq "setup") {
    Write-Host "== Première configuration =="
    railway init --name todo-backend
    railway up --detach
    railway service
    railway volume add --mount-path /app/data
    railway variable set "CORS_ORIGINS=$FrontendUrl"
    railway domain
}

Write-Host "== Déploiement =="
railway up --detach
Write-Host "Terminé. Vérifie : https://<ton-domaine>.up.railway.app/health"
