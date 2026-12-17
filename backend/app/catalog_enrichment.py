"""Конкретные товарные модификации, локальные фотографии и проверенные цены.

Применяется одинаково к демонстрационному каталогу и к записям MySQL. Ключ —
исходное название модели, поэтому числовые ID записей БД не меняются.
"""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from urllib.parse import quote_plus

from .domain import Availability, Component, MemoryModule, PriceOffer, Store

VERIFIED_AT = datetime(2026, 12, 17)

# name — точное товарное название; capacity и modules относятся к одной
# магазинной единице: одиночной планке или готовому KIT.
MODELS = {
    "AMD Ryzen 5 5600": {"slug": "cpu-ryzen-5-5600"},
    "AMD Ryzen 5 7600": {"slug": "cpu-ryzen-5-7600"},
    "AMD Ryzen 5 7500F": {"slug": "cpu-ryzen-5-7500f"},
    "Intel Core i5-13400F": {"slug": "cpu-i5-13400f"},
    "Intel Core i3-12100F": {"slug": "cpu-i3-12100f"},
    "Intel Core Ultra 5 245K": {"slug": "cpu-ultra-5-245k"},
    "MSI MAG B550 TOMAHAWK": {"slug": "mb-b550-tomahawk"},
    "MSI B450 TOMAHAWK": {"slug": "mb-b450-tomahawk"},
    "MSI PRO B650-S WIFI": {"slug": "mb-b650-s-wifi"},
    "MSI B650 GAMING PLUS WIFI": {"slug": "mb-b650-gaming-plus-wifi"},
    "ASRock A620M-HDV/M.2": {"slug": "mb-a620m-hdv"},
    "MSI PRO B760-P WIFI": {"slug": "mb-b760-p-wifi"},
    "MSI PRO B760-P WIFI DDR4": {"slug": "mb-b760-p-wifi-ddr4"},
    "MSI PRO Z890-P WIFI": {"slug": "mb-z890-p-wifi"},
    "16 ГБ DDR4-3200 (2×8)": {
        "slug": "ram-kf432c16bb-8",
        "name": "Kingston FURY Beast 8 ГБ DDR4-3200 (KF432C16BB/8)",
        "capacity": 8, "modules": 1,
    },
    "32 ГБ DDR4-3200 (2×16)": {
        "slug": "ram-kf432c16bbk2-32",
        "name": "Kingston FURY Beast 32 ГБ DDR4-3200, 2×16 ГБ (KF432C16BBK2/32)",
        "capacity": 16, "modules": 2,
    },
    "32 ГБ DDR5-6000 (2×16)": {
        "slug": "ram-kf560c36bbe-16",
        "name": "Kingston FURY Beast 16 ГБ DDR5-6000 (KF560C36BBE-16)",
        "capacity": 16, "modules": 1,
    },
    "32 ГБ DDR5-6400 (2×16)": {
        "slug": "ram-cmk32gx5m2b6400c32",
        "name": "Corsair Vengeance 32 ГБ DDR5-6400, 2×16 ГБ (CMK32GX5M2B6400C32)",
        "capacity": 16, "modules": 2,
    },
    "64 ГБ DDR5-5200 (4×16)": {
        "slug": "ram-kf552c40bb-32",
        "name": "Kingston FURY Beast 32 ГБ DDR5-5200 (KF552C40BB-32)",
        "capacity": 32, "modules": 1,
    },
    "192 ГБ DDR5-5600 (4×48)": {
        "slug": "ram-cmk96gx5m2b5600c40",
        "name": "Corsair Vengeance 96 ГБ DDR5-5600, 2×48 ГБ (CMK96GX5M2B5600C40)",
        "capacity": 48, "modules": 2,
    },
    "32 ГБ DDR5-7200 (2×16)": {
        "slug": "ram-cmk32gx5m2x7200c34",
        "name": "Corsair Vengeance 32 ГБ DDR5-7200, 2×16 ГБ (CMK32GX5M2X7200C34)",
        "capacity": 16, "modules": 2,
    },
    "GeForce RTX 3050 6GB": {
        "slug": "gpu-rtx3050-stormx", "name": "Palit GeForce RTX 3050 StormX 6GB",
    },
    "MSI GeForce RTX 4060 Ventus 2X 8G": {"slug": "gpu-rtx4060-ventus-2x"},
    "GeForce RTX 4070 SUPER": {
        "slug": "gpu-rtx4070-super-dual", "name": "Palit GeForce RTX 4070 SUPER Dual 12GB",
    },
    "AMD Radeon RX 7600": {
        "slug": "gpu-rx7600-pulse", "name": "Sapphire PULSE Radeon RX 7600 8GB",
    },
    "500W 80+ (учебный заниженный)": {
        "slug": "psu-pf500", "name": "DeepCool PF500 500 Вт",
    },
    "be quiet! System Power 10 550W": {"slug": "psu-system-power-10-550"},
    "650W 80+ Bronze": {"slug": "psu-pf650", "name": "DeepCool PF650 650 Вт"},
    "750W 80+ Gold": {
        "slug": "psu-pure-power-12m-750", "name": "be quiet! Pure Power 12 M 750 Вт",
    },
    "850W 80+ Gold": {
        "slug": "psu-pure-power-12m-850", "name": "be quiet! Pure Power 12 M 850 Вт",
    },
    "Fractal Design Pop Air": {"slug": "case-pop-air"},
    "Montech AIR 100 ARGB": {
        "slug": "case-air-100-argb", "name": "Montech AIR 100 ARGB Black",
    },
    "DeepCool CH370": {"slug": "case-ch370", "name": "DeepCool CH370 Black"},
    "Kingston NV2 500 ГБ (NVMe)": {"slug": "ssd-nv2"},
    "Kingston NV2 1 ТБ (NVMe)": {"slug": "ssd-nv2"},
    "Samsung 870 EVO 1 ТБ (SATA)": {"slug": "ssd-870-evo"},
    "Samsung 990 PRO 2 ТБ (NVMe)": {"slug": "ssd-990-pro"},
    "Seagate BarraCuda 2 ТБ (HDD)": {"slug": "hdd-barracuda"},
}

# Только предложения, для которых получена страница конкретного товара и цена.
# UNKNOWN не превращается в «в наличии»: это отдельный честный статус в UI.
VERIFIED_OFFERS = {
    "500W 80+ (учебный заниженный)": [
        ("Регард", 3600, Availability.IN_STOCK,
         "https://www.regard.ru/product/421781/blok-pitaniia-500w-deepcool-pf500"),
    ],
    "650W 80+ Bronze": [
        ("Ситилинк", 4020, Availability.UNKNOWN,
         "https://www.citilink.ru/product/blok-pitaniya-deepcool-atx-650w-pf650-80-white-20-4pin-apfc-120mm-fan-2091601/"),
    ],
    "32 ГБ DDR5-6000 (2×16)": [
        ("ExtremeComp", 7840, Availability.UNKNOWN,
         "https://extremecomp.ru/product/2018019/pamiat-ddr5-16gb-6000mhz-kingston-kf560c36bbe-16-fury-beast-black-rtl-gaming-pc5-48000-cl36-dimm-288-pin-1-35v-dual-rank-s-radiatorom-ret/"),
    ],
    "32 ГБ DDR5-6400 (2×16)": [
        ("Microless", 28245, Availability.UNKNOWN,
         "https://ru.microless.com/en/product/corsair-vengeance-32gb-2x16gb-ddr5-desktop-memory-kit-6400-mhz-memory-speed-32-40-40-84-tested-latency-1-40v-memory-voltage-xmp-3-0-288-pin-overclock-pmic-black-cmk32gx5m2b6400c32/"),
    ],
}

STORE_IDS = {"Регард": "regard", "Ситилинк": "citilink",
             "ExtremeComp": "extremecomp", "Microless": "microless"}


def _replace_offer(component: Component, store_name: str, price: int,
                   availability: Availability, url: str) -> None:
    old = next((offer for offer in component.offers if offer.store.name == store_name), None)
    if old:
        store = old.store
        component.offers.remove(old)
        store._offers = [offer for offer in store._offers if offer is not old]
    else:
        store = Store(id=STORE_IDS[store_name], name=store_name)
    offer = PriceOffer(
        id=f"verified-{component.id}-{STORE_IDS[store_name]}",
        store=store, component=component, price=Decimal(price),
        availability=availability, updated_at=VERIFIED_AT, is_demo=False, url=url,
    )
    component.offers.append(offer)
    store._offers.append(offer)


def enrich_catalog(catalog: list[Component]) -> list[Component]:
    for component in catalog:
        source_name = component.name
        model = MODELS.get(source_name)
        if model is None:
            continue
        component.name = model.get("name", source_name)
        component.image_url = f"/components/{model['slug']}.webp"
        if isinstance(component, MemoryModule):
            component.capacity_gb = model.get("capacity", component.capacity_gb)
            component.modules_count = model.get("modules", component.modules_count)
        for offer in component.offers:
            offer.is_demo = True
            offer.availability = Availability.UNKNOWN
            # Старые поисковые URL обновляем под конкретную модель. Прямые
            # карточки товаров не заменяем поиском.
            if offer.url and ("/search" in offer.url or "catalog?search" in offer.url):
                base = offer.url.split("?", 1)[0]
                param = "text" if "citilink" in base else "q"
                if "regard" in base:
                    base = "https://www.regard.ru/catalog"
                    param = "search"
                offer.url = f"{base}?{param}={quote_plus(component.name)}"
        for store_name, price, availability, url in VERIFIED_OFFERS.get(source_name, []):
            _replace_offer(component, store_name, price, availability, url)
    return catalog
