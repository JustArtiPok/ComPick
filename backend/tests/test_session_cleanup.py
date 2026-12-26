"""Проверки очистки сессий. Из backend: python -m unittest discover -s tests."""

import asyncio
import sqlite3
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

from app import session_cleanup
from app.auth import auth_store


class SessionCleanupTests(unittest.TestCase):
    def test_only_expired_sessions_are_removed_across_users(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.create_function("NOW", 0, lambda: "2026-12-26 12:00:00")
        db.executescript("""
            CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER, expires_at TEXT);
            INSERT INTO sessions VALUES
                ('expired', 1, '2026-12-26 11:59:59'),
                ('boundary', 2, '2026-12-26 12:00:00'),
                ('active', 1, '2026-12-26 12:00:01'),
                ('other', 2, '2027-01-01 09:00:00');
        """)
        self.enterContext(patch.object(auth_store, "_use_db", True))
        self.enterContext(patch.object(auth_store, "_query", side_effect=lambda sql, **kw: db.execute(sql)))

        auth_store.delete_expired_sessions()
        auth_store.delete_expired_sessions()

        self.assertEqual(db.execute("SELECT token FROM sessions ORDER BY token").fetchall(),
                         [("active",), ("other",)])

    def test_memory_sessions_use_the_same_expiry_boundary(self):
        now = datetime(2026, 12, 26, 12)
        sessions = {
            "old": {"user_id": 1, "expires_at": now - timedelta(seconds=1)},
            "boundary": {"user_id": 1, "expires_at": now},
            "active": {"user_id": 1, "expires_at": now + timedelta(days=1)},
        }
        self.enterContext(patch.object(auth_store, "_use_db", False))
        self.enterContext(patch.object(auth_store, "_sessions", sessions))
        self.enterContext(patch.object(auth_store, "_users", {"test@example.org": {"user_id": 1}}))
        self.enterContext(patch("app.auth.datetime")).now.return_value = now

        self.assertIsNone(auth_store.user_by_token("boundary"))
        auth_store.delete_expired_sessions()

        self.assertEqual(list(sessions), ["active"])
        self.assertEqual(auth_store.user_by_token("active")["id"], 1)


class SessionCleanupLifespanTests(unittest.IsolatedAsyncioTestCase):
    async def test_retries_after_failure_and_stops_on_shutdown(self):
        loop = asyncio.get_running_loop()
        retried = asyncio.Event()
        attempts = 0

        def cleanup():
            nonlocal attempts
            attempts += 1
            if attempts == 1:
                raise RuntimeError("Временная ошибка БД")
            loop.call_soon_threadsafe(retried.set)

        self.enterContext(patch.object(auth_store, "delete_expired_sessions", cleanup))
        self.enterContext(patch.object(session_cleanup, "CLEANUP_INTERVAL_SECONDS", 0.01))
        with self.assertLogs(session_cleanup.logger, level="ERROR"):
            async with session_cleanup.session_cleanup_lifespan(None):
                await asyncio.wait_for(retried.wait(), timeout=2)

        self.assertEqual(attempts, 2)
