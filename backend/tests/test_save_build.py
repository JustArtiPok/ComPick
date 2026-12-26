"""Проверки сохранения сборки. Из backend: python -m unittest discover -s tests."""

import unittest
from unittest.mock import Mock, call, patch

from app.auth import auth_store


class SaveBuildTests(unittest.TestCase):
    def setUp(self):
        self.conn = Mock()
        self.cur = self.conn.cursor.return_value
        self.cur.lastrowid = 42
        self.enterContext(patch.object(auth_store, "_use_db", True))
        self.connect = self.enterContext(
            patch.object(auth_store, "_connect", create=True, return_value=self.conn)
        )

    def test_commits_once_after_all_items_including_duplicates(self):
        result = auth_store.save_build(7, "Рабочий ПК", [3, 5, 5], 80000)

        self.assertEqual(result, {"id": 42, "name": "Рабочий ПК"})
        self.connect.assert_called_once_with()
        self.assertEqual(self.cur.execute.call_args.args[1], (7, "Рабочий ПК", 80000))
        self.assertEqual(self.cur.executemany.call_args.args[1], [(42, 3), (42, 5), (42, 5)])
        self.assertEqual(
            [c[0] for c in self.conn.mock_calls],
            ["start_transaction", "cursor", "cursor().execute", "cursor().executemany",
             "cursor().close", "commit", "close"],
        )

    def test_item_error_rolls_back_build(self):
        self.cur.executemany.side_effect = ValueError("Ошибка записи комплектующих")

        with self.assertRaisesRegex(ValueError, "Ошибка записи комплектующих"):
            auth_store.save_build(7, "Рабочий ПК", [3, 5], 80000)

        self.conn.commit.assert_not_called()
        self.cur.close.assert_called_once_with()
        self.assertEqual(self.conn.mock_calls[-2:], [call.rollback(), call.close()])

    def test_commit_error_is_reported_and_connection_closed(self):
        self.conn.commit.side_effect = RuntimeError("Ошибка подтверждения")

        with self.assertRaisesRegex(RuntimeError, "Ошибка подтверждения"):
            auth_store.save_build(7, "Рабочий ПК", [3], 80000)

        self.assertEqual(self.conn.mock_calls[-2:], [call.rollback(), call.close()])

    def test_empty_build_without_budget(self):
        result = auth_store.save_build(7, "Черновик", [], None)

        self.assertEqual(result, {"id": 42, "name": "Черновик"})
        self.cur.executemany.assert_not_called()
        self.conn.commit.assert_called_once_with()
        self.conn.rollback.assert_not_called()
