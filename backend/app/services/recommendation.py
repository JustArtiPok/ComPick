from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
import math

from ..domain import (
    Build,
    BuildItem,
    CompatibilityStatus,
    Component,
    ComponentCategory,
    UsageProfile,
)
from .compatibility import CompatibilityService


@dataclass
class RecommendedBuild:
    build: Build
    total_price: Decimal
    compatible: bool
    score: int = 0


PROFILE_PRIORITIES = {
    "gaming": {ComponentCategory.VIDEO_CARD, ComponentCategory.PROCESSOR},
    "study": {ComponentCategory.PROCESSOR, ComponentCategory.STORAGE},
    "work": {ComponentCategory.MEMORY, ComponentCategory.PROCESSOR},
    "video": {
        ComponentCategory.PROCESSOR,
        ComponentCategory.MEMORY,
        ComponentCategory.VIDEO_CARD,
    },
    "dev": {ComponentCategory.PROCESSOR, ComponentCategory.MEMORY},
}


class RecommendationService:
    def __init__(self, catalog: list[Component], compatibility: CompatibilityService):
        self.catalog = catalog
        self.compatibility = compatibility
        self._candidate_cache: list[Build] | None = None

    def _by_category(self, category: ComponentCategory) -> list[Component]:
        return [c for c in self.catalog if c.category == category]

    def _candidates(self) -> list[Build]:
        """Совместимые заготовки строятся один раз и затем переиспользуются."""
        if self._candidate_cache is not None:
            return self._candidate_cache

        cpus = self._by_category(ComponentCategory.PROCESSOR)
        mbs = self._by_category(ComponentCategory.MOTHERBOARD)
        rams = self._by_category(ComponentCategory.MEMORY)
        gpus = self._by_category(ComponentCategory.VIDEO_CARD)
        psus = self._by_category(ComponentCategory.POWER_SUPPLY)
        storages = self._by_category(ComponentCategory.STORAGE)
        now = datetime.now()
        builds = []
        n = 0
        for cpu in cpus:
            for mb in mbs:
                if getattr(mb, "socket", None) != getattr(cpu, "socket", None):
                    continue
                for ram in rams:
                    if getattr(ram, "memory_type", None) != getattr(mb, "memory_type", None):
                        continue
                    for gpu in gpus:
                        for psu in psus:
                            for storage in storages:
                                n += 1
                                b = Build(id=f"cand-{n}")
                                for c in (cpu, mb, ram, gpu, psu):
                                    b.setComponent(c, c.getBestOffer(now))
                                b.addStorage(storage, storage.getBestOffer(now))
                                builds.append(b)
        self._candidate_cache = builds
        return builds

    @staticmethod
    def _copy_build(source: Build) -> Build:
        target = Build(id=source.id, name=source.name)
        target.items = {
            cat: BuildItem(component=item.component, offer=item.offer, quantity=item.quantity)
            for cat, item in source.items.items()
        }
        target.storage_items = [
            BuildItem(component=item.component, offer=item.offer, quantity=item.quantity)
            for item in source.storage_items
        ]
        return target

    def _constrained_candidates(
        self,
        required_components: list[Component] | None,
        memory_capacity_gb: int | None,
    ) -> list[Build]:
        required = required_components or []
        result = []
        for base in self._candidates():
            if any(
                category != ComponentCategory.STORAGE
                and getattr(base.getComponent(category), "id", None) != component.id
                for component in required
                for category in [component.category]
            ):
                continue
            if any(
                component.category == ComponentCategory.STORAGE
                and all(item.component.id != component.id for item in base.storage_items)
                for component in required
            ):
                continue

            build = self._copy_build(base)
            if memory_capacity_gb is not None:
                memory_item = build.items.get(ComponentCategory.MEMORY)
                motherboard = build.getComponent(ComponentCategory.MOTHERBOARD)
                if memory_item is None or motherboard is None:
                    continue
                memory = memory_item.component
                kit_size = max(1, memory.modules_count)
                kits = math.ceil(memory_capacity_gb / (memory.capacity_gb * kit_size))
                modules = kits * kit_size
                total_capacity = modules * memory.capacity_gb
                if total_capacity != memory_capacity_gb:
                    continue
                if modules > motherboard.memory_slots or total_capacity > motherboard.max_memory_gb:
                    continue
                memory_item.quantity = modules
            result.append(build)
        return result

    @staticmethod
    def _profiles(profile: UsageProfile | list[UsageProfile] | None) -> list[UsageProfile]:
        if profile is None:
            return []
        return profile if isinstance(profile, list) else [profile]

    def _rank(self, builds: list[RecommendedBuild],
              profile: UsageProfile | list[UsageProfile] | None = None,
              priorities: list[ComponentCategory] | None = None,
              budget: Decimal | None = None) -> list[RecommendedBuild]:
        profiles = self._profiles(profile)
        priority_categories = {
            category
            for selected_profile in profiles
            for category in PROFILE_PRIORITIES.get(
                selected_profile.id, {selected_profile.priority_category},
            )
        }
        for rb in builds:
            score = sum(3 for cat in rb.build.items if cat in priority_categories)
            score += sum(2 for cat in (priorities or []) if cat in rb.build.items)
            rb.score = score
        if budget is not None:
            def key(rb: RecommendedBuild):
                gap = budget - rb.total_price
                bucket = int(gap // 5000)
                priority_price = Decimal(0)
                for cat in priority_categories:
                    item = rb.build.items.get(cat)
                    if item is not None and item.getPrice() is not None:
                        priority_price += item.getPrice()
                return (not rb.compatible, bucket, -priority_price, -rb.total_price)
            return sorted(builds, key=key)
        return sorted(builds, key=lambda rb: (-rb.score, rb.total_price))

    def recommendByBudget(self, budget: Decimal, limit: int = 3) -> list[RecommendedBuild]:
        result = []
        for build in self._candidates():
            total = build.getTotalPrice()
            if total is None or total > budget:
                continue
            check = self.compatibility.checkCompatibility(build)
            if check.status == CompatibilityStatus.INCOMPATIBLE:
                continue
            result.append(RecommendedBuild(build=build, total_price=total,
                                           compatible=check.isCompatible()))
        return self._rank(result, budget=budget)[:limit]

    def recommendByPurpose(self, profile: UsageProfile | list[UsageProfile],
                           budget: Decimal | None = None,
                           priorities: list[ComponentCategory] | None = None,
                           limit: int = 3,
                           required_components: list[Component] | None = None,
                           memory_capacity_gb: int | None = None) -> list[RecommendedBuild]:
        """Подбор с учётом назначений, закреплённых деталей и желаемого объёма ОЗУ."""
        result = []
        candidates = self._constrained_candidates(required_components, memory_capacity_gb)
        for build in candidates:
            total = build.getTotalPrice()
            if total is None or (budget is not None and total > budget):
                continue
            check = self.compatibility.checkCompatibility(build)
            if check.status == CompatibilityStatus.INCOMPATIBLE:
                continue
            result.append(RecommendedBuild(build=build, total_price=total,
                                           compatible=check.isCompatible()))
        return self._rank(result, profile=profile, priorities=priorities,
                          budget=budget)[:limit]
