"""Личный кабинет: пользователи, сессии и сохранённые сборки.

Хранилище — MySQL (таблицы users, sessions, pc_configurations,
configuration_items из db/schema.sql). Если БД недоступна, используется
хранилище в памяти — для демо-режима без MySQL.

Пароли не хранятся в открытом виде: PBKDF2-HMAC-SHA256 + соль.
Токен сессии — случайный UUID, живёт 30 дней, передаётся в заголовке
Authorization: Bearer <token>.
"""
from __future__ import annotations

import hashlib
import secrets
import uuid
from contextlib import closing
from datetime import datetime, timedelta
from itertools import count
from typing import Any

SESSION_TTL_DAYS = 30
PBKDF2_ITERATIONS = 100_000


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), salt.encode(), PBKDF2_ITERATIONS,
    ).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    salt, _sep, _digest = stored.partition("$")
    return secrets.compare_digest(hash_password(password, salt), stored)


class AuthStore:
    """Единый интерфейс; реализация выбирается по доступности MySQL."""

    def __init__(self) -> None:
        self._use_db = False
        self._users: dict[str, dict] = {}       # email -> row (memory-режим)
        self._sessions: dict[str, dict] = {}    # token -> {user_id, expires_at}
        self._build_ids = count(1)
        self._saved: list[dict] = []            # сохранённые сборки (memory-режим)

    def owns_session(self, token: str | None) -> bool:
        return bool(token and token in self._sessions)

    @classmethod
    def mysql(cls) -> AuthStore:
        """Подключаем только базу с готовой схемой личного кабинета."""
        from .db import get_connection

        with closing(get_connection(connection_timeout=3)) as conn, closing(conn.cursor()) as cur:
            for query in (
                "SELECT user_id, email, password_hash FROM users LIMIT 0",
                "SELECT token, user_id, expires_at FROM sessions LIMIT 0",
                "SELECT configuration_id, user_id, name, target_budget, created_at FROM pc_configurations LIMIT 0",
                "SELECT configuration_item_id, configuration_id, component_id FROM configuration_items LIMIT 0",
            ):
                cur.execute(query)
                cur.fetchall()
        store = cls()
        store._connect = get_connection
        store._use_db = True
        return store

    @property
    def account_storage(self) -> str:
        return "mysql" if self._use_db else "memory"

    def check_users_table(self) -> str:
        """Проверка без чтения записей и без смены хранилища текущего процесса."""
        try:
            from .db import get_connection
            conn = get_connection(connection_timeout=3)
        except Exception:  # noqa: BLE001 — в публичном ответе нет деталей подключения
            return "unavailable"
        try:
            with closing(conn), closing(conn.cursor()) as cur:
                cur.execute("SELECT user_id, email, password_hash FROM users LIMIT 0")
                cur.fetchall()
        except Exception:  # noqa: BLE001 — ошибка схемы, доступа или запроса
            return "query_failed"
        return "ok"

    # ---------- низкоуровневый доступ к БД ----------
    def _query(self, sql: str, params: tuple = (), *, fetch: str = "all") -> Any:
        conn = self._connect()
        try:
            cur = conn.cursor(dictionary=True)
            cur.execute(sql, params)
            if fetch == "one":
                row = cur.fetchone()
                conn.commit()
                return row
            if fetch == "all":
                rows = cur.fetchall()
                conn.commit()
                return rows
            conn.commit()
            return cur.rowcount if fetch == "rowcount" else cur.lastrowid
        finally:
            conn.close()

    # ---------- пользователи и сессии ----------
    def register(self, email: str, password: str) -> dict:
        email = email.strip().lower()
        if self._by_email(email):
            raise ValueError("Пользователь с таким логином уже зарегистрирован")
        pw_hash = hash_password(password)
        if self._use_db:
            uid = self._query(
                "INSERT INTO users (email, password_hash) VALUES (%s, %s)",
                (email, pw_hash), fetch="insert")
        else:
            uid = len(self._users) + 1
            self._users[email] = {"user_id": uid, "email": email, "password_hash": pw_hash}
        return {"id": uid, "email": email}

    def login(self, email: str, password: str) -> str | None:
        user = self._by_email(email.strip().lower())
        if not user or not verify_password(password, user["password_hash"]):
            return None
        token = uuid.uuid4().hex
        expires = datetime.now() + timedelta(days=SESSION_TTL_DAYS)
        if self._use_db:
            self._query(
                "INSERT INTO sessions (token, user_id, expires_at) VALUES (%s, %s, %s)",
                (token, user["user_id"], expires), fetch="insert")
        else:
            self._sessions[token] = {"user_id": user["user_id"], "expires_at": expires}
        return token

    def user_by_token(self, token: str | None) -> dict | None:
        if not token:
            return None
        if self._use_db:
            row = self._query(
                "SELECT u.user_id AS id, u.email FROM sessions s "
                "JOIN users u ON u.user_id = s.user_id "
                "WHERE s.token = %s AND s.expires_at > NOW()", (token,), fetch="one")
            return dict(row) if row else None
        sess = self._sessions.get(token)
        if not sess or sess["expires_at"] <= datetime.now():
            return None
        email = next((e for e, u in self._users.items() if u["user_id"] == sess["user_id"]), None)
        return {"id": sess["user_id"], "email": email} if email else None

    def delete_expired_sessions(self) -> None:
        """Удаляем только сессии, которые уже не пройдут проверку user_by_token."""
        if self._use_db:
            self._query("DELETE FROM sessions WHERE expires_at <= NOW()", fetch="write")
            return

        now = datetime.now()
        # Во время обхода другие запросы могут добавлять и удалять сессии.
        for token, session in self._sessions.copy().items():
            if session["expires_at"] <= now:
                self._sessions.pop(token, None)

    def logout(self, token: str) -> None:
        if self._use_db:
            self._query("DELETE FROM sessions WHERE token = %s", (token,), fetch="insert")
        else:
            self._sessions.pop(token, None)

    def _by_email(self, email: str) -> dict | None:
        if self._use_db:
            row = self._query("SELECT * FROM users WHERE email = %s", (email,), fetch="one")
            return dict(row) if row else None
        return self._users.get(email)

    # ---------- сохранённые сборки ----------
    def save_build(self, user_id: int, name: str,
                   component_ids: list[int], budget: int | None) -> dict:
        if self._use_db:
            # Сборка и все её позиции должны сохраняться одной транзакцией.
            conn = self._connect()
            try:
                conn.start_transaction()
                with closing(conn.cursor()) as cur:
                    cur.execute(
                        "INSERT INTO pc_configurations (user_id, name, target_budget) "
                        "VALUES (%s, %s, %s)", (user_id, name, budget),
                    )
                    cfg_id = cur.lastrowid
                    if component_ids:
                        cur.executemany(
                            "INSERT INTO configuration_items (configuration_id, component_id) "
                            "VALUES (%s, %s)",
                            [(cfg_id, cid) for cid in component_ids],
                        )
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()
            return {"id": cfg_id, "name": name}
        created_at = datetime.now().isoformat()
        record = {
            "id": next(self._build_ids), "user_id": user_id, "name": name,
            "target_budget": budget, "component_ids": component_ids,
            "created_at": created_at, "updated_at": created_at,
        }
        self._saved.append(record)
        return {"id": record["id"], "name": name}

    def list_builds(self, user_id: int) -> list[dict]:
        if self._use_db:
            # До миграции 007 в c.* нет updated_at. В ответ берём только поля сборки.
            rows = self._query(
                "SELECT c.*, i.component_id FROM pc_configurations AS c "
                "LEFT JOIN configuration_items AS i ON i.configuration_id = c.configuration_id "
                "WHERE c.user_id = %s "
                "ORDER BY c.created_at DESC, c.configuration_id DESC, i.configuration_item_id",
                (user_id,),
            )
            builds: list[dict] = []
            for row in rows:
                if not builds or builds[-1]["id"] != row["configuration_id"]:
                    builds.append({
                        "id": row["configuration_id"],
                        "name": row["name"],
                        "target_budget": row["target_budget"],
                        "created_at": row["created_at"].isoformat(),
                        "updated_at": (row.get("updated_at") or row["created_at"]).isoformat(),
                        "component_ids": [],
                    })
                # У пустой сборки LEFT JOIN даёт NULL. Повторные позиции сохраняем.
                if row["component_id"] is not None:
                    builds[-1]["component_ids"].append(row["component_id"])
            return builds
        return [dict(r) for r in self._saved if r["user_id"] == user_id][::-1]

    def rename_build(self, user_id: int, build_id: int, name: str) -> bool:
        if self._use_db:
            changed = self._query(
                "UPDATE pc_configurations SET name = %s "
                "WHERE configuration_id = %s AND user_id = %s",
                (name, build_id, user_id), fetch="rowcount",
            )
            if changed:
                return True
            # При повторной отправке того же названия MySQL возвращает 0 изменений.
            return self._query(
                "SELECT configuration_id FROM pc_configurations "
                "WHERE configuration_id = %s AND user_id = %s",
                (build_id, user_id), fetch="one",
            ) is not None

        for record in self._saved:
            if record["id"] == build_id and record["user_id"] == user_id:
                if record["name"] != name:
                    record.update(name=name, updated_at=datetime.now().isoformat())
                return True
        return False

    def delete_build(self, user_id: int, build_id: int) -> bool:
        if self._use_db:
            row = self._query(
                "SELECT configuration_id FROM pc_configurations "
                "WHERE configuration_id = %s AND user_id = %s",
                (build_id, user_id), fetch="one")
            if not row:
                return False
            self._query("DELETE FROM pc_configurations WHERE configuration_id = %s",
                        (build_id,), fetch="insert")
            return True
        before = len(self._saved)
        self._saved = [r for r in self._saved
                       if not (r["id"] == build_id and r["user_id"] == user_id)]
        return len(self._saved) < before


# Временные сеансы остаются в своём хранилище до выхода или истечения срока.
auth_store = AuthStore()
