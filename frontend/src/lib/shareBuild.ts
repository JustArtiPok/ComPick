import type { Build, Component } from '@/types/api'

export type SharedPart = { id: string; quantity: number }

export function buildParts(build: Build): SharedPart[] {
  // Первый диск уже входит в items.storage.
  return [...Object.values(build.items), ...(build.storage_items ?? []).slice(1)]
    .flatMap(item => item ? [{ id: item.component.id, quantity: item.quantity }] : [])
}

export function sharePath(parts: SharedPart[]) {
  return '/share#v1/' + parts.map(({ id, quantity }) => `${id}:${quantity}`).join(',')
}

export function readParts(hash: string): SharedPart[] | null {
  if (!hash.startsWith('#v1/') || hash.length > 4096) return null
  const parts: SharedPart[] = []
  for (const token of hash.slice(4).split(',')) {
    const match = /^([a-zA-Z0-9._-]{1,100}):([1-9]\d{0,2})$/.exec(token)
    if (!match || parts.some(p => p.id === match[1])) return null
    parts.push({ id: match[1], quantity: Number(match[2]) })
  }
  return parts
}

export function sharedRows(parts: SharedPart[], catalog: Component[]) {
  const byId = new Map(catalog.map(c => [c.id, c]))
  return parts.map(({ id, quantity }) => {
    const component = byId.get(id)
    const modules = component?.category === 'memory' ? component.modules_count || 1 : 1
    const price = component?.best_price == null ? null : component.best_price * quantity / modules
    return { id, component, quantity, price }
  })
}
