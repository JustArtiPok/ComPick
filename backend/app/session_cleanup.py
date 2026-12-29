"""Фоновая очистка сессий при запуске API и затем раз в час."""

import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from . import storage
from .auth import auth_store

CLEANUP_INTERVAL_SECONDS = 3600
logger = logging.getLogger(__name__)


async def _run_cleanup(stop: asyncio.Event) -> None:
    while not stop.is_set():
        try:
            await asyncio.to_thread(auth_store.delete_expired_sessions)
            if storage.active.accounts is not auth_store:
                await asyncio.to_thread(storage.active.accounts.delete_expired_sessions)
        except Exception:
            logger.exception("Не удалось удалить просроченные сессии")
        with suppress(asyncio.TimeoutError):
            await asyncio.wait_for(stop.wait(), timeout=CLEANUP_INTERVAL_SECONDS)


@asynccontextmanager
async def session_cleanup_lifespan(_app):
    stop = asyncio.Event()
    task = asyncio.create_task(_run_cleanup(stop))
    recovery = asyncio.create_task(storage.reconnect(stop))
    try:
        yield
    finally:
        stop.set()
        await asyncio.gather(task, recovery)
