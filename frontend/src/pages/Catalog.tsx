import FavoriteButton from '@/components/FavoriteButton'
import { useFavorites } from '@/lib/useFavorites'
import { Heart } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import BackToTop from '@/components/BackToTop'
import { useResource } from '@/lib/useResource'
import { LoadingError } from '@/components/LoadingViews'
import { Link, useLocation, useNavigate } from 'react-router'
import { catalogPrice, catalogSpec, selectCatalog, specValues } from '@/lib/catalog'
import { api } from '@/lib/api'
import { moveCardLight } from '@/lib/cardLight'
import { formatPrice, specLine } from '@/lib/labels'
import { COMPONENT_GUIDES } from '@/lib/componentGuides'
import ComponentImage from '@/components/ComponentImage'
import { Skeleton } from '@/components/ui/skeleton'
import type { Category, Component } from '@/types/api'

const CATEGORIES: Category[] = ['processor', 'motherboard', 'memory', 'storage', 'video_card', 'power_supply', 'case']
const CATEGORY_PLURAL: Record<Category, string> = {
  processor: 'Процессоры', motherboard: 'Материнские платы', memory: 'Оперативная память',
  video_card: 'Видеокарты', power_supply: 'Блоки питания', case: 'Корпуса', storage: 'Накопители', cooler: 'Кулеры',
}

function freshness(c: Component) {
  if (c.best_price == null) return null
  if (c.price_source?.is_demo)
    return { label: 'Демо-цена · требует проверки', cls: 'bg-caution-tint text-caution' }
  const updated = c.price_source?.updated_at
  if (!updated) return null
  const stale = (Date.now() - new Date(updated).getTime()) / 3_600_000 > 30 * 24
  return stale
    ? { label: 'Не актуально', cls: 'bg-caution-tint text-caution' }
    : { label: 'Актуально', cls: 'bg-positive-tint text-positive' }
}

const EMPTY_ITEMS: Component[] = []

// Только публичный список товаров. Срок проверяется при входе в категорию.
const CATALOG_TTL_MS = 60_000
const catalogCache = new Map<Category | undefined, { items: Component[]; expiresAt: number }>()

function cachedItems(category: Category | undefined) {
  const now = Date.now()
  const entry = catalogCache.get(category)
  if (entry && entry.expiresAt > now) return entry.items
  const full = catalogCache.get(undefined)
  if (category && full && full.expiresAt > now) {
    return full.items.filter(item => item.category === category)
  }
  return undefined
}

async function loadItems(category: Category | undefined, signal: AbortSignal) {
  const { items } = await api.listComponents({ category }, signal)
  if (!signal.aborted) {
    // Полный ответ для поиска и избранного заменяет старые списки категорий.
    if (!category) catalogCache.clear()
    catalogCache.set(category, { items, expiresAt: Date.now() + CATALOG_TTL_MS })
  }
  return items
}

function CatalogSkeleton() {
  return (
    <div className="mt-3 grid gap-4 xl:grid-cols-2" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="min-w-0 rounded-xl border border-border p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="size-20 shrink-0 sm:size-24" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-11/12" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-4 w-2/5" />
            </div>
          </div>
          <div className="mt-3 border-t border-divider pt-2">
            <Skeleton className="my-3.5 h-4 w-3/4" />
          </div>
          <Skeleton className="mt-5 h-11 w-full rounded-lg" />
        </div>
      ))}
    </div>
  )
}

const inputClass = 'min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-link'

export default function Catalog() {
  const { state, key, search } = useLocation()
  const query = typeof state?.headerSearch === 'string' ? state.headerSearch : ''
  const favorites = new URLSearchParams(search).get('favorites') === '1'
  const category = CATEGORIES.find(value => value === state?.category) ?? 'processor'
  return <CatalogContent key={key} initialQuery={query} favorites={favorites} category={category} />
}

function CatalogContent({ initialQuery, favorites, category }: {
  initialQuery: string
  favorites: boolean
  category: Category
}) {
  const navigate = useNavigate()
  const { ids, toggle, error } = useFavorites()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [tab, setTab] = useState<Category | undefined>(initialQuery || favorites ? undefined : category)
  const [q, setQ] = useState(initialQuery)
  const [brand, setBrand] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState('price-asc')
  const [specFilter, setSpecFilter] = useState('')
  const cached = useMemo(() => cachedItems(tab), [tab])
  const load = useCallback((signal: AbortSignal) => loadItems(tab, signal), [tab])
  const { data, loading, failed, retry } = useResource(cached ? null : load)
  const allItems = cached ?? data ?? EMPTY_ITEMS
  const items = useMemo(() => favorites ? allItems.filter(item => ids.has(item.id)) : allItems,
    [favorites, allItems, ids])

  function changeCategory(category: Category) {
    if (favorites) {
      navigate('/catalog', { state: { category } })
      return
    }
    setTab(category)
    resetFilters()
  }

  function resetFilters() {
    setQ('')
    setBrand('')
    setMinPrice('')
    setMaxPrice('')
    setSpecFilter('')
    setSort('price-asc')
  }

  const brands = useMemo(() => [...new Set(items.map((item) => item.brand))].sort(), [items])
  const spec = catalogSpec(tab)
  const specLabel = spec?.label
  const specOptions = useMemo(() => specValues(items, spec), [items, spec])
  const visible = useMemo(
    () => selectCatalog(items, { q, brand, minPrice, maxPrice, specFilter, sort, spec }),
    [items, q, brand, minPrice, maxPrice, specFilter, sort, spec],
  )

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight text-foreground focus:outline-none">
          {favorites ? 'Избранное' : 'Каталог комплектующих'}
        </h1>
        <Link to={favorites ? '/catalog' : '/catalog?favorites=1'}
          className="cp-action inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-brand hover:bg-brand-tint">
          <Heart size={18} fill={ids.size ? 'currentColor' : 'none'} aria-hidden="true" />
          {favorites ? 'В каталог' : `Избранное · ${ids.size}`}
        </Link>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-negative">{error}</p>}
      <p className="mt-2 max-w-[75ch] text-sm leading-6 text-muted-foreground">
        {favorites ? 'Детали из всех категорий, сохранённые в этом браузере.' : tab ? 'Фильтры работают по уже загруженной категории.' : 'Поиск по всем категориям.'} Для памяти указаны цены за одну планку и за комплект.
      </p>

      <div className="mt-6 grid min-w-0 gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="h-fit min-w-0 rounded-2xl border border-border bg-card p-4">
          <h2 className="px-2 text-sm font-semibold text-foreground">Категории</h2>
          <ul className="mt-2 flex gap-1 overflow-x-auto pb-2 md:block md:space-y-0.5 md:overflow-visible md:pb-0" aria-label="Категории каталога">
            {CATEGORIES.map((category) => (
              <li key={category} className="shrink-0">
                <button type="button" onClick={() => changeCategory(category)} aria-pressed={tab === category}
                  className={`cp-category min-h-11 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-link md:w-full md:px-2 ${tab === category ? 'bg-selected font-semibold text-link-strong' : 'text-muted-foreground hover:bg-muted'}`}>
                  {CATEGORY_PLURAL[category]}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={resetFilters} className="cp-action mt-3 min-h-11 w-full rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
            Сбросить фильтры
          </button>
        </aside>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5" aria-busy={loading}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-medium text-muted-foreground sm:col-span-2 lg:col-span-3">Название
              <input type="search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Например, Ryzen 5" className={`${inputClass} mt-1`} />
            </label>
            <label className="text-xs font-medium text-muted-foreground">Производитель
              <select value={brand} onChange={(event) => setBrand(event.target.value)} className={`${inputClass} mt-1`}>
                <option value="">Все производители</option>
                {brands.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">Цена от, ₽
              <input type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} className={`${inputClass} mt-1`} />
            </label>
            <label className="text-xs font-medium text-muted-foreground">Цена до, ₽
              <input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} className={`${inputClass} mt-1`} />
            </label>
            {specLabel && (
              <label className="text-xs font-medium text-muted-foreground">{specLabel}
                <select value={specFilter} onChange={(event) => setSpecFilter(event.target.value)} className={`${inputClass} mt-1`}>
                  <option value="">Любой вариант</option>
                  {specOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            )}
            <label className="text-xs font-medium text-muted-foreground">Сортировка
              <select value={sort} onChange={(event) => setSort(event.target.value)} className={`${inputClass} mt-1`}>
                <option value="price-asc">Сначала дешёвые</option>
                <option value="price-desc">Сначала дорогие</option>
                <option value="name">По названию</option>
              </select>
            </label>
          </div>

          {failed && <LoadingError message="Не удалось загрузить детали. Проверьте соединение и повторите запрос." retry={retry} />}
          {!failed && (
            <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
              {loading ? 'Загружаем модели…' : `Найдено моделей: ${visible.length}`}
            </p>
          )}

          {loading ? <CatalogSkeleton /> : !failed ? (
            <ul className="cp-loaded mt-3 grid gap-4 xl:grid-cols-2">
              {visible.map((component) => {
                const detailUrl = `/catalog/${component.id}${favorites ? '?favorites=1' : ''}`
                const status = freshness(component)
                const isSingleModule = component.category === 'memory' && (component.modules_count ?? 1) === 1
                return (
                  <li key={component.id} onPointerMove={moveCardLight} className="cp-card relative isolate flex min-w-0 flex-col rounded-xl border border-border p-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <ComponentImage src={component.image_url} alt={component.name} category={component.category} className="h-20 w-20 sm:h-24 sm:w-24" />
                      <div className="min-w-0 flex-1">
                        {/* Область ссылки покрывает карточку. Подсказка и нижняя ссылка остаются поверх неё. */}
                        <Link to={detailUrl} className="cp-model inline-block text-left text-sm font-semibold leading-5 text-foreground after:absolute after:inset-0 after:z-10 after:rounded-xl hover:text-link-strong">
                          {component.name}
                        </Link>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{specLine(component)}</p>
                        <p className="mt-2 text-base font-semibold text-foreground">
                          {formatPrice(catalogPrice(component))}
                        </p>
                        {component.category === 'memory' && (
                          <p className="text-xs text-muted-foreground">{isSingleModule ? 'за одну планку' : `за планку · магазинный комплект ${component.modules_count} шт. — ${formatPrice(component.best_price)}`}</p>
                        )}
                        {status && <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>}
                      </div>
                    </div>
                    <details className="relative z-20 mt-3 border-t border-divider pt-2">
                      <summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-link-strong">Зачем нужна и как сэкономить</summary>
                      <div className="space-y-2 pb-2 text-sm leading-6 text-muted-foreground">
                        <p>{COMPONENT_GUIDES[component.category].purpose}</p>
                        <p>{COMPONENT_GUIDES[component.category].saving}</p>
                      </div>
                    </details>
                    <div className="relative z-20 mt-auto flex gap-2 pt-2">
                      <Link to={detailUrl} className="cp-action flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg border border-border px-2 py-2 text-center text-sm font-medium text-foreground hover:bg-muted">
                        Характеристики и цены
                      </Link>
                      <FavoriteButton item={component} active={ids.has(component.id)} toggle={toggle} />
                    </div>
                  </li>
                )
              })}
              {visible.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground col-span-full">
                {favorites && !items.length
                  ? <Link to="/catalog" className="cp-link text-link">Здесь пока пусто. Откройте каталог и нажмите на сердечко рядом с деталью.</Link>
                  : 'По этим фильтрам деталей не нашлось. Сбросьте фильтры и попробуйте снова.'}
              </li>}
            </ul>
          ) : null}
        </section>
      </div>
      <BackToTop headingRef={headingRef} />
    </main>
  )
}
