import NotFound from '@/pages/NotFound'
import { useCallback, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useResource } from '@/lib/useResource'
import { LoadingError } from '@/components/LoadingViews'
import { api } from '@/lib/api'
import { CATEGORY_LABEL, formatPrice, specLine } from '@/lib/labels'
import ComponentImage from '@/components/ComponentImage'
import { Skeleton } from '@/components/ui/skeleton'
import type { Build, Category, Component } from '@/types/api'

type Compat = 'ok' | 'unknown' | 'bad'

interface Candidate {
  component: Component
  compat: Compat
}

function requirement(build: Build, category: Category): string | null {
  const cpu = build.items.processor?.component
  const mb = build.items.motherboard?.component
  if (category === 'memory' && mb) return `Нужна оперативная память ${mb.memory_type}`
  if (category === 'processor' && mb) return `Нужен сокет ${mb.socket}`
  if (category === 'motherboard' && cpu) return `Нужен сокет ${cpu.socket}`
  if (category === 'power_supply') {
    const load = Object.values(build.items).reduce(
      (sum, item) => sum + (item?.component.power_draw_wt ?? 0),
      0,
    )
    return load > 0 ? `Нагрузка сборки ~${load} Вт — с запасом 20–30 %` : null
  }
  return null
}

function compatLabel(compat: Compat) {
  if (compat === 'ok') return 'Подходит'
  if (compat === 'unknown') return 'Не подтверждается'
  return 'Не подходит'
}

function CandidatesSkeleton() {
  return (
    <div role="status" className="mt-4 divide-y divide-divider">
      <span className="sr-only">Проверяем совместимость деталей…</span>
      <Skeleton className="mb-4 h-5 w-48 max-w-full" />
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="grid gap-3 py-4 lg:grid-cols-[1.3fr_0.9fr_0.9fr_0.6fr_auto] lg:items-center">
          <div className="flex items-center gap-3">
            <Skeleton className="size-16 shrink-0" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4" /><Skeleton className="h-4 w-2/3" /></div>
          </div>
          <Skeleton className="h-5 w-24 max-w-full" />
          <Skeleton className="h-5 w-20 max-w-full" />
          <Skeleton className="h-4 w-16 max-w-full" />
          <div className="flex gap-2"><Skeleton className="h-11 w-24" /><Skeleton className="h-11 w-24" /></div>
        </div>
      ))}
    </div>
  )
}

const EMPTY_CANDIDATES: Candidate[] = []

export default function ReplaceComponent() {
  const { category } = useParams<{ category: Category }>()
  const buildId = sessionStorage.getItem('compick.buildId')
  if (!category || !Object.prototype.hasOwnProperty.call(CATEGORY_LABEL, category)) return <NotFound />
  if (!buildId) return <Navigate to="/configurator" replace />
  return <Replacement key={category} category={category} buildId={buildId} />
}

function Replacement({ category, buildId }: { category: Category; buildId: string }) {
  const navigate = useNavigate()
  const [onlyFitting, setOnlyFitting] = useState(true)
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const loadBuild = useCallback((signal: AbortSignal) => api.getBuild(buildId, signal), [buildId])
  const buildRequest = useResource(loadBuild)
  const build = buildRequest.data
  const loadCandidates = useCallback(
    (signal: AbortSignal) => api.listBuildCandidates(build?.id ?? buildId, category, signal),
    [build, buildId, category],
  )
  const options = useResource(build ? loadCandidates : null)
  const loading = buildRequest.loading || options.loading
  const failed = buildRequest.failed || options.failed
  const candidates: Candidate[] = options.data?.items ?? EMPTY_CANDIDATES
  const error = buildRequest.failed
    ? 'Не удалось получить сборку. Повторите запрос или вернитесь в «Мою сборку».'
    : options.failed ? 'Не удалось загрузить варианты замены. Повторите запрос.' : actionError

  const currentItem = build?.items[category]
  const isMultiStorage = category === 'storage'
  const visible = useMemo(
    () => (onlyFitting ? candidates.filter((candidate) => candidate.compat !== 'bad') : candidates),
    [candidates, onlyFitting],
  )
  const compared = useMemo(
    () => compareIds
      .map((id) => candidates.find((candidate) => candidate.component.id === id))
      .filter((candidate): candidate is Candidate => Boolean(candidate)),
    [compareIds, candidates],
  )

  async function choose(candidate: Candidate) {
    if (!build || candidate.compat === 'bad') return
    setBusy(true)
    try {
      const response = await api.addComponent(build.id, candidate.component.id)
      if (response.saved) {
        navigate('/configurator')
      } else {
        navigate('/configurator', {
          state: { rejected: { [category]: { component: candidate.component, warnings: response.compatibility.warnings } } },
        })
      }
    } catch {
      setActionError('Сервер недоступен — деталь не заменена. Текущая сборка сохранена.')
      setBusy(false)
    }
  }

  function toggleCompare(componentId: string) {
    setCompareIds((current) => {
      if (current.includes(componentId)) return current.filter((id) => id !== componentId)
      return current.length < 2 ? [...current, componentId] : [current[1], componentId]
    })
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <nav className="text-sm text-muted-foreground" aria-label="Хлебные крошки">
        <Link to="/configurator" className="cp-link hover:text-foreground">Моя сборка</Link>
        {' / Замена детали'}
      </nav>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
        {CATEGORY_LABEL[category]}
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {loading ? 'Проверяем совместимость деталей…' : failed ? 'Проверка совместимости не завершена.' : 'Совместимость проверена с вашей сборкой. Можно сравнить две детали перед заменой.'}
      </p>

      <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="h-fit min-w-0 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">Ваша сборка</h2>
          {build ? (
            <>
              <ul className="mt-3 space-y-1.5 break-words text-sm leading-6 text-muted-foreground">
                {build.items.processor && <li>Процессор: {build.items.processor.component.name}</li>}
                {build.items.motherboard && <li>Плата: {build.items.motherboard.component.name}</li>}
                {(build.storage_items ?? []).length > 0 && (
                  <li>
                    Накопители: {build.storage_items!.map((item) =>
                      `${item.component.name}${(item.quantity ?? 1) > 1 ? ` × ${item.quantity}` : ''}`,
                    ).join(' + ')}
                  </li>
                )}
                {requirement(build, category) && (
                  <li className="font-medium text-negative">{requirement(build, category)}</li>
                )}
              </ul>
              <p className="mt-4 border-t border-divider pt-3 text-base font-bold text-foreground">
                Итого {formatPrice(build.total_price)}
              </p>
            </>
          ) : loading ? (
            <Skeleton className="mt-3 h-24 w-full" />
          ) : <p className="mt-3 text-sm text-muted-foreground">Данные недоступны</p>}
        </aside>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5" aria-busy={loading}>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOnlyFitting(true)}
              aria-pressed={onlyFitting}
              className={`cp-action min-h-11 rounded-full px-4 py-2 text-sm transition-colors ${
                onlyFitting ? 'bg-active text-white' : 'border border-border text-foreground hover:bg-muted'
              }`}
            >
              Только подходящие
            </button>
            <button
              type="button"
              onClick={() => setOnlyFitting(false)}
              aria-pressed={!onlyFitting}
              className={`cp-action min-h-11 rounded-full px-4 py-2 text-sm transition-colors ${
                !onlyFitting ? 'bg-active text-white' : 'border border-border text-foreground hover:bg-muted'
              }`}
            >
              Все
            </button>
          </div>

          {error && (
            <LoadingError message={error} retry={() => {
              setCompareIds([])
              setActionError(null)
              if (options.failed) options.retry()
              else buildRequest.retry()
            }} />
          )}

          {loading ? <CandidatesSkeleton /> : !failed && (
            <>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                Для сравнения выбрано: {compareIds.length} из 2
              </p>
              {compared.length === 2 && (
                <details open className="mt-3 rounded-xl border border-border bg-inset p-4">
                  <summary className="min-h-11 cursor-pointer text-sm font-semibold text-foreground">
                    Сравнение характеристик
                  </summary>
                  <div className="mt-3 min-w-0">
                    <div className="grid grid-cols-[minmax(72px,0.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 border-b border-border pb-3 text-xs font-semibold text-foreground">
                      <span>Параметр</span>
                      {compared.map((candidate) => <span key={candidate.component.id} className="break-words">{candidate.component.name}</span>)}
                    </div>
                    {[
                      ['Характеристики', ...compared.map((candidate) => specLine(candidate.component))],
                      ['Цена', ...compared.map((candidate) => formatPrice(candidate.component.best_price))],
                      ['Потребление', ...compared.map((candidate) => `${candidate.component.power_draw_wt} Вт`)],
                      ['Совместимость', ...compared.map((candidate) => compatLabel(candidate.compat))],
                    ].map(([label, first, second]) => (
                      <div key={label} className="grid grid-cols-[minmax(72px,0.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 border-b border-border py-3 text-xs leading-5 last:border-0">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="break-words text-foreground">{first}</span>
                        <span className="break-words text-foreground">{second}</span>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              <div className="mt-4 hidden grid-cols-[1.3fr_0.9fr_0.9fr_0.6fr_auto] gap-3 border-b border-divider pb-2 text-xs font-medium text-muted-foreground lg:grid">
                <span>Деталь</span>
                <span>Совместимость</span>
                <span>Лучшая цена</span>
                <span>К сборке</span>
                <span />
              </div>

              <ul className="cp-loaded divide-y divide-divider">
                {visible.map((candidate) => {
                  const isCurrent = !isMultiStorage && candidate.component.id === currentItem?.component.id
                  const delta =
                    !isMultiStorage && category !== 'memory' && candidate.component.best_price != null && currentItem?.price != null
                      ? candidate.component.best_price - currentItem.price
                      : null
                  const isCompared = compareIds.includes(candidate.component.id)
                  return (
                    <li
                      key={candidate.component.id}
                      className="cp-row grid min-w-0 grid-cols-1 gap-3 py-4 lg:grid-cols-[1.3fr_0.9fr_0.9fr_0.6fr_auto] lg:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <ComponentImage src={candidate.component.image_url} alt={candidate.component.name} category={candidate.component.category} className="h-16 w-16" />
                        <span className="min-w-0 break-words text-sm font-semibold text-foreground">{candidate.component.name}</span>
                      </div>
                      <span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          candidate.compat === 'ok'
                            ? 'bg-positive-tint text-positive'
                            : candidate.compat === 'unknown'
                              ? 'bg-caution-tint text-caution'
                              : 'bg-negative-tint text-negative'
                        }`}>
                          {compatLabel(candidate.compat)}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        {candidate.component.best_price != null ? (
                          <>
                            {formatPrice(category === 'memory' ? candidate.component.price_per_module : candidate.component.best_price)}
                            {category === 'memory' && (
                              <span className="block text-xs font-normal text-muted-foreground">
                                {(candidate.component.modules_count ?? 1) === 1
                                  ? 'за одну планку'
                                  : `за планку · магазинный комплект ${candidate.component.modules_count} шт. — ${formatPrice(candidate.component.best_price)}`}
                              </span>
                            )}
                            {candidate.component.price_source && (
                              <span className="block text-xs font-normal text-muted-foreground">{candidate.component.price_source.store}</span>
                            )}
                          </>
                        ) : 'Цена не определена'}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {isCurrent
                          ? 'текущая'
                          : delta != null && delta !== 0
                            ? `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('ru-RU')} ₽`
                            : '—'}
                      </span>
                      <span className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-pressed={isCompared}
                          onClick={() => toggleCompare(candidate.component.id)}
                          className={`cp-action min-h-11 rounded-lg border px-3 py-2 text-xs font-medium ${
                            isCompared ? 'border-link bg-selected text-link-strong' : 'border-border text-foreground hover:bg-muted'
                          }`}
                        >
                          Сравнить
                        </button>
                        <button
                          type="button"
                          disabled={isCurrent || candidate.compat === 'bad' || busy}
                          onClick={() => choose(candidate)}
                          className={`cp-action min-h-11 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                            isCurrent || candidate.compat === 'bad'
                              ? 'cursor-not-allowed border border-border text-subtle'
                              : 'bg-action text-white hover:bg-action-hover'
                          }`}
                        >
                          {busy ? 'Сохраняем…' : isMultiStorage ? 'Добавить' : 'Выбрать'}
                        </button>
                      </span>
                    </li>
                  )
                })}
                {visible.length === 0 && !error && (
                  <li className="py-6 text-center text-sm text-subtle">
                    Подходящих деталей нет — переключите фильтр на «Все».
                  </li>
                )}
              </ul>
            </>
          )}

          <p className="mt-4 border-t border-divider pt-3 text-xs leading-relaxed text-subtle">
            «Не подходит»: деталь несовместима со сборкой. «Не подтверждается»: данных о
            совместимости нет — уточните у магазина.
          </p>
        </section>
      </div>
    </main>
  )
}
