import { useEffect, useState } from 'react'
import { BuildCardsSkeleton, LoadingError } from '@/components/LoadingViews'
import { useResource } from '@/lib/useResource'
import { Link, useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { moveCardLight } from '@/lib/cardLight'
import { useAuth } from '@/lib/auth'
import { CATEGORY_LABEL, formatPrice } from '@/lib/labels'
import type { SavedBuild } from '@/types/api'

export default function Account() {
  const { user, ready, logout } = useAuth()
  const navigate = useNavigate()
  const [notice, setNotice] = useState<string | null>(null)
  const { data, failed, retry } = useResource(user ? api.listMyBuilds : null)
  const builds = data?.items

  useEffect(() => {
    if (ready && !user) navigate('/login', { state: { next: '/account' }, replace: true })
  }, [user, ready, navigate])

  async function openInConfigurator(saved: SavedBuild) {
    // Материализуем сохранённую сборку через обычные эндпоинты конфигуратора
    const build = await api.createBuild()
    for (const cid of saved.component_ids) {
      await api.addComponent(build.id, cid).catch(() => {})
    }
    sessionStorage.setItem('compick.buildId', build.id)
    if (saved.target_budget) sessionStorage.setItem('compick.budget', String(saved.target_budget))
    navigate('/configurator')
  }

  async function handleDelete(id: number) {
    await api.deleteMyBuild(id)
    setNotice('Сборка удалена.')
    retry()
  }

  if (!user) return <main className="mx-auto max-w-6xl px-4 py-8"><BuildCardsSkeleton saved /></main>

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Личный кабинет</h1>
          <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => { void logout().then(() => navigate('/')) }}
          className="cp-action rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          Выйти
        </button>
      </div>

      {notice && (
        <p role="status" className="mt-4 rounded-lg bg-positive-tint px-3 py-2 text-sm text-positive">
          {notice}
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold text-foreground">Мои сборки</h2>
      {failed ? (
        <LoadingError message="Не удалось загрузить сохранённые сборки." retry={retry} />
      ) : !builds ? (
        <BuildCardsSkeleton saved />
      ) : builds.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">Пока пусто. Соберите ПК и нажмите «Сохранить».</p>
          <Link
            to="/configurator"
            className="cp-action mt-4 inline-block rounded-xl bg-action px-5 py-2.5 text-sm font-semibold text-white hover:bg-action-hover"
          >
            Открыть конфигуратор
          </Link>
        </div>
      ) : (
        <ul className="cp-loaded mt-4 grid gap-4 md:grid-cols-2">
          {builds.map((b) => (
            <li key={b.id} onPointerMove={moveCardLight} className="cp-card rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-foreground">{b.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {b.created_at && (
                      <time dateTime={b.created_at}>Создана {new Date(b.created_at).toLocaleDateString('ru-RU')} · </time>
                    )}
                    {b.items.length} шт.
                  </p>
                  {b.updated_at && b.updated_at !== b.created_at && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Изменена <time dateTime={b.updated_at}>
                        {new Date(b.updated_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                      </time>
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-lg font-bold text-foreground">
                  {formatPrice(b.total_price)}
                </span>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                {b.items.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span>
                      {CATEGORY_LABEL[c.category]}
                      {(c.selected_quantity ?? 1) > 1 && ` · ${c.selected_quantity} ${c.category === 'memory' ? 'план.' : 'шт.'}`}
                    </span>
                    <span className="truncate text-foreground">{c.name}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => openInConfigurator(b)}
                  className="cp-action flex-1 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover"
                >
                  Открыть
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b.id)}
                  className="cp-action rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-muted"
                >
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
