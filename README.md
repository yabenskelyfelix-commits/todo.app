# App To-Do — Gestionnaire de Tâches Moderne

Application web de gestion de tâches combinant les fonctionnalités essentielles d'une to-do list (CRUD complet, filtres, priorités, catégories, dates limites) et une architecture prête pour des fonctionnalités avancées (IA en langage naturel, auto-planification, vues Kanban & Calendrier, mode Focus Pomodoro et synchronisation *offline-first*).

---

## Stack Technique

- **Backend :** Python, FastAPI, SQLModel, SQLite, Pydantic, Uvicorn
- **Frontend :** Next.js (App Router), TypeScript, Tailwind CSS
- **Base de données :** SQLite (`backend/data/todo.db`)

---

## Arborescence du Projet

```text
todo.app/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # Point d'entrée FastAPI & configuration CORS
│   │   ├── database.py          # Connexion SQLite & gestion des sessions SQLModel
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── task.py          # Modèle Task & schémas Pydantic (Create, Update, Read)
│   │   └── routers/
│   │       ├── __init__.py
│   │       └── tasks.py         # Routes REST CRUD (/api/tasks)
│   ├── data/
│   │   └── todo.db              # Base de données SQLite locale (ignorée par Git)
│   └── requirements.txt         # Dépendances Python
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   └── page.tsx         # Interface principale (ajout rapide, filtres, édition)
│   │   └── lib/
│   │       └── api.ts           # Client HTTP connecté à l'API FastAPI
│   ├── .env.example             # Modèle des variables d'environnement
│   └── package.json             # Dépendances Node.js / Next.js
├── .gitignore
└── README.md
```

---

## Schéma de la Base de Données (SQLite)

### Table principale : `task` (MVP)

| Colonne | Type | Description |
| :--- | :--- | :--- |
| `id` | `INTEGER` (PK) | Identifiant unique auto-incrémenté |
| `title` | `TEXT` | Titre de la tâche (requis) |
| `description` | `TEXT` | Description détaillée (optionnel) |
| `completed` | `BOOLEAN` | État d'achèvement (`false` par défaut) |
| `status` | `TEXT` | Statut du workflow (`todo`, `in_progress`, `done`) |
| `priority` | `TEXT` | Priorité (`normale`, `haute`) |
| `category` | `TEXT` | Catégorie (`Travail`, `Perso`, `Études`) |
| `due_date` | `DATETIME` | Date et heure limite (optionnel) |
| `created_at` | `DATETIME` | Date de création (UTC) |
| `updated_at` | `DATETIME` | Date de dernière modification (UTC) |

*(Extension prévue : tables `focus_sessions` pour le suivi Pomodoro et `user_preferences` pour les seuils de charge mentale journalière).*

---

## Endpoints API REST

| Méthode | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Vérification de l'état du serveur backend |
| `GET` | `/api/tasks` | Lister et filtrer les tâches (`filter_by`, `priority`, `category`) |
| `POST` | `/api/tasks` | Créer une nouvelle tâche |
| `PATCH` | `/api/tasks/{id}` | Modifier une tâche ou basculer son état `completed` |
| `DELETE` | `/api/tasks/{id}` | Supprimer une tâche |

Documentation interactive Swagger UI disponible au démarrage sur : `http://127.0.0.1:8000/docs`.

---

## Installation et Lancement en Local

Ouvrir **deux terminaux** distincts à la racine du dépôt `todo.app`.

### 1. Démarrer le Backend (FastAPI)

```bash
cd backend
python -m venv .venv

# Activation sous Windows (Git Bash) :
source .venv/Scripts/activate
# Activation sous Linux / macOS :
# source .venv/bin/activate

pip install -r requirements.txt
mkdir -p data
uvicorn app.main:app --reload
```

Le backend écoute sur `http://127.0.0.1:8000`.

### 2. Démarrer le Frontend (Next.js)

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Vérifier que `frontend/.env.local` contient :

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

L'interface est accessible sur `http://localhost:3000`.

---

## Plan de Développement

- **Phase 1 & 2 — Conception & Architecture :** Modélisation SQLite, spécification des endpoints REST, wireframes UI et structure client-serveur.
- **Phase 3 — Socle MVP (En cours) :** Backend FastAPI + SQLite opérationnel, frontend Next.js connecté pour créer, modifier, supprimer, terminer et filtrer les tâches.
- **Phase 4 — Fonctionnalités Modernes :** Saisie en langage naturel, découpage en sous-tâches, vues Kanban et Calendrier, minuteur Pomodoro et alerte de surcharge journalière.
- **Phase 5 — Offline-first & Déploiement :** File de synchronisation locale (IndexedDB), tests complets et mise en production.