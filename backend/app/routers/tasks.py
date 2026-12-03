import logging
import os
from pathlib import Path
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlmodel import Session, select

from app.database import get_session
from app.models.task import Task, TaskCreate, TaskRead, TaskUpdate, utc_now

router = APIRouter(prefix="/api/tasks", tags=["tasks"])
logger = logging.getLogger("todo.tasks")

# --- Images des tâches -------------------------------------------------
MAX_FILE_SIZE = 3 * 1024 * 1024  # 3 Mo
ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}

# Par défaut ./data/uploads, soit /app/data/uploads dans le conteneur :
# ce dossier est sur le volume Railway, les images survivent aux déploiements.
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./data/uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _delete_image_file(image_url: Optional[str]) -> None:
    """Supprime le fichier d'une image locale (/uploads/...), s'il existe."""
    if not image_url or not image_url.startswith("/uploads/"):
        return
    old_path = UPLOAD_DIR / Path(image_url).name
    old_path.unlink(missing_ok=True)


@router.get("", response_model=list[TaskRead])
def list_tasks(
    filter_by: str = Query(default="all", pattern="^(all|todo|done)$"),
    priority: Optional[str] = None,
    category: Optional[str] = None,
    session: Session = Depends(get_session),
):
    statement = select(Task)

    if filter_by == "todo":
        statement = statement.where(Task.completed == False)  # noqa: E712
    elif filter_by == "done":
        statement = statement.where(Task.completed == True)  # noqa: E712

    if priority:
        statement = statement.where(Task.priority == priority)
    if category:
        statement = statement.where(Task.category == category)

    statement = statement.order_by(Task.created_at.desc())
    results = session.exec(statement).all()
    logger.debug("Liste envoyée : %d tâche(s), filtre=%s", len(results), filter_by)
    return results


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, session: Session = Depends(get_session)):
    task = Task.model_validate(payload)
    session.add(task)
    session.commit()
    session.refresh(task)
    logger.info("Tâche créée : id=%s, titre=%r", task.id, task.title)
    return task


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    session: Session = Depends(get_session),
):
    task = session.get(Task, task_id)
    if not task:
        logger.warning("Modification refusée : tâche %s introuvable", task_id)
        raise HTTPException(status_code=404, detail="Tâche introuvable")

    updates = payload.model_dump(exclude_unset=True)

    # Synchronise completed et status si l'un des deux est modifié
    if "completed" in updates and "status" not in updates:
        updates["status"] = "done" if updates["completed"] else "todo"
    elif "status" in updates and "completed" not in updates:
        updates["completed"] = updates["status"] == "done"

    for key, value in updates.items():
        setattr(task, key, value)

    task.updated_at = utc_now()
    session.add(task)
    session.commit()
    session.refresh(task)
    logger.info("Tâche %s modifiée : %s", task_id, ", ".join(updates))
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, session: Session = Depends(get_session)):
    task = session.get(Task, task_id)
    if not task:
        logger.warning("Suppression refusée : tâche %s introuvable", task_id)
        raise HTTPException(status_code=404, detail="Tâche introuvable")

    image_url = task.image_url
    session.delete(task)
    session.commit()
    _delete_image_file(image_url)
    logger.info("Tâche %s supprimée", task_id)


@router.post("/{task_id}/image", response_model=TaskRead)
async def upload_task_image(
    task_id: int,
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
):
    task = session.get(Task, task_id)
    if not task:
        logger.warning("Image refusée : tâche %s introuvable", task_id)
        raise HTTPException(status_code=404, detail="Tâche introuvable")

    if file.content_type not in ALLOWED_TYPES:
        logger.warning("Image refusée pour la tâche %s : format %s", task_id, file.content_type)
        raise HTTPException(
            status_code=400,
            detail="Format non supporté (JPG, PNG, WEBP ou GIF uniquement).",
        )

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Fichier vide.")
    if len(content) > MAX_FILE_SIZE:
        logger.warning("Image refusée pour la tâche %s : %d octets", task_id, len(content))
        raise HTTPException(
            status_code=400,
            detail="Image trop volumineuse (maximum 3 Mo).",
        )

    # Supprimer l'ancienne image si elle existait
    _delete_image_file(task.image_url)

    ext = ALLOWED_TYPES[file.content_type]
    filename = f"{task_id}_{uuid4().hex}{ext}"
    (UPLOAD_DIR / filename).write_bytes(content)

    task.image_url = f"/uploads/{filename}"
    task.updated_at = utc_now()
    session.add(task)
    session.commit()
    session.refresh(task)
    logger.info("Image ajoutée à la tâche %s : %s (%d Ko)", task_id, filename, len(content) // 1024)
    return task
