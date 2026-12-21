import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowUp } from 'lucide-react'
import { useResource } from '@/lib/useResource'
import { LoadingError } from '@/components/LoadingViews'
import { useLocation, useNavigate } from 'react-router'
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
    return { label: 'Демо-цена · требует проверки', cls: 'bg-[#FFF6E5] text-[#B26A00]' }
  const updated = c.price_source?.updated_at
  if (!updated) return null
  const stale = (Date.now() - new Date(updated).getTime()) / 3_600_000 > 30 * 24
  return stale
    ? { label: 'Не актуально', cls: 'bg-[#FFF6E5] text-[#B26A00]' }
    : { label: 'Актуально', cls: 'bg-[#E7F6EC] text-[#1E8E4B]' }
}

const EMPTY_ITEMS: Component[] = []

function CatalogSkeleton() {
  return (
    <div className="mt-3 grid gap-4 xl:grid-cols-2" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="min-w-0 rounded-xl border border-[#E8E9EE] p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="size-20 shrink-0 sm:size-24" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-11/12" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-4 w-2/5" />
            </div>
          </div>
          <div className="mt-3 border-t border-[#F0F1F4] pt-2">
            <Skeleton className="my-3.5 h-4 w-3/4" />
          </div>
          <Skeleton className="mt-5 h-11 w-full rounded-lg" />
        </div>
      ))}
    </div>
  )
}

const inputClass = 'min-h-11 w-full rounded-lg border border-[#E8E9EE] bg-white px-3 py-2 text-sm outline-none focus:border-[#2E44D6]'

function subscribeToScroll(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true })
  return () => window.removeEventListener('scroll', onChange)
}

function BackToTop({ onClick }: { onClick: () => void }) {
  const visible = useSyncExternalStore(subscribeToScroll, () => window.scrollY > 300)
  if (!visible) return null

  return (
    <div className="cp-loaded fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-3 z-30 sm:right-5">
      <button
        type="button"
        onClick={onClick}
        aria-label="Наверх"
        title="Наверх"
        className="cp-action flex size-12 items-center justify-center gap-2 rounded-full bg-[#6246d8] text-sm font-semibold text-white shadow-lg ring-1 ring-white/80 hover:bg-[#5438c5] xl:w-auto xl:px-4"
      >
        <ArrowUp className="size-5" aria-hidden="true" />
        <span className="hidden xl:inline">Наверх</span>
      </button>
    </div>
  )
}

export default function Catalog() {
  const { state, key } = useLocation()
  const query = typeof state?.headerSearch === 'string' ? state.headerSearch : ''
  return <CatalogContent key={query ? key : 'catalog'} initialQuery={query} />
}

function CatalogContent({ initialQuery }: { initialQuery: string }) {
  const navigate = useNavigate()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [tab, setTab] = useState<Category | undefined>(initialQuery ? undefined : 'processor')
  const [q, setQ] = useState(initialQuery)
  const [brand, setBrand] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState('price-asc')
  const [specFilter, setSpecFilter] = useState('')
  const load = useCallback((signal: AbortSignal) => api.listComponents({ category: tab }, signal), [tab])
  const { data, loading, failed, retry } = useResource(load)
  const items = data?.items ?? EMPTY_ITEMS

  function scrollToTop() {
    headingRef.current?.focus({ preventScroll: true })
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  function changeCategory(category: Category) {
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
  const specOptions = useMemo(() => {
    const values = items.map((item) => {
      if (tab === 'processor' || tab === 'motherboard') return item.socket
      if (tab === 'memory') return item.memory_type
      if (tab === 'storage') return item.storage_type
      if (tab === 'power_supply') return item.wattage ? `${item.wattage} Вт` : undefined
      return undefined
    }).filter((value): value is string => Boolean(value))
    return [...new Set(values)].sort()
  }, [items, tab])

  const visible = useMemo(() => {
    const normalizedQuery = q.trim().toLowerCase()
    const filtered = items.filter((item) => {
      const price = item.category === 'memory' ? item.price_per_module : item.best_price
      const spec = tab === 'processor' || tab === 'motherboard' ? item.socket
        : tab === 'memory' ? item.memory_type
          : tab === 'storage' ? item.storage_type
            : tab === 'power_supply' && item.wattage ? `${item.wattage} Вт` : undefined
      return (!normalizedQuery || item.name.toLowerCase().includes(normalizedQuery))
        && (!brand || item.brand === brand)
        && (!minPrice || (price != null && price >= Number(minPrice)))
        && (!maxPrice || (price != null && price <= Number(maxPrice)))
        && (!specFilter || spec === specFilter)
    })
    return filtered.sort((a, b) => {
      const priceA = (a.category === 'memory' ? a.price_per_module : a.best_price) ?? Number.POSITIVE_INFINITY
      const priceB = (b.category === 'memory' ? b.price_per_module : b.best_price) ?? Number.POSITIVE_INFINITY
      if (sort === 'price-desc') return priceB - priceA
      if (sort === 'name') return a.name.localeCompare(b.name, 'ru')
      return priceA - priceB
    })
  }, [items, q, brand, minPrice, maxPrice, specFilter, sort, tab])

  const specLabel = tab === 'processor' || tab === 'motherboard' ? 'Сокет'
    : tab === 'memory' ? 'Тип памяти' : tab === 'storage' ? 'Тип накопителя'
      : tab === 'power_supply' ? 'Мощность' : ''

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight text-[#16181D] focus:outline-none">
        Каталог комплектующих
      </h1>
      <p className="mt-2 max-w-[75ch] text-sm leading-6 text-[#6B6F7B]">
        {tab ? 'Фильтры работают по уже загруженной категории.' : 'Поиск по всем категориям.'} Для памяти показываем цену одной планки; цена магазинного комплекта указана отдельно.
      </p>

      <div className="mt-6 grid min-w-0 gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="h-fit min-w-0 rounded-2xl border border-[#E8E9EE] bg-white p-4">
          <h2 className="px-2 text-sm font-semibold text-[#16181D]">Категории</h2>
          <ul className="mt-2 flex gap-1 overflow-x-auto pb-2 md:block md:space-y-0.5 md:overflow-visible md:pb-0" aria-label="Категории каталога">
            {CATEGORIES.map((category) => (
              <li key={category} className="shrink-0">
                <button type="button" onClick={() => changeCategory(category)} aria-pressed={tab === category}
                  className={`cp-category min-h-11 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-[#2E44D6] md:w-full md:px-2 ${tab === category ? 'bg-[#EEF0FF] font-semibold text-[#2539B8]' : 'text-[#6B6F7B] hover:bg-[#F5F6F8]'}`}>
                  {CATEGORY_PLURAL[category]}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={resetFilters} className="cp-action mt-3 min-h-11 w-full rounded-lg border border-[#E8E9EE] px-3 py-2 text-sm font-medium text-[#16181D] hover:bg-[#F5F6F8]">
            Сбросить фильтры
          </button>
        </aside>

        <section className="min-w-0 rounded-2xl border border-[#E8E9EE] bg-white p-4 sm:p-5" aria-busy={loading}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-medium text-[#6B6F7B] sm:col-span-2 lg:col-span-3">Название
              <input type="search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Например, Ryzen 5" className={`${inputClass} mt-1`} />
            </label>
            <label className="text-xs font-medium text-[#6B6F7B]">Производитель
              <select value={brand} onChange={(event) => setBrand(event.target.value)} className={`${inputClass} mt-1`}>
                <option value="">Все производители</option>
                {brands.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-[#6B6F7B]">Цена от, ₽
              <input type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} className={`${inputClass} mt-1`} />
            </label>
            <label className="text-xs font-medium text-[#6B6F7B]">Цена до, ₽
              <input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} className={`${inputClass} mt-1`} />
            </label>
            {specLabel && (
              <label className="text-xs font-medium text-[#6B6F7B]">{specLabel}
                <select value={specFilter} onChange={(event) => setSpecFilter(event.target.value)} className={`${inputClass} mt-1`}>
                  <option value="">Любой вариант</option>
                  {specOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            )}
            <label className="text-xs font-medium text-[#6B6F7B]">Сортировка
              <select value={sort} onChange={(event) => setSort(event.target.value)} className={`${inputClass} mt-1`}>
                <option value="price-asc">Сначала дешёвые</option>
                <option value="price-desc">Сначала дорогие</option>
                <option value="name">По названию</option>
              </select>
            </label>
          </div>

          {failed && <LoadingError message="Не удалось загрузить детали. Проверьте соединение и повторите запрос." retry={retry} />}
          {!failed && (
            <p className="mt-4 text-sm text-[#6B6F7B]" aria-live="polite">
              {loading ? 'Загружаем модели…' : `Найдено моделей: ${visible.length}`}
            </p>
          )}

          {loading ? <CatalogSkeleton /> : !failed ? (
            <ul className="cp-loaded mt-3 grid gap-4 xl:grid-cols-2">
              {visible.map((component) => {
                const status = freshness(component)
                const isSingleModule = component.category === 'memory' && (component.modules_count ?? 1) === 1
                return (
                  <li key={component.id} onPointerMove={moveCardLight} className="cp-card min-w-0 rounded-xl border border-[#E8E9EE] p-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <ComponentImage src={component.image_url} alt={component.name} category={component.category} className="h-20 w-20 sm:h-24 sm:w-24" />
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => navigate(`/catalog/${component.id}`)} className="cp-model text-left text-sm font-semibold leading-5 text-[#16181D] hover:text-[#2539B8]">
                          {component.name}
                        </button>
                        <p className="mt-1 text-xs leading-5 text-[#6B6F7B]">{specLine(component)}</p>
                        <p className="mt-2 text-base font-semibold text-[#16181D]">
                          {formatPrice(component.category === 'memory' ? component.price_per_module : component.best_price)}
                        </p>
                        {component.category === 'memory' && (
                          <p className="text-xs text-[#6B6F7B]">{isSingleModule ? 'за одну планку' : `за планку · магазинный комплект ${component.modules_count} шт. — ${formatPrice(component.best_price)}`}</p>
                        )}
                        {status && <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>}
                      </div>
                    </div>
                    <details className="mt-3 border-t border-[#F0F1F4] pt-2">
                      <summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-[#2539B8]">Зачем нужна и как сэкономить</summary>
                      <div className="space-y-2 pb-2 text-sm leading-6 text-[#6B6F7B]">
                        <p>{COMPONENT_GUIDES[component.category].purpose}</p>
                        <p>{COMPONENT_GUIDES[component.category].saving}</p>
                      </div>
                    </details>
                    <button type="button" onClick={() => navigate(`/catalog/${component.id}`)} className="cp-action mt-2 min-h-11 w-full rounded-lg border border-[#E8E9EE] px-4 py-2 text-sm font-medium text-[#16181D] hover:bg-[#F5F6F8]">
                      Характеристики и цены
                    </button>
                  </li>
                )
              })}
              {visible.length === 0 && <li className="py-8 text-center text-sm text-[#6B6F7B] sm:col-span-2">По этим фильтрам деталей не нашлось. Сбросьте фильтры и попробуйте снова.</li>}
            </ul>
          ) : null}
        </section>
      </div>
      <BackToTop onClick={scrollToTop} />
    </main>
  )
}
