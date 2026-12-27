import { useEffect, useState } from 'react'

const KEY = 'compick.favorites.v1'

function readFavorites(): Set<string> {
  const values: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
  return new Set(Array.isArray(values) ? values.filter(id => typeof id === 'string') : [])
}

function initialFavorites() {
  try {
    return readFavorites()
  } catch {
    return new Set<string>()
  }
}

export function useFavorites() {
  const [ids, setIds] = useState(initialFavorites)
  const [error, setError] = useState('')

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === KEY || event.key === null) setIds(initialFavorites())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function toggle(id: string) {
    try {
      const next = readFavorites()
      if (next.has(id)) next.delete(id)
      else next.add(id)
      localStorage.setItem(KEY, JSON.stringify([...next]))
      setIds(next)
      setError('')
    } catch {
      setError('Не удалось изменить избранное. Проверьте, разрешено ли сайту сохранять данные в браузере.')
    }
  }

  return { ids, toggle, error }
}
