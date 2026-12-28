// Клиент ComPick API.
import type {
  AddComponentResponse,
  Build,
  Category,
  CompatibilityResult,
  Component,
  Recommendation,
  SavedBuild,
  UsageProfile,
  User,
} from '@/types/api'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''
const TOKEN_KEY = 'compick.token'
const REQUEST_TIMEOUT_MS = 20_000

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, body: string) {
    super(`${status}: ${body}`)
    this.status = status
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getToken()
  const controller = new AbortController()
  const externalSignal = init.signal
  const abort = () => controller.abort(externalSignal?.reason)
  if (externalSignal?.aborted) abort()
  else externalSignal?.addEventListener('abort', abort, { once: true })
  const timeout = window.setTimeout(() => controller.abort('timeout'), REQUEST_TIMEOUT_MS)
  const headers = init.headers
  const rest: RequestInit = { ...init }
  delete rest.headers
  delete rest.signal

  try {
    const res = await fetch(`${API_BASE}${url}`, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: controller.signal,
    })
    if (!res.ok) {
      const text = await res.text()
      throw new ApiError(res.status, text)
    }
    return await res.json() as T
  } finally {
    window.clearTimeout(timeout)
    externalSignal?.removeEventListener('abort', abort)
  }
}

export const api = {
  checkStorage(signal: AbortSignal) {
    return request<{
      account_storage?: 'mysql' | 'memory'
      users_table?: 'ok' | 'unavailable' | 'query_failed'
    }>('/health?check_storage=true', { signal, cache: 'no-store' })
  },

  listComponents(params: { category?: Category; q?: string } = {}, signal?: AbortSignal) {
    const sp = new URLSearchParams()
    if (params.category) sp.set('category', params.category)
    if (params.q) sp.set('q', params.q)
    const qs = sp.toString()
    return request<{ count: number; items: Component[] }>(
      `/api/components${qs ? `?${qs}` : ''}`,
      { signal },
    )
  },

  componentDetail(id: string, signal?: AbortSignal) {
    return request<Component>(`/api/components/${id}`, { signal })
  },

  listProfiles(signal?: AbortSignal) {
    return request<UsageProfile[]>('/api/profiles', { signal })
  },

  createBuild() {
    return request<Build>('/api/builds', { method: 'POST' })
  },

  getBuild(id: string, signal?: AbortSignal) {
    return request<Build>(`/api/builds/${id}`, { signal })
  },

  setBuildComponents(buildId: string, componentIds: string[]) {
    return request<Build>(`/api/builds/${buildId}/components/bulk`, {
      method: 'POST',
      body: JSON.stringify({ component_ids: componentIds }),
    })
  },

  listBuildCandidates(buildId: string, category: Category, signal?: AbortSignal) {
    return request<{
      items: { component: Component; compat: 'ok' | 'unknown' | 'bad'; compatibility: CompatibilityResult }[]
    }>(`/api/builds/${buildId}/candidates/${category}`, { signal })
  },

  addComponent(buildId: string, componentId: string) {
    return request<AddComponentResponse>(`/api/builds/${buildId}/components`, {
      method: 'POST',
      body: JSON.stringify({ component_id: componentId }),
    })
  },

  removeComponent(buildId: string, category: Category) {
    return request<Build>(`/api/builds/${buildId}/components/${category}`, { method: 'DELETE' })
  },

  removeStorageComponent(buildId: string, componentId: string) {
    return request<Build>(`/api/builds/${buildId}/storage/${componentId}`, { method: 'DELETE' })
  },

  recommendByBudget(budget: number) {
    return request<{ message?: string; items: Recommendation[] }>('/api/recommendations/budget', {
      method: 'POST',
      body: JSON.stringify({ budget_rub: budget }),
    })
  },

  recommendByPurpose(purpose: string | string[], budget?: number, priorities?: Category[], signal?: AbortSignal) {
    const purposes = Array.isArray(purpose) ? purpose : [purpose]
    return request<{ purpose: string; purposes: string[]; message?: string; items: Recommendation[] }>(
      '/api/recommendations/purpose',
      {
        signal,
        method: 'POST',
        body: JSON.stringify({
          purposes,
          ...(budget ? { budget_rub: budget } : {}),
          ...(priorities && priorities.length > 0 ? { priorities } : {}),
        }),
      },
    )
  },

  recommendForBuild(
    buildId: string,
    purposes: string[],
    budget: number,
    lockedComponentIds: string[] = [],
    memoryCapacityGb: number | null = null,
  ) {
    return request<{ build: Build; purposes: string[]; message?: string; items: Recommendation[] }>(
      `/api/builds/${buildId}/recommendation`,
      {
        method: 'POST',
        body: JSON.stringify({
          purposes,
          budget_rub: budget,
          locked_component_ids: lockedComponentIds,
          memory_capacity_gb: memoryCapacityGb,
        }),
      },
    )
  },

  // ---------- Личный кабинет ----------
  register(email: string, password: string) {
    return request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  login(email: string, password: string) {
    return request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  logout() {
    return request<{ status: string }>('/api/auth/logout', { method: 'POST' })
  },

  me() {
    return request<User>('/api/auth/me')
  },

  listMyBuilds(signal?: AbortSignal) {
    return request<{ items: SavedBuild[] }>('/api/me/builds', { signal })
  },

  saveMyBuild(name: string, componentIds: string[], targetBudget?: number) {
    return request<{ id: number; name: string }>('/api/me/builds', {
      method: 'POST',
      body: JSON.stringify({
        name,
        component_ids: componentIds,
        ...(targetBudget ? { target_budget: targetBudget } : {}),
      }),
    })
  },

  renameMyBuild(id: number, name: string) {
    return request<{ id: number; name: string }>(`/api/me/builds/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    })
  },

  deleteMyBuild(id: number) {
    return request<{ status: string }>(`/api/me/builds/${id}`, { method: 'DELETE' })
  },
}
