import { api } from '@/lib/api'
import { useResource } from '@/lib/useResource'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { GLOSSARY } from '@/lib/glossary'

function AccountStorage() {
  const [started, setStarted] = useState(false)
  const { data, loading, failed, retry } = useResource(started ? api.checkStorage : null)
  return (
    <section id="storage" className="mt-4 scroll-mt-24 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold text-foreground">Хранение аккаунтов</h2>
      <div role="status" className="mt-2 space-y-1 text-sm leading-relaxed text-muted-foreground">
        {!started && <p>Проверьте, где хранятся аккаунты и сохранённые сборки.</p>}
        {loading && <p>Проверяем подключение…</p>}
        {failed && <p className="text-negative">Не удалось получить ответ сервера. Повторите проверку позже.</p>}
        {data && (
          <>
            {data.account_storage === 'memory'
              ? <p className="text-caution">Временная память. После перезапуска сервера аккаунты и сборки, созданные в этом режиме, пропадут.</p>
              : data.account_storage === 'mysql'
                ? <p>Сервер использует MySQL для аккаунтов и сохранённых сборок.</p>
                : <p>Сервер пока не сообщает, где хранятся аккаунты.</p>}
            {data.users_table === 'ok' && <p className="text-positive">Таблица пользователей MySQL доступна для чтения.</p>}
            {data.users_table === 'unavailable' && <p className="text-negative">Не удалось подключиться к MySQL.</p>}
            {data.users_table === 'query_failed' && <p className="text-negative">Подключение установлено, но проверить таблицу пользователей не удалось.</p>}
          </>
        )}
      </div>
      <button type="button" disabled={loading} onClick={() => started ? retry() : setStarted(true)}
        className="cp-action mt-3 min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60">
        {started ? 'Проверить ещё раз' : 'Проверить подключение'}
      </button>
    </section>
  )
}

export default function Help() {
  const [q, setQ] = useState('')
  const terms = useMemo(
    () =>
      GLOSSARY.filter(
        (t) =>
          !q ||
          t.term.toLowerCase().includes(q.toLowerCase()) ||
          t.text.toLowerCase().includes(q.toLowerCase()),
      ),
    [q],
  )

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Глоссарий терминов</h1>
      <p className="mt-2 text-sm text-muted-foreground">Короткие пояснения простым языком</p>

      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Найти термин"
        aria-label="Найти термин"
        className="mt-5 w-full rounded-lg border border-border px-3 py-2.5 text-sm outline-none focus:border-link"
      />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {terms.map((t) => (
          <article key={t.term} className="cp-info rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold text-foreground">{t.term}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t.text}</p>
          </article>
        ))}
        {terms.length === 0 && (
          <p className="text-sm text-subtle">Такого термина в глоссарии нет.</p>
        )}
      </div>

      <div className="mt-8 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-foreground">О данных</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Откуда берутся цены, как часто они обновляются и что значит «цена не определена».
        </p>
        <Link
          to="/help/data"
          className="cp-action mt-3 inline-block rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          Читать
        </Link>
      </div>
      <AccountStorage />
    </main>
  )
}
