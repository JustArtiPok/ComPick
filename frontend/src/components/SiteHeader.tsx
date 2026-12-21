import { useEffect, useState } from 'react'
import { Menu, Search, UserRound, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import ThemeToggle from '@/components/ThemeToggle'
import ComponentImage from '@/components/ComponentImage'
import { LoadingError } from '@/components/LoadingViews'
import { Skeleton } from '@/components/ui/skeleton'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { api } from '@/lib/api'
import { formatPrice } from '@/lib/labels'
import type { Component } from '@/types/api'
import { useAuth } from '@/lib/auth'

const NAV = [
  { to: '/configurator', label: 'Конфигуратор' },
  { to: '/catalog', label: 'Каталог' },
  { to: '/help', label: 'Справка' },
]

function SearchSuggestions({ query }: { query: string }) {
  const [items, setItems] = useState<Component[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      api.listComponents({ q: query }, controller.signal)
        .then(({ items }) => { if (!controller.signal.aborted) setItems(items.slice(0, 5)) })
        .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, attempt])

  if (failed) {
    return <LoadingError message="Не удалось загрузить подсказки." retry={() => {
      setFailed(false)
      setAttempt((value) => value + 1)
    }} />
  }
  if (!items) {
    return (
      <div role="status" className="mt-2">
        <span className="sr-only">Ищем комплектующие…</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 p-2">
            <Skeleton className="size-11 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-5/6" /><Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (!items.length) return <p role="status" className="mt-3 text-sm">Ничего не найдено</p>

  return (
    <ul className="cp-loaded mt-2">
      {items.map((item) => (
        <li key={item.id}>
          <Link to={`/catalog/${item.id}`} className="cp-suggestion flex items-center gap-3 rounded-lg p-2 text-sm hover:bg-brand-tint focus-visible:outline-brand">
            <ComponentImage src={item.image_url} alt="" category={item.category} className="size-11" />
            <span className="min-w-0 break-words">
              {item.name}
              <span className="block text-xs text-control">
                {item.category === 'memory' ? `${formatPrice(item.price_per_module)} за планку` : formatPrice(item.best_price)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function SearchForm() {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const query = value.trim()

  return (
    <form className="cp-search" role="search" onSubmit={(event) => {
      event.preventDefault()
      if (query) navigate('/catalog', { state: { headerSearch: query } })
    }}>
      <div className="flex gap-2">
        <input
          type="search"
          aria-label="Название комплектующего"
          placeholder="Например, RTX 4060"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-[#e9e7f1] dark:border-border px-3 outline-none focus:border-brand sm:text-sm"
        />
        <button type="submit" disabled={!query} className="cp-action min-h-11 rounded-lg bg-[#6246d8] px-3 text-sm text-white disabled:opacity-50">
          Найти
        </button>
      </div>
      {query && <SearchSuggestions key={query} query={query} />}
    </form>
  )
}

export default function SiteHeader() {
  const location = useLocation()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `cp-tab flex h-[73px] items-center whitespace-nowrap border-b-2 px-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
      isActive
        ? 'border-transparent font-medium text-brand'
        : 'border-transparent text-[#6f7080] dark:text-muted-foreground'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-[#e9e7f1] dark:border-border bg-[#fbfaff]/95 dark:bg-[#141621]/95 backdrop-blur">
      <div className="mx-auto flex h-[73px] max-w-[1440px] items-center gap-1 px-2 min-[360px]:px-3 min-[420px]:px-5 sm:gap-3 sm:px-8 lg:px-12">
        <NavLink
          to="/"
          aria-label="ComPick — на главную"
          className="cp-brand flex shrink-0 items-center gap-1 min-[360px]:gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          onClick={() => setOpen(false)}
        >
          <img src="/compick-mark.webp" alt="" width="40" height="40" className="size-8 object-contain min-[360px]:size-10" />
          <span className="text-base min-[360px]:text-xl font-bold tracking-[-0.035em] text-[#17192a] dark:text-foreground">ComPick</span>
        </NavLink>

        <nav aria-label="Основная навигация" className="hidden min-w-0 flex-1 items-center justify-center gap-8 md:flex">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkCls}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-0 min-[420px]:gap-1.5 md:ml-0">
          <ThemeToggle />
          <Popover key={location.key} onOpenChange={(show) => { if (show) setOpen(false) }}>
            <PopoverTrigger
              aria-label="Поиск по каталогу"
              title="Поиск по каталогу"
              className="cp-icon flex size-11 items-center justify-center rounded-full text-control transition hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Search size={19} aria-hidden />
            </PopoverTrigger>
            <PopoverContent
              aria-label="Поиск по каталогу"
              align="end"
              collisionPadding={12}
              className="max-h-[var(--radix-popover-content-available-height)] w-[min(26rem,calc(100vw-24px))] overflow-y-auto rounded-xl border-[#e9e7f1] dark:border-border bg-card p-3 text-[#17192a] dark:text-foreground"
            >
              <SearchForm />
            </PopoverContent>
          </Popover>
          <NavLink
            to={user ? '/account' : '/login'}
            aria-label={user ? `Личный кабинет: ${user.email}` : 'Войти в личный кабинет'}
            title={user ? user.email : 'Войти'}
            className="cp-icon flex size-11 items-center justify-center rounded-full text-control transition hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <UserRound size={20} aria-hidden />
          </NavLink>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={open}
            className="cp-icon flex size-11 items-center justify-center rounded-full text-[#17192a] dark:text-foreground transition hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:hidden"
          >
            {open ? <X size={21} aria-hidden /> : <Menu size={21} aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="Мобильная навигация" className="border-t border-[#e9e7f1] dark:border-border bg-[#fbfaff] dark:bg-[#141621] px-5 py-3 md:hidden">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `cp-menu-link block min-h-11 rounded-xl px-4 py-3 text-sm ${
                      isActive ? 'bg-brand-tint font-medium text-brand' : 'text-control'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}
