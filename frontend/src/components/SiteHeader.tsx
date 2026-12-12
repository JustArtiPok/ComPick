import { useState } from 'react'
import { Layers, Menu, Search, UserRound, X } from 'lucide-react'
import { NavLink } from 'react-router'
import { useAuth } from '@/lib/auth'

const NAV = [
  { to: '/configurator', label: 'Конфигуратор' },
  { to: '/catalog', label: 'Каталог' },
  { to: '/help', label: 'Справка' },
]

export default function SiteHeader() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex h-[73px] items-center whitespace-nowrap border-b-2 px-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246d8] ${
      isActive
        ? 'border-[#6246d8] font-medium text-[#6246d8]'
        : 'border-transparent text-[#6f7080] hover:text-[#17192a]'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-[#e9e7f1] bg-[#fbfaff]/95 backdrop-blur">
      <div className="mx-auto flex h-[73px] max-w-[1440px] items-center gap-3 px-5 sm:px-8 lg:px-12">
        <NavLink
          to="/"
          aria-label="ComPick — на главную"
          className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6246d8]"
          onClick={() => setOpen(false)}
        >
          <span className="flex size-8 items-center justify-center rounded-[9px] bg-[#6246d8] text-[#fff]" aria-hidden>
            <Layers size={19} strokeWidth={2} />
          </span>
          <span className="text-xl font-bold tracking-[-0.035em] text-[#17192a]">ComPick</span>
        </NavLink>

        <nav aria-label="Основная навигация" className="hidden min-w-0 flex-1 items-center justify-center gap-8 md:flex">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkCls}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0">
          <NavLink
            to="/catalog"
            aria-label="Поиск по каталогу"
            title="Поиск по каталогу"
            className="flex size-11 items-center justify-center rounded-full text-[#5f6171] transition hover:bg-[#eeebf8] hover:text-[#6246d8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246d8]"
          >
            <Search size={19} aria-hidden />
          </NavLink>
          <NavLink
            to={user ? '/account' : '/login'}
            aria-label={user ? `Личный кабинет: ${user.email}` : 'Войти в личный кабинет'}
            title={user ? user.email : 'Войти'}
            className="flex size-11 items-center justify-center rounded-full text-[#5f6171] transition hover:bg-[#eeebf8] hover:text-[#6246d8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246d8]"
          >
            <UserRound size={20} aria-hidden />
          </NavLink>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={open}
            className="flex size-11 items-center justify-center rounded-full text-[#17192a] transition hover:bg-[#eeebf8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246d8] md:hidden"
          >
            {open ? <X size={21} aria-hidden /> : <Menu size={21} aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="Мобильная навигация" className="border-t border-[#e9e7f1] bg-[#fbfaff] px-5 py-3 md:hidden">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `block min-h-11 rounded-xl px-4 py-3 text-sm ${
                      isActive ? 'bg-[#eeebf8] font-medium text-[#6246d8]' : 'text-[#5f6171]'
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
