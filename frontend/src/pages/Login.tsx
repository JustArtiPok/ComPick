import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/lib/auth'

export default function Login() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const next = (location.state as { next?: string } | null)?.next ?? '/account'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (mode === 'register' && username.trim().length < 3) {
      setError('Логин должен быть не короче 3 символов.')
      return
    }
    if (mode === 'register' && password.length < 6) {
      setError('Пароль должен быть не короче 6 символов.')
      return
    }
    setLoading(true)
    try {
      await (mode === 'login' ? login(username, password) : register(username, password))
      navigate(next, { replace: true })
    } catch (err) {
      const text = String(err)
      if (text.includes('401')) setError('Неверный логин или пароль.')
      else if (text.includes('409')) setError('Такой логин уже зарегистрирован — войдите.')
      else setError('Не удалось связаться с сервером. Попробуйте ещё раз.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-[#16181D]">Личный кабинет</h1>
      <p className="mt-2 text-sm text-[#6B6F7B]">
        Сохраняйте сборки и возвращайтесь к ним с любого устройства.
      </p>

      <div className="mt-6 flex rounded-xl border border-[#E8E9EE] p-1">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => { setMode(m); setError(null) }}
            className={`cp-action flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              mode === m ? 'bg-[#16181D] text-white' : 'text-[#6B6F7B] hover:text-[#16181D]'
            }`}
          >
            {m === 'login' ? 'Вход' : 'Регистрация'}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 rounded-2xl border border-[#E8E9EE] bg-white p-6">
        <label className="block text-sm font-medium text-[#16181D]" htmlFor="username">Логин</label>
        <input
          id="username"
          type="text"
          required
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={mode === 'register' ? 'Придумайте логин' : 'Ваш логин'}
          className="mt-2 w-full rounded-lg border border-[#E8E9EE] px-3 py-2.5 text-sm outline-none focus:border-[#2E44D6]"
        />
        <label className="mt-4 block text-sm font-medium text-[#16181D]" htmlFor="password">
          Пароль
        </label>
        <input
          id="password"
          type="password"
          required
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === 'register' ? 'Минимум 6 символов' : 'Ваш пароль'}
          className="mt-2 w-full rounded-lg border border-[#E8E9EE] px-3 py-2.5 text-sm outline-none focus:border-[#2E44D6]"
        />
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-[#FDECEA] px-3 py-2 text-sm text-[#B3261E]">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="cp-action mt-5 w-full rounded-xl bg-[#2E44D6] py-3 text-sm font-semibold text-white hover:bg-[#2539B8] disabled:opacity-60"
        >
          {loading ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </button>
      </form>
    </main>
  )
}
