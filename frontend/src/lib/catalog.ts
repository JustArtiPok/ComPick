import type { Category, Component } from '@/types/api'

interface Spec {
  label: string
  value: (item: Component) => string | undefined
}

const socket: Spec = { label: 'Сокет', value: (item) => item.socket }
const specs: Partial<Record<Category, Spec>> = {
  processor: socket,
  motherboard: socket,
  memory: { label: 'Тип памяти', value: (item) => item.memory_type },
  storage: { label: 'Тип накопителя', value: (item) => item.storage_type },
  power_supply: {
    label: 'Мощность',
    value: (item) => item.wattage ? `${item.wattage} Вт` : undefined,
  },
}

export function catalogSpec(category?: Category) {
  return category && specs[category]
}

export function specValues(items: readonly Component[], spec?: Spec) {
  if (!spec) return []
  const values = new Set<string>()
  for (const item of items) {
    const value = spec.value(item)
    if (value) values.add(value)
  }
  return [...values].sort()
}

export function catalogPrice(item: Component) {
  return item.category === 'memory' ? item.price_per_module : item.best_price
}

interface Filters {
  q: string
  brand: string
  minPrice: string
  maxPrice: string
  specFilter: string
  spec?: Spec
  sort: string
}

export function selectCatalog(items: readonly Component[], filters: Filters) {
  const { q, brand, minPrice, maxPrice, specFilter, spec, sort } = filters
  const query = q.trim().toLowerCase()
  const min = minPrice ? Number(minPrice) : null
  const max = maxPrice ? Number(maxPrice) : null

  const result = items.filter((item) => {
    if (brand && item.brand !== brand) return false
    if (specFilter && spec?.value(item) !== specFilter) return false
    const price = catalogPrice(item)
    return (min === null || (price != null && price >= min))
      && (max === null || (price != null && price <= max))
      && (!query || item.name.toLowerCase().includes(query))
  })

  if (sort === 'name') return result.sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  // Сохраняем порядок карточек без цены в обоих направлениях сортировки.
  const direction = sort === 'price-desc' ? -1 : 1
  return result.sort((a, b) =>
    direction * ((catalogPrice(a) ?? Infinity) - (catalogPrice(b) ?? Infinity)),
  )
}
