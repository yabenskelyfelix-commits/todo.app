"""Configuration des logs du backend.

Toutes les lignes ont le même format :
    2026-12-03 13:30:12 | INFO    | todo.api | message
Le niveau se règle avec la variable d'environnement LOG_LEVEL
(DEBUG, INFO, WARNING, ERROR). Par défaut : INFO.
"""
import logging
import os
import sys


def setup_logging() -> None:
    level = os.getenv("LOG_LEVEL", "INFO").upper()
    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        # stdout : Railway affiche ces lignes dans l'onglet Logs
        stream=sys.stdout,
        force=True,
    )
