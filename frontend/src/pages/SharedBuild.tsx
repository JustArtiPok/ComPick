import { Link, useLocation } from 'react-router'
import ComponentImage from '@/components/ComponentImage'
import { BuildRowsSkeleton, LoadingError } from '@/components/LoadingViews'
import { api } from '@/lib/api'
import { CATEGORY_LABEL, formatPrice } from '@/lib/labels'
import { readParts, sharedRows } from '@/lib/shareBuild'
import { useResource } from '@/lib/useResource'

const loadCatalog = (signal: AbortSignal) => api.listComponents({}, signal)

export default function SharedBuild() {
  const parts = readParts(useLocation().hash)
  const catalog = useResource(parts ? loadCatalog : null)
  const rows = sharedRows(parts ?? [], catalog.data?.items ?? [])
  const total = rows.reduce((sum, row) => sum + (row.price ?? 0), 0)

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Сборка по ссылке</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">
        Только для просмотра. Цены обновляются по каталогу ComPick и могут отличаться от цен в магазинах.
      </p>
      {!parts && <p role="alert" className="text-negative">Ссылка повреждена. Попросите отправителя скопировать её заново.</p>}
      {catalog.failed && <LoadingError message="Не удалось загрузить каталог." retry={catalog.retry} />}
      {catalog.loading && <BuildRowsSkeleton />}
      {catalog.data && (
        <section className="rounded-2xl border border-border bg-card px-4 text-foreground">
          <ul className="divide-y divide-divider">
            {rows.map(({ id, component, quantity, price }) => (
              <li key={id} className="flex flex-wrap items-center gap-3 py-4">
                {component ? (
                  <>
                    <Link to={`/catalog/${encodeURIComponent(id)}`} className="flex min-w-0 flex-auto basis-52 items-center gap-3 hover:text-brand">
                      <ComponentImage src={component.image_url} alt="" category={component.category} className="size-14" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                          {CATEGORY_LABEL[component.category]} · {quantity} {component.category === 'memory' ? 'план.' : 'шт.'}
                        </p>
                        <p className="break-words text-sm font-semibold">{component.name}</p>
                      </div>
                    </Link>
                    <div className="ml-auto text-right text-sm font-semibold">
                      {formatPrice(price)}
                      {component.price_source?.is_demo && <p className="text-xs text-caution">Демо-цена</p>}
                    </div>
                  </>
                ) : <p className="break-all text-sm text-caution">Нет в каталоге · {id} × {quantity}</p>}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-between gap-2 border-t border-divider py-5 font-semibold">
            <span>Итого</span>
            <span>{rows.some(row => row.price == null) ? 'Недостаточно данных' : formatPrice(total)}</span>
          </div>
        </section>
      )}
      <Link to="/configurator" className="cp-action mt-6 inline-block rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover">
        Перейти к своей сборке
      </Link>
    </main>
  )
}
