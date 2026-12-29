"""API-слой ComPick (FastAPI) — эндпоинты по sequence-диаграмме и UC1–UC17 MVP.

Запуск: uvicorn app.main:app --reload
Документация (контракт API, риск А-5): /docs
"""
from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from fastapi import FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import storage
from .catalog_data import PROFILES
from .domain import (
    CompatibilityStatus,
    Component,
    ComponentCategory,
    Motherboard,
    PowerSupply,
    Processor,
    StorageDevice,
    UsageProfile,
    VideoCard,
)
from .services.compatibility import CompatibilityResult
from .session_cleanup import session_cleanup_lifespan
from .storage import compat, current

app = FastAPI(title="ComPick API", version="0.1.0-mvp", lifespan=session_cleanup_lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://compick-liard.vercel.app",  # Фронтенд на Vercel
        "http://localhost:5173",              # Для локальной разработки
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Один запрос всегда работает с одним набором данных, даже при смене хранилища.
@app.middleware("http")
async def bind_storage(request: Request, call_next):
    token = bearer_token(request.headers.get("authorization"))
    if request.url.path in ("/api/auth/login", "/api/auth/register"):
        token = None
    marker = storage.request_storage.set(storage.for_session(token))
    try:
        return await call_next(request)
    finally:
        storage.request_storage.reset(marker)


builds: dict = {}
profiles: dict = {p.id: p for p in PROFILES}
now = datetime.now


# ---------- Сериализация ----------
def offer_to_dict(o):
    return {
        "store_id": o.store.id, "store_name": o.store.name,
        "price": float(o.price), "availability": o.availability.value,
        "updated_at": o.updated_at.isoformat(),
        "age_hours": round(o.getAgeHours(now()), 1),
        "is_stale": o.isStale(now()),
        "is_demo": o.is_demo,
        "url": o.url,  # страница товара в магазине (не просто сайт магазина)
    }


def component_to_dict(c: Component, with_offers: bool = False):
    best = c.getBestOffer(now())
    d = {
        "id": c.id, "name": c.name, "brand": c.brand,
        "category": c.category.value,
        "image_url": c.image_url,
        "best_price": float(best.price) if best else None,
        "price_source": ({"store": best.store.name, "updated_at": best.updated_at.isoformat(),
                          "is_demo": best.is_demo, "availability": best.availability.value,
                          "url": best.url} if best else None),
        "power_draw_wt": c.getPowerDraw(),
    }
    if isinstance(c, Processor):
        d.update(socket=c.socket, tdp_watts=c.tdp_watts, has_integrated_gpu=c.has_integrated_gpu)
    if isinstance(c, Motherboard):
        d.update(socket=c.socket, memory_type=c.memory_type, memory_slots=c.memory_slots,
                 max_memory_gb=c.max_memory_gb,
                 max_memory_frequency_mhz=c.max_memory_frequency_mhz)
    if c.category == ComponentCategory.MEMORY:
        d.update(memory_type=c.memory_type, capacity_gb=c.capacity_gb,
                 modules_count=c.modules_count, frequency_mhz=c.frequency_mhz,
                 price_per_module=(float(best.price / c.modules_count) if best else None))
    if isinstance(c, VideoCard):
        d.update(tdp_watts=c.tdp_watts, length_mm=c.length_mm)
    if isinstance(c, PowerSupply):
        d.update(wattage=c.wattage)
    if isinstance(c, StorageDevice):
        d.update(capacity_gb=c.capacity_gb, storage_type=c.storage_type)
    if with_offers:
        d["offers"] = [offer_to_dict(o) for o in c.getOffers()]
    return d


def result_to_dict(r: CompatibilityResult):
    return {
        "status": r.status.value,
        "is_compatible": r.isCompatible(),
        "warnings": [{
            "code": w.code, "severity": w.severity.value,
            "component": w.component, "reason": w.reason, "action": w.action,
        } for w in r.warnings],
    }


def build_item_to_dict(item):
    unit_price = item.getUnitPrice()
    return {
        "component": component_to_dict(item.component),
        "quantity": item.getQuantity(),
        "unit_price": float(unit_price) if unit_price is not None else None,
        "price": float(item.getPrice()) if item.getPrice() is not None else None,
    }


def build_to_dict(b, with_check: bool = False):
    items = {cat.value: build_item_to_dict(item) for cat, item in b.items.items()}
    storages = b.getStorageItems()
    # «storage» в items — основной (первый) накопитель; полный список — в storage_items
    if storages:
        items[ComponentCategory.STORAGE.value] = build_item_to_dict(storages[0])
    d = {
        "id": b.id, "name": b.name,
        "items": items,
        "storage_items": [build_item_to_dict(i) for i in storages],
        "missing_categories": [c.value for c in b.getMissingCategories()],
        "is_complete": b.isComplete(),
        "total_price": float(b.getTotalPrice(now())) if b.getTotalPrice(now()) is not None else None,
    }
    if with_check:
        d["compatibility"] = result_to_dict(compat.checkCompatibility(b))
    return d


def find_component(cid: str) -> Component:
    c = next((x for x in current().catalog if x.id == cid), None)
    if c is None:
        raise HTTPException(404, f"комплектующая не найдена: {cid}")
    return c


# ---------- Каталог (UC1, UC2, FR-01) ----------
@app.get("/api/components")
def list_components(category: ComponentCategory | None = None,
                    socket: str | None = None,
                    memory_type: str | None = None,
                    q: str | None = Query(default=None, description="поиск по названию")):
    items = current().catalog
    if category:
        items = [c for c in items if c.category == category]
    if socket:
        items = [c for c in items if getattr(c, "socket", None) == socket]
    if memory_type:
        items = [c for c in items if getattr(c, "memory_type", None) == memory_type]
    if q:
        items = [c for c in items if q.lower() in c.name.lower()]
    return {"count": len(items), "items": [component_to_dict(c) for c in items]}


# ---------- Карточка детали с предложениями (UC3, FR-07) ----------
@app.get("/api/components/{cid}")
def component_detail(cid: str):
    return component_to_dict(find_component(cid), with_offers=True)


# ---------- Сборки (UC7–UC13) ----------
@app.post("/api/builds", status_code=201)
def create_build():
    from .domain import Build
    b = Build(id=f"build-{uuid.uuid4().hex[:8]}")
    builds[b.id] = b
    return build_to_dict(b)


@app.get("/api/builds/{bid}")
def get_build(bid: str):
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    return build_to_dict(builds[bid], with_check=True)


class AddComponentRequest(BaseModel):
    component_id: str


@app.post("/api/builds/{bid}/components")
def add_component(bid: str, body: AddComponentRequest):
    """Сценарий «Добавление детали» (sequence-диаграмма): проверка до сохранения,
    затем сохранение, пересчёт стоимости и предупреждений."""
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    component = find_component(body.component_id)
    build = builds[bid]
    check = compat.checkCompatibility(build, new_component=component)
    if check.status != CompatibilityStatus.INCOMPATIBLE:
        build.setComponent(component, component.getBestOffer(now()))
    return {
        "saved": check.status != CompatibilityStatus.INCOMPATIBLE,
        "build": build_to_dict(build),
        "compatibility": result_to_dict(check),
    }


@app.delete("/api/builds/{bid}/components/{category}")
def remove_component(bid: str, category: ComponentCategory):
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    builds[bid].removeComponent(category)
    return build_to_dict(builds[bid], with_check=True)


@app.delete("/api/builds/{bid}/storage/{component_id}")
def remove_one_storage(bid: str, component_id: str):
    """Убрать один накопитель из сборки (накопителей может быть несколько)."""
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    builds[bid].removeStorageById(component_id)
    return build_to_dict(builds[bid], with_check=True)


# ---------- Подбор (UC4, UC5, FR-08, FR-09) ----------
class BudgetRequest(BaseModel):
    budget_rub: int


@app.post("/api/recommendations/budget")
def recommend_by_budget(body: BudgetRequest):
    found = current().recommender.recommendByBudget(Decimal(body.budget_rub))
    if not found:
        return {"message": "подходящей сборки в рамках бюджета не найдено — попробуйте увеличить бюджет",
                "items": []}
    return {"items": [{"build": build_to_dict(rb.build), "total_price": float(rb.total_price),
                       "score": rb.score} for rb in found]}


class PurposeRequest(BaseModel):
    purpose: str | None = None  # старый контракт: одно назначение
    purposes: list[str] | None = None  # новый контракт: несколько назначений
    budget_rub: int | None = None
    priorities: list[ComponentCategory] | None = None
    locked_component_ids: list[str] = []
    memory_capacity_gb: int | None = None


def profiles_for_request(body: PurposeRequest) -> list[UsageProfile]:
    names = body.purposes or ([body.purpose] if body.purpose else [])
    if not names:
        raise HTTPException(400, "выберите хотя бы одно назначение")
    result = []
    for name in dict.fromkeys(names):
        profile = next((p for p in PROFILES if p.name == name), None) or profiles.get(name)
        if profile is None:
            raise HTTPException(404, f"назначение не найдено: {name}")
        result.append(profile)
    return result


def recommendation_response(found, selected: list[UsageProfile], constrained: bool = False):
    if not found:
        message = ("с закреплёнными деталями или выбранным объёмом памяти в бюджет не уложиться — "
                   "увеличьте бюджет или снимите часть ограничений" if constrained else
                   "подходящей сборки под выбранные параметры не найдено — попробуйте увеличить бюджет")
        return {"message": message, "purposes": [p.name for p in selected], "items": []}
    return {"purpose": ", ".join(p.name for p in selected),
            "purposes": [p.name for p in selected],
            "items": [{"build": build_to_dict(rb.build), "total_price": float(rb.total_price),
                       "score": rb.score} for rb in found]}


def constrained_recommendation(body: PurposeRequest, selected: list[UsageProfile], limit: int = 3):
    required = [find_component(cid) for cid in body.locked_component_ids]
    if body.memory_capacity_gb is not None and body.memory_capacity_gb <= 0:
        raise HTTPException(400, "объём памяти должен быть больше нуля")
    budget = Decimal(body.budget_rub) if body.budget_rub else None
    return current().recommender.recommendByPurpose(
        selected,
        budget=budget,
        priorities=body.priorities,
        limit=limit,
        required_components=required,
        memory_capacity_gb=body.memory_capacity_gb,
    )


@app.post("/api/recommendations/purpose")
def recommend_by_purpose(body: PurposeRequest):
    selected = profiles_for_request(body)
    found = constrained_recommendation(body, selected)
    return recommendation_response(
        found, selected, bool(body.locked_component_ids or body.memory_capacity_gb),
    )


@app.post("/api/builds/{bid}/recommendation")
def recommend_for_build(bid: str, body: PurposeRequest):
    """Один запрос: подобрать и применить сборку без серии запросов из браузера."""
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    selected = profiles_for_request(body)
    found = constrained_recommendation(body, selected, limit=1)
    if not found:
        return {**recommendation_response(
            found, selected, bool(body.locked_component_ids or body.memory_capacity_gb),
        ), "build": build_to_dict(builds[bid], with_check=True)}
    from .domain import BuildItem
    source = found[0].build
    target = builds[bid]
    target.items = {cat: BuildItem(component=item.component, offer=item.offer, quantity=item.quantity)
                    for cat, item in source.items.items()}
    target.storage_items = [BuildItem(component=item.component, offer=item.offer, quantity=item.quantity)
                            for item in source.storage_items]
    target.name = f"Сборка: {', '.join(p.name for p in selected)}"
    return {**recommendation_response(found, selected), "build": build_to_dict(target, with_check=True)}


class ComponentsBulkRequest(BaseModel):
    component_ids: list[str]


@app.post("/api/builds/{bid}/components/bulk")
def set_build_components(bid: str, body: ComponentsBulkRequest):
    """Восстановление черновика или открытие готовой сборки одним запросом."""
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    components = [find_component(cid) for cid in body.component_ids]
    target = builds[bid]
    target.items.clear()
    target.storage_items.clear()
    for component in components:
        target.setComponent(component, component.getBestOffer(now()))
    return build_to_dict(target, with_check=True)


@app.get("/api/builds/{bid}/candidates/{category}")
def list_build_candidates(bid: str, category: ComponentCategory):
    """Проверка всех вариантов замены на сервере за один HTTP-запрос."""
    if bid not in builds:
        raise HTTPException(404, "сборка не найдена")
    build = builds[bid]
    installed = build.getComponent(category)
    result = []
    for component in current().catalog:
        if component.category != category:
            continue
        check = (compat.checkCompatibility(build)
                 if installed is not None and installed.id == component.id
                 else compat.checkCompatibility(build, new_component=component))
        status = ("bad" if check.status == CompatibilityStatus.INCOMPATIBLE
                  else "unknown" if check.status == CompatibilityStatus.UNKNOWN else "ok")
        result.append({"component": component_to_dict(component), "compat": status,
                       "compatibility": result_to_dict(check)})
    result.sort(key=lambda row: (row["component"]["best_price"] is None,
                                 row["component"]["best_price"] or 0))
    return {"items": result}


@app.get("/api/profiles")
def list_profiles():
    return [{"id": p.id, "name": p.name, "priority_category": p.priority_category.value}
            for p in PROFILES]


# ---------- Личный кабинет (регистрация, вход, сохранённые сборки) ----------
class AuthRequest(BaseModel):
    email: str
    password: str


def bearer_token(authorization: str | None) -> str | None:
    if authorization and authorization.startswith("Bearer "):
        return authorization.removeprefix("Bearer ").strip()
    return None


def require_user(authorization: str | None) -> dict:
    user = current().accounts.user_by_token(bearer_token(authorization))
    if user is None:
        raise HTTPException(401, "нужно войти в личный кабинет")
    return user


@app.post("/api/auth/register", status_code=201)
def register(body: AuthRequest):
    # В интерфейсе используется логин; поле email оставлено для совместимости API и схемы БД.
    if len(body.email.strip()) < 3 or len(body.password) < 6:
        raise HTTPException(400, "укажите логин от 3 символов и пароль от 6 символов")
    try:
        user = current().accounts.register(body.email, body.password)
    except ValueError as e:
        raise HTTPException(409, str(e)) from e
    token = current().accounts.login(body.email, body.password)
    return {"token": token, "user": user}


@app.post("/api/auth/login")
def login(body: AuthRequest):
    token = current().accounts.login(body.email, body.password)
    if token is None:
        raise HTTPException(401, "неверный логин или пароль")
    return {"token": token, "user": current().accounts.user_by_token(token)}


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    token = bearer_token(authorization)
    if token:
        current().accounts.logout(token)
    return {"status": "ok"}


@app.get("/api/auth/me")
def me(authorization: str | None = Header(default=None)):
    return require_user(authorization)


class SaveBuildRequest(BaseModel):
    name: str
    component_ids: list[str]
    target_budget: int | None = None


@app.post("/api/me/builds", status_code=201)
def save_my_build(body: SaveBuildRequest, authorization: str | None = Header(default=None)):
    user = require_user(authorization)
    known = {c.id for c in current().catalog}
    unknown = [cid for cid in body.component_ids if cid not in known]
    if unknown:
        raise HTTPException(400, f"неизвестные комплектующие: {', '.join(unknown)}")
    # В MySQL id числовые (component_id), в демо-каталоге — строковые
    ids: list = [int(cid.removeprefix("db-")) if cid.startswith("db-") else cid
                 for cid in body.component_ids]
    return current().accounts.save_build(user["id"], body.name.strip() or "Моя сборка",
                                 ids, body.target_budget)


@app.get("/api/me/builds")
def list_my_builds(authorization: str | None = Header(default=None)):
    user = require_user(authorization)
    by_id = {c.id: c for c in current().catalog}
    out = []
    for rec in current().accounts.list_builds(user["id"]):
        ids = [f"db-{i}" if isinstance(i, int) else i for i in rec["component_ids"]]
        ids = [cid for cid in ids if cid in by_id]
        items = []
        total = Decimal(0)
        for cid in dict.fromkeys(ids):
            component = by_id[cid]
            count = ids.count(cid)
            best = component.getBestOffer(now())
            data = component_to_dict(component)
            if component.category == ComponentCategory.MEMORY:
                # Первая запись — исходный комплект, остальные — по одной планке.
                quantity = component.modules_count + count - 1
                data["selected_quantity"] = quantity
                if best:
                    total += best.price / component.modules_count * quantity
            else:
                data["selected_quantity"] = count
                if best:
                    total += best.price * count
            items.append(data)
        out.append({
            "id": rec["id"], "name": rec["name"],
            "target_budget": rec.get("target_budget"),
            "created_at": rec.get("created_at"),
            "updated_at": rec.get("updated_at"),
            "component_ids": ids,
            "items": items,
            "total_price": float(total) if items else None,
        })
    return {"items": out}


class RenameBuildRequest(BaseModel):
    name: str


@app.patch("/api/me/builds/{build_id}")
def rename_my_build(build_id: int, body: RenameBuildRequest,
                    authorization: str | None = Header(default=None)):
    user = require_user(authorization)
    name = body.name.strip()
    if not 1 <= len(name) <= 150:
        raise HTTPException(400, "Введите название от 1 до 150 символов")
    if not current().accounts.rename_build(user["id"], build_id, name):
        raise HTTPException(404, "сохранённая сборка не найдена")
    return {"id": build_id, "name": name}


@app.delete("/api/me/builds/{build_id}")
def delete_my_build(build_id: int, authorization: str | None = Header(default=None)):
    user = require_user(authorization)
    if not current().accounts.delete_build(user["id"], build_id):
        raise HTTPException(404, "сохранённая сборка не найдена")
    return {"status": "ok"}


@app.get("/health")
def health(response: Response, check_storage: bool = False):
    response.headers["Cache-Control"] = "no-store"
    source = current()
    result = {"status": "ok", "components": len(source.catalog), "builds": len(builds),
              "data_source": "db" if source.accounts.account_storage == "mysql" else "memory",
              "account_storage": source.accounts.account_storage}
    if check_storage:
        result["users_table"] = current().accounts.check_users_table()
    return result
