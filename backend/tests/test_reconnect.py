"""Проверки восстановления без доступа к рабочему серверу."""

import asyncio
import sys
import unittest
from unittest.mock import Mock, patch

from app import storage
from app.auth import AuthStore, auth_store


class ReconnectTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.stop = asyncio.Event()
        self.start = storage.Storage(auth_store, [], Mock())
        self.db = storage.Storage(Mock(account_storage="mysql"), [Mock()], Mock())
        self.enterContext(patch.object(storage, "initial", self.start))
        self.enterContext(patch.object(storage, "active", self.start))
        self.enterContext(patch.object(storage, "RETRY_SECONDS", 0.01))
        self.load = self.enterContext(patch.object(storage, "load_mysql"))

    async def test_recovers_once_and_preserves_sessions(self):
        self.load.side_effect = [OSError(), self.db]
        self.enterContext(patch.object(auth_store, "_sessions", {"old": {}}))
        marker = storage.request_storage.set(self.start)
        try:
            await asyncio.wait_for(storage.reconnect(self.stop), 2)
            self.assertIs(storage.current(), self.start)
        finally:
            storage.request_storage.reset(marker)
        await storage.reconnect(self.stop)
        self.assertEqual(self.load.call_count, 2)
        self.assertIs(storage.current(), self.db)
        self.assertIs(storage.for_session("old"), self.start)
        self.assertIs(storage.for_session("new"), self.db)

    async def test_shutdown_interrupts_wait(self):
        task = asyncio.create_task(storage.reconnect(self.stop))
        await asyncio.sleep(0)
        self.stop.set()
        await asyncio.wait_for(task, 1)
        self.load.assert_not_called()


class SchemaTests(unittest.TestCase):
    def test_partial_schema_is_not_activated(self):
        db = Mock()
        conn = db.get_connection.return_value
        conn.cursor.return_value.execute.side_effect = [None, RuntimeError()]
        with patch.dict(sys.modules, {"app.db": db}), self.assertRaises(RuntimeError):
            AuthStore.mysql()
        conn.close.assert_called_once()

    def test_empty_catalog_is_not_activated(self):
        repo = Mock()
        repo.load_catalog.return_value = []
        with patch.dict(sys.modules, {"app.repository": repo}), patch.object(AuthStore, "mysql"):
            with self.assertRaises(ValueError):
                storage.load_mysql()
