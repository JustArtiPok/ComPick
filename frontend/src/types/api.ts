// Типы ответов ComPick API (соответствуют backend/app/main.py)

export type Category =
  | 'processor'
  | 'motherboard'
  | 'memory'
  | 'video_card'
  | 'power_supply'
  | 'case'
  | 'storage'
  | 'cooler'

export interface PriceOffer {
  store_id: string
  store_name: string
  price: number
  availability: string
  updated_at: string
  age_hours: number
  is_stale: boolean
  is_demo: boolean
  /** Ссылка на страницу товара в магазине */
  url: string | null
}

export interface User {
  id: number
  email: string
}

export interface SavedBuild {
  id: number
  name: string
  target_budget: number | null
  created_at: string | null
  updated_at?: string | null
  component_ids: string[]
  items: Component[]
  total_price: number | null
}

export interface Component {
  id: string
  name: string
  brand: string
  category: Category
  best_price: number | null
  /** Фотография именно этой модели комплектующего */
  image_url: string | null
  /** Цена одной планки для оперативной памяти */
  price_per_module?: number | null
  /** Количество в сохранённой сборке: планок памяти или накопителей */
  selected_quantity?: number
  price_source: {
    store: string
    updated_at: string
    is_demo: boolean
    availability: string
    url: string | null
  } | null
  power_draw_wt: number
  socket?: string
  tdp_watts?: number
  has_integrated_gpu?: boolean
  memory_type?: string
  memory_slots?: number
  max_memory_gb?: number
  max_memory_frequency_mhz?: number
  capacity_gb?: number
  storage_type?: string
  modules_count?: number
  frequency_mhz?: number
  length_mm?: number
  wattage?: number
  offers?: PriceOffer[]
}

export interface CompatibilityWarning {
  code: string
  severity: 'error' | 'warning' | 'info'
  component: string
  reason: string
  action: string
}

export interface CompatibilityResult {
  status: 'compatible' | 'incompatible' | 'unknown'
  is_compatible: boolean
  warnings: CompatibilityWarning[]
}

export interface BuildItem {
  component: Component
  /** Планок памяти или накопителей данной модели */
  quantity: number
  /** Цена одной планки памяти или одного накопителя */
  unit_price: number | null
  /** Стоимость с учётом количества */
  price: number | null
}

export interface Build {
  id: string
  name: string
  items: Partial<Record<Category, BuildItem>>
  /** Все накопители сборки (SSD и HDD можно совмещать); items.storage — первый из них */
  storage_items?: BuildItem[]
  missing_categories: Category[]
  is_complete: boolean
  total_price: number | null
  compatibility?: CompatibilityResult
}

export interface AddComponentResponse {
  saved: boolean
  build: Build
  compatibility: CompatibilityResult
}

export interface Recommendation {
  build: Build
  total_price: number
  score: number
}

export interface UsageProfile {
  id: string
  name: string
  priority_category: Category
}
