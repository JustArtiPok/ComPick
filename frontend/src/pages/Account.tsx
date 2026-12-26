import ShareBuild from '@/components/ShareBuild'
import { useEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { BuildCardsSkeleton, LoadingError } from '@/components/LoadingViews'
import { useResource } from '@/lib/useResource'
import { Link, useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { moveCardLight } from '@/lib/cardLight'
import { useAuth } from '@/lib/auth'
import { CATEGORY_LABEL, formatPrice } from '@/lib/labels'
import type { SavedBuild } from '@/types/api'

function RenameDialog({ build, onClose, onSaved }: {
  build: SavedBuild
  onClose: () => void
  onSaved: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(build.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const trimmed = name.trim()
  const canSave = !saving && trimmed.length > 0 && trimmed !== build.name

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector('input')?.select()
    return () => element.close()
  }, [])

  async function save() {
    if (!canSave) return
    setSaving(true)
    setError('')
    try {
      await api.renameMyBuild(build.id, trimmed)
      onSaved()
    } catch {
      setError('Не удалось переименовать сборку. Попробуйте ещё раз.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="rename-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/60"
    >
      <form onSubmit={(event) => { event.preventDefault(); void save() }}>
        <h2 id="rename-title" className="text-lg font-semibold">Переименовать сборку</h2>
        <label className="mt-4 block text-sm">
          Название сборки
          <input
            required maxLength={150} value={name} readOnly={saving}
            onChange={(event) => { setName(event.target.value); setError('') }}
            className="mt-2 min-h-11 w-full rounded-lg border border-border bg-background px-3 focus:border-link"
          />
        </label>
        {error && <p role="alert" className="mt-3 text-sm text-negative">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose}
            className="cp-action min-h-11 rounded-lg border border-border px-3 text-sm hover:bg-muted">
            Отмена
          </button>
          <button type="submit" disabled={!canSave}
            className="cp-action min-h-11 rounded-lg bg-action px-4 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-50">
            {saving ? 'Сохраняем…' : 'Сохранить'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default function Account() {
  const { user, ready, logout } = useAuth()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<SavedBuild | null>(null)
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

      {editing && (
        <RenameDialog
          build={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setNotice('Сборка переименована.')
            retry()
          }}
        />
      )}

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
                  <div className="flex items-center gap-1">
                    <p className="truncate text-base font-semibold text-foreground" title={b.name}>{b.name}</p>
                    <button
                      type="button"
                      title="Переименовать сборку"
                      aria-label={`Переименовать сборку «${b.name}»`}
                      onClick={() => { setNotice(null); setEditing(b) }}
                      className="cp-icon inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-brand-tint hover:text-brand focus-visible:outline-brand"
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                  </div>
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
              <div className="mt-4 flex flex-wrap gap-2">
                <ShareBuild parts={b.items.map(c => ({ id: c.id, quantity: c.selected_quantity ?? 1 }))} />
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
