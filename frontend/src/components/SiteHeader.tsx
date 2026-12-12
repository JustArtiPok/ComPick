import { useState } from 'react'
import { Menu, UserRound, X } from 'lucide-react'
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
    `whitespace-nowrap text-sm transition-colors hover:text-[#16181D] ${
      isActive ? 'font-medium text-[#16181D]' : 'text-[#6B6F7B]'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E9EE] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 md:gap-8">
        <NavLink to="/" className="flex shrink-0 items-center gap-2" onClick={() => setOpen(false)}>
          <span className="inline-block h-6 w-6 rounded-[6px] bg-[#2E44D6]" aria-hidden />
          <span className="text-lg font-semibold tracking-tight text-[#16181D]">ComPick</span>
        </NavLink>

        {/* Десктоп/ноутбук: обычная навигация */}
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-7 md:flex">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkCls}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <NavLink
          to={user ? '/account' : '/login'}
          className="ml-auto flex shrink-0 items-center gap-2 rounded-lg border border-[#E8E9EE] px-3 py-2 text-sm font-medium text-[#16181D] hover:bg-[#F5F6F8] md:ml-0"
        >
          <UserRound size={16} aria-hidden />
          <span className="max-w-40 truncate">{user ? user.email : 'Войти'}</span>
        </NavLink>

        {/* Телефон: гамбургер */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={open}
          className="shrink-0 rounded-lg border border-[#E8E9EE] p-2 text-[#16181D] hover:bg-[#F5F6F8] md:hidden"
        >
          {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
        </button>
      </div>

      {open && (
        <nav className="border-t border-[#E8E9EE] bg-white px-4 py-3 md:hidden">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2.5 text-sm ${
                      isActive ? 'bg-[#F5F6F8] font-medium text-[#16181D]' : 'text-[#6B6F7B]'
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
