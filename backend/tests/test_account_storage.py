"""Проверки диагностики хранилища без обращения к рабочей БД."""

import sys
import unittest
from unittest.mock import Mock, patch

from app.auth import auth_store


class AccountStorageTests(unittest.TestCase):
    def setUp(self):
        self.db = Mock()
        self.enterContext(patch.dict(sys.modules, {"app.db": self.db}))
        self.conn = self.db.get_connection.return_value

    def test_recovered_mysql_does_not_change_memory_mode(self):
        with patch.object(auth_store, "_use_db", False):
            self.assertEqual(auth_store.check_users_table(), "ok")
            self.assertEqual(auth_store.account_storage, "memory")
        self.db.get_connection.assert_called_once_with(connection_timeout=3)
        cur = self.conn.cursor.return_value
        cur.execute.assert_called_once_with("SELECT user_id, email, password_hash FROM users LIMIT 0")
        cur.close.assert_called_once()
        self.conn.close.assert_called_once()

    def test_outage_does_not_change_mysql_mode(self):
        self.db.get_connection.side_effect = OSError("private connection details")
        with patch.object(auth_store, "_use_db", True):
            self.assertEqual(auth_store.check_users_table(), "unavailable")
            self.assertEqual(auth_store.account_storage, "mysql")

    def test_query_failure_closes_connection(self):
        self.conn.cursor.return_value.execute.side_effect = RuntimeError("private query details")
        self.assertEqual(auth_store.check_users_table(), "query_failed")
        self.conn.close.assert_called_once()
