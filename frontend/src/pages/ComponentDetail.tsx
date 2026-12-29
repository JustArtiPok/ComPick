import FavoriteButton from '@/components/FavoriteButton'
import { useFavorites } from '@/lib/useFavorites'
import NotFound from '@/pages/NotFound'
import { Link, useParams, useSearchParams } from 'react-router'
import { DetailSkeleton, LoadingError } from '@/components/LoadingViews'
import { useComponentDetail } from '@/lib/useResource'
import { CATEGORY_LABEL, formatPrice } from '@/lib/labels'
import { COMPONENT_GUIDES } from '@/lib/componentGuides'
import ComponentImage from '@/components/ComponentImage'
import type { Component } from '@/types/api'

function specs(c: Component): [string, string][] {
  const rows: [string, string][] = []
  if (c.socket) rows.push(['Сокет', c.socket])
  if (c.category === 'processor') {
    if (c.tdp_watts) rows.push(['TDP', `${c.tdp_watts} Вт`])
    if (c.has_integrated_gpu !== undefined)
      rows.push(['Встроенная графика', c.has_integrated_gpu ? 'есть' : 'нет'])
  }
  if (c.memory_type) rows.push(['Тип памяти', c.memory_type])
  if (c.category === 'motherboard') {
    if (c.memory_slots) rows.push(['Слоты памяти', String(c.memory_slots)])
    if (c.max_memory_gb) rows.push(['Макс. объём памяти', `${c.max_memory_gb} ГБ`])
    if (c.max_memory_frequency_mhz)
      rows.push(['Макс. частота памяти', `${c.max_memory_frequency_mhz} МГц`])
  }
  if (c.category === 'memory') {
    if (c.capacity_gb && c.modules_count)
      rows.push(['Комплект', `${c.modules_count} × ${c.capacity_gb} ГБ`])
    if (c.frequency_mhz) rows.push(['Частота', `${c.frequency_mhz} МГц`])
  }
  if (c.category === 'video_card') {
    if (c.length_mm) rows.push(['Длина', `${c.length_mm} мм`])
    if (c.tdp_watts) rows.push(['TDP', `${c.tdp_watts} Вт`])
  }
  if (c.category === 'storage') {
    if (c.storage_type) rows.push(['Тип накопителя', c.storage_type])
    if (c.capacity_gb)
      rows.push(['Ёмкость', c.capacity_gb >= 1000 ? `${c.capacity_gb / 1000} ТБ` : `${c.capacity_gb} ГБ`])
  }
  if (c.wattage) rows.push(['Мощность', `${c.wattage} Вт`])
  rows.push(['Потребление', `${c.power_draw_wt} Вт`])
  return rows
}

function offerStatus(o: { availability: string; is_stale: boolean; is_demo: boolean }) {
  if (o.is_demo)
    return { label: 'Демо-цена · проверить', cls: 'bg-caution-tint text-caution' }
  if (o.availability === 'unknown')
    return { label: 'Наличие не подтверждено', cls: 'bg-caution-tint text-caution' }
  if (o.availability !== 'in_stock')
    return { label: 'Нет в наличии', cls: 'bg-muted text-muted-foreground' }
  if (o.is_stale) return { label: 'Не актуально', cls: 'bg-caution-tint text-caution' }
  return { label: 'В наличии', cls: 'bg-positive-tint text-positive' }
}

function updatedLabel(o: { updated_at: string; is_stale: boolean; is_demo: boolean }) {
  const date = new Date(o.updated_at).toLocaleDateString('ru-RU')
  if (o.is_demo) return `${date} · демонстрационная цена`
  return o.is_stale ? `${date} · не актуально` : `${date} · актуально`
}

export default function ComponentDetail() {
  const { ids, toggle, error } = useFavorites()
  const [params] = useSearchParams()
  const fromFavorites = params.get('favorites') === '1'
  const { id } = useParams<{ id: string }>()
  const { data: item, sortedOffers: offers, failed, notFound, retry } = useComponentDetail(id)

  if (!id || notFound) return <NotFound component />
  if (failed) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8">
        <LoadingError message="Не удалось загрузить информацию о детали." retry={retry} />
        <Link to="/catalog" className="cp-link mt-4 inline-block text-sm text-link hover:underline">
          ← Назад в каталог
        </Link>
      </main>
    )
  }
  if (!item) return <DetailSkeleton />

  return (
    <main className="cp-loaded mx-auto max-w-6xl px-4 py-8">
      <nav className="text-sm text-muted-foreground" aria-label="Хлебные крошки">
        <Link to={fromFavorites ? '/catalog?favorites=1' : '/catalog'} className="cp-link hover:text-foreground">
          {fromFavorites ? 'Избранное' : 'Каталог'}
        </Link>
        {' / '}
        {CATEGORY_LABEL[item.category]}
      </nav>
      <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{item.name}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {CATEGORY_LABEL[item.category]} · {item.brand}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <FavoriteButton item={item} active={ids.has(item.id)} toggle={toggle} labeled />
        <Link to="/catalog?favorites=1" className="cp-link text-sm font-medium text-link">Избранное · {ids.size}</Link>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}

      <section className="mt-5 grid min-w-0 gap-5 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:p-5">
        <ComponentImage fullSize src={item.image_url} alt={item.name} category={item.category} className="h-32 w-32 sm:h-36 sm:w-36" />
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">Зачем нужна эта деталь</h2>
          <p className="mt-2 max-w-[75ch] text-sm leading-6 text-muted-foreground">{COMPONENT_GUIDES[item.category].purpose}</p>
          <p className="mt-2 max-w-[75ch] text-sm leading-6 text-muted-foreground"><span className="font-medium text-foreground">Как сэкономить: </span>{COMPONENT_GUIDES[item.category].saving}</p>
          <p className="mt-2 max-w-[75ch] text-sm leading-6 text-muted-foreground"><span className="font-medium text-foreground">Важно: </span>{COMPONENT_GUIDES[item.category].caution}</p>
        </div>
      </section>

      <div className="mt-6 grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <details className="h-fit min-w-0 rounded-2xl border border-border bg-card p-5">
          <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold text-foreground">Характеристики</summary>
          <dl className="mt-3 divide-y divide-divider">
            {specs(item).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 py-2.5 text-sm">
                <dt className="break-words text-muted-foreground">{k}</dt>
                <dd className="break-words text-right font-medium text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </details>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">Предложения магазинов</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Подтверждённые и демонстрационные цены помечены отдельно. Наличие и стоимость проверяйте на странице товара в магазине
          </p>

          <div className="mt-4 hidden grid-cols-[1fr_0.7fr_0.9fr_1fr_auto] gap-3 border-b border-divider pb-2 text-xs font-medium text-muted-foreground lg:grid">
            <span>Магазин</span>
            <span>Цена</span>
            <span>Наличие</span>
            <span>Обновлено</span>
            <span />
          </div>

          <ul className="divide-y divide-divider">
            {offers.map((o, i) => {
              const s = offerStatus(o)
              const url = o.url
              return (
                <li
                  key={o.store_id}
                  className="cp-row grid grid-cols-1 gap-2 py-3 lg:grid-cols-[1fr_0.7fr_0.9fr_1fr_auto] lg:items-center lg:gap-3"
                >
                  <span className="text-sm font-semibold text-foreground">{o.store_name}</span>
                  <span className="text-sm font-semibold text-foreground">
                    {formatPrice(item.category === 'memory' ? o.price / (item.modules_count ?? 1) : o.price)}
                    {item.category === 'memory' && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {(item.modules_count ?? 1) === 1
                          ? 'за одну планку'
                          : `за планку · магазинный комплект ${item.modules_count} шт. — ${formatPrice(o.price)}`}
                      </span>
                    )}
                    {i === 0 && !o.is_stale && !o.is_demo && (
                      <span className="ml-1 text-xs font-medium text-positive">· лучшая подтверждённая</span>
                    )}
                  </span>
                  <span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>
                      {s.label}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">{updatedLabel(o)}</span>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className={`cp-action w-fit rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        i === 0
                          ? 'bg-action text-white hover:bg-action-hover'
                          : 'border border-border text-foreground hover:bg-muted'
                      }`}
                    >
                      {o.availability === 'unknown' ? 'Найти в магазине' : 'К товару в магазине'}
                    </a>
                  ) : (
                    <span />
                  )}
                </li>
              )
            })}
            {offers.length === 0 && (
              <li className="py-6 text-center text-sm text-subtle">
                Предложений магазинов пока нет — цена не определена.
              </li>
            )}
          </ul>
          <p className="mt-3 text-xs text-subtle">
            Кнопка откроет страницу товара в магазине в новой вкладке
          </p>
        </section>
      </div>
    </main>
  )
}
