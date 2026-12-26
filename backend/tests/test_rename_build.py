"""Переименование сохранённой сборки в деморежиме и через SQL."""

import sqlite3
import unittest
from itertools import count
from unittest.mock import patch

from app.auth import auth_store


class RenameBuildTests(unittest.TestCase):
    def test_rename_checks_owner_and_preserves_contents(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            CREATE TABLE pc_configurations (
                configuration_id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, target_budget INTEGER
            );
            INSERT INTO pc_configurations VALUES (1, 7, 'ПК', 60000), (2, 8, 'ПК', 90000);
        """)

        def query(sql, params, *, fetch):
            cur = db.execute(sql.replace("%s", "?"), params)
            return cur.rowcount if fetch == "rowcount" else cur.fetchone()

        self.enterContext(patch.object(auth_store, "_use_db", True))
        self.enterContext(patch.object(auth_store, "_query", side_effect=query))
        self.assertFalse(auth_store.rename_build(7, 2, "Другая"))
        self.assertFalse(auth_store.rename_build(7, 99, "Нет"))
        self.assertTrue(auth_store.rename_build(7, 1, "ПК №1"))
        self.assertEqual(db.execute("SELECT * FROM pc_configurations ORDER BY configuration_id").fetchall(),
                         [(1, 7, "ПК №1", 60000), (2, 8, "ПК", 90000)])

    def test_demo_rename_after_deletion(self):
        self.enterContext(patch.object(auth_store, "_use_db", False))
        self.enterContext(patch.object(auth_store, "_saved", []))
        self.enterContext(patch.object(auth_store, "_build_ids", count(1)))
        first = auth_store.save_build(7, "Старая", [], None)
        second = auth_store.save_build(7, "ПК", [1], None)
        auth_store.delete_build(7, first["id"])
        third = auth_store.save_build(7, "ПК", [2, 2], 80000)
        self.assertNotEqual(second["id"], third["id"])
        self.assertFalse(auth_store.rename_build(8, third["id"], "Чужая"))
        self.assertTrue(auth_store.rename_build(7, third["id"], "Игры"))
        renamed, other = auth_store.list_builds(7)
        self.assertEqual(other["name"], "ПК")
        self.assertEqual(renamed["component_ids"], [2, 2])
        self.assertEqual(renamed["name"], "Игры")
        self.assertTrue(auth_store.rename_build(7, third["id"], "Игры"))
        self.assertEqual(auth_store.list_builds(7)[0], renamed)
