// Клиент ComPick API.
import type {
  AddComponentResponse,
  Build,
  Category,
  Component,
  Recommendation,
  SavedBuild,
  UsageProfile,
  User,
} from '@/types/api'

// Читаем базовый URL бэкенда из переменных окружения Vercel.
// Если переменной нет (например, при локальной разработке), используем пустую строку,
// чтобы запросы шли через прокси Vite.
const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const TOKEN_KEY = 'compick.token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  // Склеиваем базовый URL (если он есть) и путь к эндпоинту
  const token = getToken()
  const res = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...init,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`${res.status}: ${text}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  listComponents(params: { category?: Category; q?: string } = {}) {
    const sp = new URLSearchParams()
    if (params.category) sp.set('category', params.category)
    if (params.q) sp.set('q', params.q)
    const qs = sp.toString()
    return request<{ count: number; items: Component[] }>(`/api/components${qs ? `?${qs}` : ''}`)
  },

  componentDetail(id: string) {
    return request<Component>(`/api/components/${id}`)
  },

  listProfiles() {
    return request<UsageProfile[]>('/api/profiles')
  },

  createBuild() {
    return request<Build>('/api/builds', { method: 'POST' })
  },

  getBuild(id: string) {
    return request<Build>(`/api/builds/${id}`)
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

  recommendByPurpose(purpose: string, budget?: number, priorities?: Category[]) {
    return request<{ purpose: string; message?: string; items: Recommendation[] }>(
      '/api/recommendations/purpose',
      {
        method: 'POST',
        body: JSON.stringify({
          purpose,
          ...(budget ? { budget_rub: budget } : {}),
          ...(priorities && priorities.length > 0 ? { priorities } : {}),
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

  listMyBuilds() {
    return request<{ items: SavedBuild[] }>('/api/me/builds')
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

  deleteMyBuild(id: number) {
    return request<{ status: string }>(`/api/me/builds/${id}`, { method: 'DELETE' })
  },
}