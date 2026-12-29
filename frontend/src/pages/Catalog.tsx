import FavoriteButton from '@/components/FavoriteButton'
import { useFavorites } from '@/lib/useFavorites'
import { Heart, Scale, X } from 'lucide-react'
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

const COMPARE_LIMIT = 4

type Metric = {
  label: string
  read: (item: Component) => string | number | null | undefined
  unit?: string
  best?: 'min' | 'max'
}

function comparisonRows(items: Component[]) {
  const memory = items[0].category === 'memory'
  const metrics: Metric[] = [
    { label: memory ? 'Цена за планку' : 'Цена', read: catalogPrice, unit: '₽', best: 'min' },
    { label: 'Цена комплекта', read: c => memory ? c.best_price : null, unit: '₽', best: 'min' },
    { label: 'Источник цены', read: c => c.price_source?.store },
    { label: 'Статус цены', read: c => freshness(c)?.label },
    { label: 'Бренд', read: c => c.brand },
    { label: 'Сокет', read: c => c.socket },
    { label: 'Встроенная графика', read: c => c.has_integrated_gpu == null ? null : c.has_integrated_gpu ? 'Есть' : 'Нет' },
    { label: 'TDP', read: c => c.tdp_watts, unit: 'Вт', best: 'min' },
    { label: 'Длина', read: c => c.length_mm, unit: 'мм' },
    { label: 'Тип памяти', read: c => c.memory_type },
    { label: 'Слоты памяти', read: c => c.memory_slots, best: 'max' },
    { label: 'Макс. объём ОЗУ', read: c => c.max_memory_gb, unit: 'ГБ', best: 'max' },
    { label: 'Макс. частота ОЗУ', read: c => c.max_memory_frequency_mhz, unit: 'МГц', best: 'max' },
    { label: 'Тип накопителя', read: c => c.storage_type },
    { label: memory ? 'Объём планки' : 'Объём', read: c => c.capacity_gb, unit: 'ГБ', best: 'max' },
    { label: 'Планок в комплекте', read: c => c.modules_count },
    { label: 'Объём комплекта', read: c => memory && c.capacity_gb && c.modules_count
      ? c.capacity_gb * c.modules_count : null, unit: 'ГБ', best: 'max' },
    { label: 'Частота', read: c => c.frequency_mhz, unit: 'МГц', best: 'max' },
    { label: 'Мощность', read: c => c.wattage, unit: 'Вт', best: 'max' },
  ]
  return metrics.flatMap(({ label, read, unit, best }) => {
    const values = items.map(c => read(c) ?? null)
    if (values.every(value => value === null)) return []
    const numbers = values.filter((v): v is number => typeof v === 'number')
    const winner = best && new Set(numbers).size > 1 ? Math[best](...numbers) : undefined
    return [{ label, values, unit, winner, differs: new Set(values).size > 1 }]
  })
}

function Comparison({ items, clear, remove }: {
  items: Component[]
  clear: () => void
  remove: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [differences, setDifferences] = useState(false)
  const rows = comparisonRows(items).filter(row => !differences || row.differs)
  const category = CATEGORY_PLURAL[items[0].category]
  return (
    <>
      <div className="sticky bottom-3 z-30 mx-auto mt-4 flex w-fit max-w-[calc(100%-3.5rem)] max-sm:ml-0 flex-wrap items-center justify-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-lg">
        <span className="px-2 text-xs font-medium text-foreground" aria-live="polite">
          {category} · {items.length} из {COMPARE_LIMIT}
        </span>
        <button type="button" className="cp-action min-h-11 rounded-xl bg-action px-4 text-sm font-semibold text-white hover:bg-action-hover"
          onClick={() => dialog.current?.showModal()}>
          {items.length === 1 ? 'Показать' : 'Сравнить'}
        </button>
        <button type="button" onClick={clear} className="cp-action min-h-11 rounded-lg px-2 text-xs text-muted-foreground hover:bg-muted">Очистить</button>
      </div>
      <dialog ref={dialog} aria-labelledby="compare-title" onClose={() => setDifferences(false)}
        className="fixed inset-0 m-auto max-h-[88dvh] w-[min(96vw,62rem)] max-w-none overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-xl backdrop:bg-black/55">
        <div className="flex max-h-[87dvh] flex-col">
          <div className="flex items-center justify-between gap-2 px-4 pt-3">
            <h2 id="compare-title" className="text-lg font-bold">Сравнение · {category}</h2>
            <button type="button" aria-label="Закрыть сравнение" className="cp-action grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted" onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3 text-xs">
            {items.length > 1 ? (
              <>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 font-medium">
                  <input type="checkbox" checked={differences} onChange={event => setDifferences(event.target.checked)} />
                  Только различия
                </label>
                <span className="text-muted-foreground">✓ Минимум для цены и TDP, максимум для объёма, частоты, слотов и мощности</span>
              </>
            ) : <p>Выберите ещё одну модель этой категории для сравнения.</p>}
          </div>
          <div className="overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label="Характеристики моделей">
            <table className="w-full border-separate border-spacing-0 text-left text-xs sm:text-sm">
              <thead className="sticky top-0 z-20">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-28 min-w-28 border-b border-border bg-card p-3 text-muted-foreground">Модель</th>
                  {items.map(item => (
                    <th scope="col" key={item.id} className="min-w-40 border-b border-border bg-card p-3 align-top sm:min-w-48">
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <ComponentImage src={item.image_url} alt="" category={item.category} className="size-14" />
                        <button type="button" aria-label={`Убрать из сравнения — ${item.name}`} className="cp-action grid size-9 place-items-center rounded-lg hover:bg-muted"
                          onClick={() => {
                            if (items.length <= 2) setDifferences(false)
                            if (items.length === 1) dialog.current?.close()
                            remove(item.id)
                          }}><X size={16} /></button>
                      </div>
                      <Link className="text-link hover:underline" to={`/catalog/${item.id}`}>{item.name}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.label}>
                    <th scope="row" className="sticky left-0 z-10 border-b border-border bg-card p-3 font-medium text-muted-foreground">{row.label}</th>
                    {row.values.map((value, i) => (
                      <td key={items[i].id} className={`border-b border-border p-3 tabular-nums ${value === row.winner ? 'bg-positive-tint font-semibold text-positive' : ''}`}>
                        {value === row.winner && <span aria-label="Лучшее значение">✓ </span>}
                        {typeof value === 'number' ? row.unit === '₽' ? formatPrice(value) : [value, row.unit].filter(v => v != null).join(' ') : value ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="p-4 text-sm">По доступным характеристикам различий нет.</p>}
          </div>
        </div>
      </dialog>
    </>
  )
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

  const [selections, setSelections] = useState<Partial<Record<Category | 'all', string[]>>>({})
  const group = tab ?? 'all'
  const selected = (selections[group] ?? []).flatMap(id => allItems.filter(item => item.id === id))
  function updateSelection(next: string[]) {
    setSelections(previous => ({ ...previous, [group]: next }))
  }
  function removeSelected(id: string) {
    updateSelection(selected.filter(item => item.id !== id).map(item => item.id))
  }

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
                const compared = selected.some(item => item.id === component.id)
                const restriction = selected.length && selected[0].category !== component.category
                  ? 'Выберите модели одной категории или очистите сравнение'
                  : !compared && selected.length >= COMPARE_LIMIT ? 'Можно сравнить до четырёх моделей' : ''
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
                    <button type="button" aria-pressed={compared} disabled={Boolean(restriction)}
                      title={restriction || undefined}
                      aria-label={`${compared ? 'Убрать из сравнения' : 'Добавить к сравнению'} — ${component.name}`}
                      onClick={() => compared ? removeSelected(component.id) : updateSelection([...selected.map(item => item.id), component.id])}
                      className={`cp-action relative z-20 mt-2 inline-flex min-h-10 items-center gap-2 self-start rounded-lg px-2 text-xs font-medium disabled:opacity-50 ${compared ? 'bg-selected text-link-strong' : 'text-link hover:bg-muted'}`}>
                      <Scale size={16} aria-hidden="true" />
                      {compared ? 'В сравнении' : 'К сравнению'}
                    </button>
                    <details className="relative z-20 mt-1 border-t border-divider pt-2">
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
      {selected.length > 0 && (
        <Comparison items={selected} clear={() => updateSelection([])} remove={removeSelected} />
      )}
      <BackToTop headingRef={headingRef} />
    </main>
  )
}
