import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { GLOSSARY } from '@/lib/glossary'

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
    </main>
  )
}
