import { useEffect, useLayoutEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const storageKey = 'compick.theme'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
type Theme = 'light' | 'dark'

function readPreference(): Theme | null {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Без доступа к хранилищу ручной выбор действует до перезагрузки.
  }
  return null
}

export default function ThemeToggle() {
  const [preference, setPreference] = useState(readPreference)
  const [systemDark, setSystemDark] = useState(systemTheme.matches)
  const dark = preference ? preference === 'dark' : systemDark

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141621' : '#fbfaff')
  }, [dark])

  useEffect(() => {
    const onSystemChange = () => setSystemDark(systemTheme.matches)
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setPreference(readPreference())
    }
    systemTheme.addEventListener('change', onSystemChange)
    window.addEventListener('storage', onStorage)
    return () => {
      systemTheme.removeEventListener('change', onSystemChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  function toggle() {
    const next = dark ? 'light' : 'dark'
    setPreference(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // Переключатель работает и при запрете записи в localStorage.
    }
  }

  const label = dark ? 'Включить светлую тему' : 'Включить тёмную тему'
  const Icon = dark ? Sun : Moon
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={toggle}
      className="cp-icon flex size-11 items-center justify-center rounded-full text-control transition hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <Icon key={label} aria-hidden="true" size={20} className="cp-loaded" />
    </button>
  )
}
