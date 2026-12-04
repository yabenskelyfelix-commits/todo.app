import logging

from sqlalchemy import inspect, text
from sqlmodel import SQLModel, Session, create_engine

DATABASE_URL = "sqlite:///./data/todo.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

logger = logging.getLogger("todo.db")


def _add_missing_columns() -> None:
    """Ajoute les nouvelles colonnes à une base déjà existante.

    create_all() crée les tables manquantes, mais n'ajoute jamais une
    colonne à une table qui existe déjà (par exemple la base gardée sur
    le volume Railway). On le fait donc ici, une seule fois.
    """
    inspector = inspect(engine)
    if "task" not in inspector.get_table_names():
        return

    columns = {col["name"] for col in inspector.get_columns("task")}
    if "image_url" not in columns:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE task ADD COLUMN image_url TEXT"))
        logger.info("Migration : colonne image_url ajoutée à la table task")


def init_db() -> None:
    # Enregistre tous les modèles (Task, User, ForumThread, ForumPost) avant create_all
    from . import models  # noqa: F401

    SQLModel.metadata.create_all(engine)
    _add_missing_columns()


def get_session():
    with Session(engine) as session:
        yield session
