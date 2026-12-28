"""Подключение к MySQL (схема ComPick).

Настройки — переменные окружения MYSQL_HOST / MYSQL_PORT / MYSQL_USER / MYSQL_PWD.
По умолчанию — локальная разработка: root/1234 на localhost:3306
(пароль локального MySQL команды; на сервере задаётся через MYSQL_PWD).
"""
from __future__ import annotations

import os

import mysql.connector

DATABASE = "ComPick"


def get_connection(*, connection_timeout: int | None = None):
    return mysql.connector.connect(
        host=os.environ.get("MYSQL_HOST", "localhost"),
        port=int(os.environ.get("MYSQL_PORT", "3306")),
        user=os.environ.get("MYSQL_USER", "root"),
        password=os.environ.get("MYSQL_PWD", "1234"),
        database=DATABASE,
        **({"connection_timeout": connection_timeout} if connection_timeout is not None else {}),
    )
