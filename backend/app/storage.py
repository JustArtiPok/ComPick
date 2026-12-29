"""Согласованное переключение каталога, подбора и личного кабинета на MySQL."""

import asyncio
import logging
from contextvars import ContextVar
from dataclasses import dataclass

from .auth import AuthStore, auth_store
from .catalog_data import build_catalog
from .domain import Component
from .services.compatibility import CompatibilityService
from .services.recommendation import RecommendationService

try:
    from mysql.connector import Error as MySQLError
except ImportError:
    # Локальный деморежим без установленного драйвера.
    MySQLError = ImportError

STORAGE_ERRORS = (MySQLError, ImportError, OSError, ValueError, KeyError, TypeError)
logger = logging.getLogger(__name__)
RETRY_SECONDS = 30
compat = CompatibilityService()


@dataclass(frozen=True)
class Storage:
    accounts: AuthStore
    catalog: list[Component]
    recommender: RecommendationService


def load_mysql() -> Storage:
    from .repository import load_catalog

    accounts = AuthStore.mysql()
    catalog = load_catalog()
    if not catalog:
        raise ValueError("Пустой каталог MySQL")
    return Storage(accounts, catalog, RecommendationService(catalog, compat))


def initial_storage() -> Storage:
    try:
        return load_mysql()
    except STORAGE_ERRORS as exc:
        logger.warning("MySQL недоступна (%s), повтор через %s с", type(exc).__name__, RETRY_SECONDS)
        catalog = build_catalog()
        return Storage(auth_store, catalog, RecommendationService(catalog, compat))


initial = initial_storage()
active = initial
request_storage: ContextVar[Storage] = ContextVar("request_storage")


def current() -> Storage:
    return request_storage.get(active)


def for_session(token: str | None) -> Storage:
    if auth_store.owns_session(token):
        return initial
    return active


async def reconnect(stop: asyncio.Event) -> None:
    global active
    while active.accounts.account_storage == "memory" and not stop.is_set():
        try:
            await asyncio.wait_for(stop.wait(), timeout=RETRY_SECONDS)
            return
        except TimeoutError:
            pass
        try:
            candidate = await asyncio.to_thread(load_mysql)
        except STORAGE_ERRORS as exc:
            logger.debug("MySQL пока недоступна (%s)", type(exc).__name__)
            continue
        if not stop.is_set():
            active = candidate
            logger.info("Каталог и личный кабинет переключены на MySQL")
        return
