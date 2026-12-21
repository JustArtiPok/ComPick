import { useCallback, useState } from 'react'
import { BuildCardsSkeleton, LoadingError } from '@/components/LoadingViews'
import { useResource } from '@/lib/useResource'
import { useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { moveCardLight } from '@/lib/cardLight'
import { CATEGORY_LABEL, capitalize, formatPrice } from '@/lib/labels'
import type { Recommendation, UsageProfile } from '@/types/api'

const BUDGETS: Record<string, number> = {
  игры: 70_000,
  учёба: 50_000,
  работа: 60_000,
  'монтаж видео': 140_000,
  программирование: 80_000,
}

interface Card {
  profile: UsageProfile
  rec: Recommendation
}

async function loadBuilds(profiles: UsageProfile[], signal: AbortSignal) {
  const responses = await Promise.all(profiles.map((profile) =>
    api.recommendByPurpose(profile.name, BUDGETS[profile.name] ?? 80_000, undefined, signal),
  ))
  const cards: Card[] = []
  responses.forEach(({ items }, index) => {
    if (items.length) cards.push({ profile: profiles[index], rec: items[0] })
  })
  return cards
}

export default function ReadyBuilds() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all')
  const profilesRequest = useResource(api.listProfiles)
  const profiles = profilesRequest.data
  const load = useCallback((signal: AbortSignal) => loadBuilds(profiles ?? [], signal), [profiles])
  const buildsRequest = useResource(profiles ? load : null)
  const cards = buildsRequest.data ?? []
  const loading = profilesRequest.loading || buildsRequest.loading
  const failed = profilesRequest.failed || buildsRequest.failed
  const retry = profilesRequest.failed ? profilesRequest.retry : buildsRequest.retry

  async function openInConfigurator(card: Card) {
    const build = await api.createBuild()
    const componentIds = Object.values(card.rec.build.items)
      .filter((item) => Boolean(item))
      .map((item) => item!.component.id)
    const restored = await api.setBuildComponents(build.id, componentIds)
    sessionStorage.setItem('compick.buildId', restored.id)
    sessionStorage.setItem('compick.budget', String(BUDGETS[card.profile.name] ?? 80_000))
    sessionStorage.setItem('compick.purposes', JSON.stringify([card.profile.name]))
    localStorage.setItem('compick.draft', JSON.stringify({
      componentIds,
      purposes: [card.profile.name],
      budget: BUDGETS[card.profile.name] ?? 80_000,
    }))
    navigate('/configurator')
  }

  const visible = filter === 'all' ? cards : cards.filter((c) => c.profile.name === filter)

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Готовые сборки</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Сборки из каталога под выбранное назначение. Совместимость проверена
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
          className={`cp-action rounded-full px-4 py-2 text-sm transition-colors ${
            filter === 'all'
              ? 'bg-active text-white'
              : 'border border-border text-foreground hover:bg-muted'
          }`}
        >
          Все
        </button>
        {profiles?.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setFilter(p.name)}
            aria-pressed={filter === p.name}
            className={`cp-action rounded-full px-4 py-2 text-sm transition-colors ${
              filter === p.name
                ? 'bg-active text-white'
                : 'border border-border text-foreground hover:bg-muted'
            }`}
          >
            {capitalize(p.name)}
          </button>
        ))}
      </div>

      {failed && <LoadingError message="Не удалось загрузить готовые сборки. Проверьте соединение и повторите попытку." retry={retry} />}
      {loading && <BuildCardsSkeleton />}

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((card) => (
          <article key={card.profile.id} onPointerMove={moveCardLight} className="cp-loaded cp-card rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold text-foreground">
              Сборка: {capitalize(card.profile.name)}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Приоритет — {CATEGORY_LABEL[card.profile.priority_category].toLowerCase()}
            </p>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-2xl font-bold text-foreground">
                {formatPrice(card.rec.total_price)}
              </span>
              <span className="rounded-full bg-positive-tint px-2.5 py-1 text-xs font-medium text-positive">
                Совместимо
              </span>
            </div>
            <button
              type="button"
              onClick={() => openInConfigurator(card)}
              className="cp-action mt-4 w-full rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Открыть в конфигураторе
            </button>
          </article>
        ))}
        {!loading && visible.length === 0 && !failed && (
          <p className="text-sm text-subtle">Под это назначение сборок не нашлось.</p>
        )}
      </div>
    </main>
  )
}
