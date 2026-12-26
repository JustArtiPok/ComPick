"""Проверки загрузки сохранённых сборок без подключения к рабочей базе."""

import sqlite3
import unittest
from datetime import datetime
from unittest.mock import patch

from app.auth import auth_store


class ListBuildsTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
            CREATE TABLE pc_configurations (
                configuration_id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT,
                target_budget INTEGER, created_at TEXT
            );
            CREATE TABLE configuration_items (
                configuration_item_id INTEGER PRIMARY KEY, configuration_id INTEGER,
                component_id INTEGER
            );
            INSERT INTO pc_configurations VALUES
                (1, 7, 'Мой ПК', 80000, '2026-12-22 10:00:00'),
                (2, 7, 'Черновик', NULL, '2026-12-22 10:00:00'),
                (3, 7, 'Мой ПК', 60000, '2026-12-20 10:00:00'),
                (4, 8, 'Чужая сборка', NULL, '2026-12-23 10:00:00');
            INSERT INTO configuration_items VALUES
                (1, 1, 9), (2, 3, 4), (3, 1, 2), (4, 1, 2), (5, 4, 5);
        """)
        self.enterContext(patch.object(auth_store, "_use_db", True))
        self.query = self.enterContext(patch.object(auth_store, "_query", side_effect=self._query))

    def _query(self, sql, params):
        rows = self.db.execute(sql.replace("%s", "?"), params)
        return [{**row, "created_at": datetime.fromisoformat(row["created_at"])} for row in rows]

    def test_one_query_preserves_order_duplicates_and_drafts(self):
        builds = auth_store.list_builds(7)

        self.query.assert_called_once()
        self.assertEqual([b["id"] for b in builds], [2, 1, 3])
        self.assertEqual([b["component_ids"] for b in builds], [[], [9, 2, 2], [4]])
        self.assertIsNone(builds[0]["target_budget"])
        self.assertEqual(builds[1], {
            "id": 1, "name": "Мой ПК", "target_budget": 80000,
            "created_at": "2026-12-22T10:00:00", "component_ids": [9, 2, 2],
        })

    def test_user_without_builds(self):
        self.assertEqual(auth_store.list_builds(9), [])
        self.query.assert_called_once()
