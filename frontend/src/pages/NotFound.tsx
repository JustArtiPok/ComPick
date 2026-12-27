import { useEffect } from 'react'
import { ArrowRight, LayoutGrid } from 'lucide-react'
import { Link } from 'react-router'

function Chip() {
  return (
    <svg viewBox="0 0 120 120" className="size-[0.86em] shrink-0" fill="none">
      {[0, 90, 180, 270].map(angle => (
        <g key={angle} transform={`rotate(${angle} 60 60)`} stroke="currentColor" strokeWidth="5" strokeLinecap="round">
          <path d="M32 6v12m14-12v12M60 6v12M74 6v12M88 6v12" />
        </g>
      ))}
      <rect x="15" y="15" width="90" height="90" rx="20" className="fill-brand-tint" stroke="currentColor" strokeWidth="6" />
      <rect x="30" y="30" width="60" height="60" rx="12" fill="#6246d8" />
      <path d="M44 52v6m32-6v6M50 75q10-10 20 0" stroke="white" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

export default function NotFound({ component = false }: { component?: boolean }) {
  const title = component ? 'Комплектующее не найдено' : 'Страница не найдена'
  useEffect(() => {
    const previous = document.title
    document.title = `404 — ${title} | ComPick`
    return () => { document.title = previous }
  }, [title])

  return (
    <main className="cp-loaded relative isolate flex min-h-[calc(100dvh-6rem)] flex-col items-center justify-center overflow-hidden px-5 py-12 text-center text-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute -z-10 size-[min(42rem,100vw)] rounded-full bg-brand-tint opacity-60 blur-3xl" />
      <div aria-hidden="true" className="flex items-center gap-[0.04em] text-[clamp(5rem,27vw,10rem)] font-extrabold leading-none text-brand">
        4<Chip />4
      </div>
      <h1 className="mt-6 text-balance text-2xl font-bold tracking-tight sm:text-4xl">
        <span className="sr-only">Ошибка 404. </span>{title}
      </h1>
      <p className="mt-3 max-w-md text-pretty leading-6 text-muted-foreground">
        {component
          ? 'В каталоге нет детали по этой ссылке. Попробуйте найти похожую модель.'
          : 'Проверьте адрес или вернитесь к подбору комплектующих.'}
      </p>
      <div className="mt-7 flex w-full max-w-xs flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
        <Link to="/" className="cp-action cp-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#6246d8] px-6 text-sm font-semibold text-white shadow-lg shadow-brand/15 hover:bg-[#5438c5]">
          На главную <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link to="/catalog" className="cp-action inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-6 text-sm font-semibold hover:bg-muted">
          <LayoutGrid size={17} aria-hidden="true" /> В каталог
        </Link>
      </div>
    </main>
  )
}
