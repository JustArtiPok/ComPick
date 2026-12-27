import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, ApiError } from '@/lib/api'

type Loader<T> = (signal: AbortSignal) => Promise<T>

// Используем стабильный загрузчик (useCallback или функцию модуля) как ключ запроса.
// Уже при рендере с новым ключом старые данные и ошибки недоступны.
export function useResource<T>(load: Loader<T> | null) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{
    load: Loader<T>
    attempt: number
    data?: T
    failed: boolean
    notFound?: boolean
  } | null>(null)

  useEffect(() => {
    if (!load) return
    const controller = new AbortController()
    const { signal } = controller
    load(signal)
      .then((data) => {
        if (!signal.aborted) setResult({ load, attempt, data, failed: false })
      })
      .catch((error: unknown) => {
        if (!signal.aborted) setResult({
          load, attempt, failed: true,
          notFound: error instanceof ApiError && error.status === 404,
        })
      })
    return () => controller.abort()
  }, [load, attempt])

  const current = result?.load === load && result?.attempt === attempt ? result : null
  return {
    data: current?.data,
    loading: load !== null && current === null,
    notFound: current?.notFound ?? false,
    failed: current?.failed ?? false,
    retry: () => setAttempt((value) => value + 1),
  }
}

export function useComponentDetail(id: string | undefined) {
  const load = useCallback((signal: AbortSignal) => api.componentDetail(id ?? '', signal), [id])
  const resource = useResource(id ? load : null)
  const offers = resource.data?.offers
  const sortedOffers = useMemo(() => [...(offers ?? [])].sort((a, b) => a.price - b.price), [offers])
  return { ...resource, sortedOffers }
}
