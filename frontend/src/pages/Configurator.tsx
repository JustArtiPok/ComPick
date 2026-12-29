import ShareBuild from '@/components/ShareBuild'
import { buildParts } from '@/lib/shareBuild'
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Pin, Undo2, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { BuildRowsSkeleton, ConfiguratorSkeleton, LoadingError, PriceSkeleton } from '@/components/LoadingViews'
import { useComponentDetail } from '@/lib/useResource'
import { moveCardLight } from '@/lib/cardLight'
import { useAuth } from '@/lib/auth'
import BackToTop from '@/components/BackToTop'
import CategoryIcon from '@/components/CategoryIcon'
import ComponentImage from '@/components/ComponentImage'
import { WARNING_HINT } from '@/lib/glossary'
import { budgetExplanation, COMPONENT_GUIDES } from '@/lib/componentGuides'
import { BUILD_CATEGORIES, CATEGORY_LABEL, capitalize, formatPrice, specLine } from '@/lib/labels'
import type {
  Build,
  BuildItem,
  Category,
  CompatibilityWarning,
  Component,
} from '@/types/api'

// Формула CompatibilityService.calculateRequiredPower на сервере.
const BASE_OTHER_WATTS = 100

function PowerChart({ items }: { items: Build['items'] }) {
  if (!items.processor && !items.video_card) return null

  const cpu = items.processor?.component.power_draw_wt ?? 0
  const gpu = items.video_card?.component.power_draw_wt ?? 0
  const total = cpu + gpu + BASE_OTHER_WATTS
  const capacity = items.power_supply?.component.wattage
  const minimum = Math.floor(total * 1.2)
  const recommended = Math.floor(total * 1.3)
  const segments = [
    { label: 'Процессор', watts: cpu, color: '#8272f5' },
    { label: 'Видеокарта', watts: gpu, color: '#14b8a6' },
    { label: 'Остальные узлы', watts: BASE_OTHER_WATTS, color: '#f5ad42' },
  ]
  const cpuEnd = (cpu / total) * 100
  const gpuEnd = ((cpu + gpu) / total) * 100
  const ring = `conic-gradient(${segments[0].color} 0 ${cpuEnd}%, ${segments[1].color} ${cpuEnd}% ${gpuEnd}%, ${segments[2].color} ${gpuEnd}% 100%)`

  return (
    <section className="rounded-xl border border-border bg-card p-5 max-sm:p-3">
      <h2 className="text-sm font-semibold text-foreground">Энергопотребление сборки</h2>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
        <div className="grid size-28 shrink-0 place-items-center rounded-full" style={{ background: ring }}>
          <div className="flex size-[88px] flex-col items-center justify-center rounded-full bg-card">
            <span className="text-lg font-bold tabular-nums text-foreground">{total} Вт</span>
            <span className="text-xs text-muted-foreground">Расчёт</span>
          </div>
        </div>
        <ul className="min-w-0 flex-[1_1_11rem] space-y-2 text-xs">
          {segments.map(({ label, watts, color }) => (
            <li key={label} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="text-muted-foreground">{label}</span>
              <span className="ml-auto whitespace-nowrap font-medium tabular-nums text-foreground">{watts} Вт</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        На плату, память, накопители и охлаждение заложено {BASE_OTHER_WATTS} Вт.
        Фактическое потребление зависит от нагрузки.
      </p>
      <div className="mt-4 border-t border-border pt-3 text-xs">
        {capacity ? (
          <div className="flex flex-wrap justify-between gap-1 font-medium">
            <span>Блок питания {capacity} Вт</span>
            <span className={capacity < minimum ? 'text-negative' : capacity < recommended ? 'text-caution' : 'text-positive'}>
              {capacity < total ? `Не хватает ${total - capacity} Вт` : `Запас ${capacity - total} Вт`}
            </span>
          </div>
        ) : null}
        <p className="mt-1 text-muted-foreground">С запасом 30 % рекомендуем БП от {recommended} Вт.</p>
      </div>
    </section>
  )
}

type Notice = {
  kind: 'success' | 'warning' | 'error'
  text: string
}

function missingBuild(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 404) return false
  try {
    return JSON.parse(error.message.slice('404: '.length)).detail === 'сборка не найдена'
  } catch {
    return false
  }
}

function recommendationErrorMessage(error: unknown) {
  if (missingBuild(error)) return 'Сервер потерял временную сборку. Повторите подбор.'
  if (error instanceof ApiError) {
    if (error.status === 404) return 'Назначение или закреплённая деталь больше недоступны. Проверьте выбор.'
    if (error.status === 400 || error.status === 422) return 'Проверьте параметры подбора и бюджет.'
    return `Ошибка сервера (${error.status}). Повторите подбор.`
  }
  return 'Сервер не ответил. Проверьте соединение и повторите подбор.'
}

async function updateRecommendation(
  id: string,
  request: (buildId: string) => ReturnType<typeof api.recommendForBuild>,
  previousIds: string[],
  isCurrent: () => boolean,
) {
  for (let attempt = 0; isCurrent(); attempt++) {
    try {
      return await request(id)
    } catch (error) {
      if (missingBuild(error)) break
      const temporary = error instanceof TypeError ||
        (error instanceof ApiError && [502, 503, 504].includes(error.status))
      if (attempt || !temporary) throw error
      await new Promise(resolve => window.setTimeout(resolve, 600))
    }
  }

  if (!isCurrent()) return
  const fresh = await api.createBuild()
  if (!isCurrent()) return
  const response = await request(fresh.id)
  // Если ограничений слишком много, оставляем исходный состав вместо пустой сборки.
  if (!response.items.length && previousIds.length && isCurrent()) {
    response.build = await api.setBuildComponents(fresh.id, previousIds)
  }
  return response
}

function saveErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Сессия истекла. Войдите снова и повторите сохранение.'
    if (error.status === 400) return 'Некоторые детали не найдены в каталоге. Проверьте состав сборки.'
    if (error.status === 422) return 'Сервер отклонил данные сборки (422). Проверьте название и бюджет.'
    return `Ошибка при сохранении (HTTP ${error.status}). Проверьте список сборок в личном кабинете.`
  }
  return 'Не получили подтверждение от сервера. Перед повторной попыткой проверьте список сборок в личном кабинете.'
}

const noticeColors = {
  success: 'bg-positive-tint text-positive',
  warning: 'bg-caution-tint text-[#8A5200] dark:text-caution',
  error: 'bg-negative-tint text-negative',
}

function BuildNotice({ notice }: { notice: Notice }) {
  return (
    <p
      role={notice.kind === 'error' ? 'alert' : 'status'}
      className={`mt-4 rounded-lg px-3 py-2 text-sm ${noticeColors[notice.kind]}`}
    >
      {notice.text}
    </p>
  )
}

interface RejectedItem {
  component: Component
  warnings: CompatibilityWarning[]
}

interface Alternative {
  component: Component
  price: number | null
}

interface BuildDraft {
  componentIds: string[]
  purposes: string[]
  budget: number
  lockedComponentIds: string[]
  memoryCapacityGb: number | null
}

const DRAFT_KEY = 'compick.draft'
const EMPTY_HINT: Partial<Record<Category, string>> = {
  processor: 'Нужен для проверки сокета и расчёта мощности',
  motherboard: 'Нужна для проверки сокета и типа памяти',
  memory: 'Нужна для проверки типа и частоты памяти',
  video_card: 'Нужна для расчёта мощности сборки',
  power_supply: 'Нужен для проверки запаса мощности',
}

/** Предупреждения, при которых строка помечается «Не подтверждается» */
const UNKNOWN_CODES = new Set(['cpu_support_unknown', 'cpu_not_supported'])

function readDraft(): BuildDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<BuildDraft>
      return {
        componentIds: saved.componentIds ?? [],
        purposes: saved.purposes ?? ['игры'],
        budget: saved.budget ?? 80_000,
        lockedComponentIds: saved.lockedComponentIds ?? [],
        memoryCapacityGb: saved.memoryCapacityGb ?? null,
      }
    }
    const oldPurpose = sessionStorage.getItem('compick.purpose') || 'игры'
    const storedPurposes = sessionStorage.getItem('compick.purposes')
    return {
      componentIds: [],
      purposes: storedPurposes ? JSON.parse(storedPurposes) as string[] : [oldPurpose],
      budget: Number(sessionStorage.getItem('compick.budget')) || 80_000,
      lockedComponentIds: [],
      memoryCapacityGb: null,
    }
  } catch {
    return null
  }
}

type Removal = {
  id: number
  name: string
  ids: string[]
  locks: string[]
}

export default function Configurator() {
  const navigate = useNavigate()
  const location = useLocation()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const draftAtStart = useRef(readDraft()).current
  const initStarted = useRef(false)
  const recommendationVersion = useRef(0)
  const skipNextRecommendation = useRef(Boolean(draftAtStart?.componentIds.length))
  const [build, setBuild] = useState<Build | null>(null)
  const [budget, setBudget] = useState(draftAtStart?.budget || 80_000)
  const [purposes, setPurposes] = useState<string[]>(draftAtStart?.purposes?.length ? draftAtStart.purposes : ['игры'])
  const [lockedComponentIds, setLockedComponentIds] = useState<string[]>(draftAtStart?.lockedComponentIds ?? [])
  const [memoryCapacityGb, setMemoryCapacityGb] = useState<number | null>(draftAtStart?.memoryCapacityGb ?? null)
  const [profiles, setProfiles] = useState<{ id: string; name: string }[]>([])
  const [rejected, setRejected] = useState<Partial<Record<Category, RejectedItem>>>(
    () => (location.state as { rejected?: Partial<Record<Category, RejectedItem>> } | null)?.rejected ?? {},
  )
  const [alternatives, setAlternatives] = useState<Partial<Record<Category, Alternative[]>>>({})
  const [selectedPriceId, showPrices] = useState<string>()
  const [recommendationError, setRecommendationError] = useState('')
  const [retryNumber, setRetryNumber] = useState(0)
  const [orderOpen, setOrderOpen] = useState(false)
  const [loginRequired, setLoginRequired] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const [isRecommending, setIsRecommending] = useState(false)
  const { user } = useAuth()
  const removalSequence = useRef(0)
  const [removal, setRemoval] = useState<Removal | null>(null)
  const [editingParts, setEditingParts] = useState(false)
  const [editError, setEditError] = useState('')
  const [saving, setSaving] = useState(false)

  const refresh = useCallback(async (id: string) => {
    const b = await api.getBuild(id)
    setBuild(b)
    return b
  }, [])

  useEffect(() => {
    if (initStarted.current) return
    initStarted.current = true
    ;(async () => {
      try {
        const existing = sessionStorage.getItem('compick.buildId')
        let current: Build | null = null
        if (existing) {
          try {
            current = await api.getBuild(existing)
          } catch {
            // После перезапуска backend старый id исчезает: создаём сборку заново.
          }
        }
        const needsRestore = current === null
        if (!current) current = await api.createBuild()
        sessionStorage.setItem('compick.buildId', current.id)
        if (needsRestore && draftAtStart?.componentIds.length) {
          current = await api.setBuildComponents(current.id, draftAtStart.componentIds)
        }
        skipNextRecommendation.current = Boolean(
          Object.keys(current.items).length || (current.storage_items ?? []).length,
        )
        setBuild(current)
      } catch {
        setFatal('Не удалось получить данные сборки. Проверьте соединение и повторите попытку.')
      }
    })()
  }, [draftAtStart])

  useEffect(() => {
    api.listProfiles().then(setProfiles).catch(() => {})
  }, [])

  useEffect(() => {
    sessionStorage.setItem('compick.purposes', JSON.stringify(purposes))
    sessionStorage.setItem('compick.budget', String(budget))
  }, [purposes, budget])

  const componentIdsForSave = useCallback((): string[] => {
    if (!build) return []
    const ids: string[] = []
    for (const [category, item] of Object.entries(build.items)) {
      if (!item) continue
      if (category === 'memory') {
        const kitSize = Math.max(1, item.component.modules_count ?? 1)
        const quantity = item.quantity ?? kitSize
        const records = Math.max(1, Math.round(quantity / kitSize))
        ids.push(...Array.from({ length: records }, () => item.component.id))
      } else if (category === 'storage') {
        ids.push(...Array.from({ length: item.quantity ?? 1 }, () => item.component.id))
      } else {
        ids.push(item.component.id)
      }
    }
    for (const item of (build.storage_items ?? []).slice(1)) {
      ids.push(...Array.from({ length: item.quantity ?? 1 }, () => item.component.id))
    }
    return ids
  }, [build])

  const snapshotIds = useEffectEvent(() => componentIdsForSave())
  const buildId = build?.id
  // Скрываем предыдущий расчёт до отрисовки уже изменённых параметров.
  useLayoutEffect(() => {
    if (!buildId || purposes.length === 0) return
    if (skipNextRecommendation.current) {
      skipNextRecommendation.current = false
      return
    }
    setRemoval(null)
    setEditError('')
    const version = ++recommendationVersion.current
    setIsRecommending(true)
    const timer = window.setTimeout(() => {
      updateRecommendation(
        buildId,
        id => api.recommendForBuild(id, purposes, budget, lockedComponentIds, memoryCapacityGb),
        snapshotIds(),
        () => recommendationVersion.current === version,
      )
        .then((response) => {
          if (!response || recommendationVersion.current !== version) return
          if (response.build.id !== buildId) {
            sessionStorage.setItem('compick.buildId', response.build.id)
            skipNextRecommendation.current = true
          }
          setRecommendationError('')
          setBuild(response.build)
          setNotice(response.message ? { kind: 'warning', text: response.message } : null)
        })
        .catch((error: unknown) => {
          if (recommendationVersion.current === version) {
            setRecommendationError(recommendationErrorMessage(error))
            setNotice(null)
          }
        })
        .finally(() => {
          if (recommendationVersion.current === version) setIsRecommending(false)
        })
    }, 400)
    return () => {
      window.clearTimeout(timer)
      if (recommendationVersion.current === version) recommendationVersion.current += 1
    }
  }, [buildId, purposes, budget, lockedComponentIds, memoryCapacityGb, retryNumber])

  // После пересчёта выбранной детали может уже не быть в сборке.
  const parts = useMemo(
    () => [...Object.values(build?.items ?? {}), ...(build?.storage_items ?? [])],
    [build],
  )
  const priceId = parts.find((part) => part?.component.id === selectedPriceId)?.component.id
    ?? parts[0]?.component.id
  const prices = useComponentDetail(priceId)
  const pricePanel = prices.data

  // Альтернативы проверяются на backend одним запросом, без временных сборок.
  async function probeAlternatives(current: Build, category: Category, excludeId: string) {
    try {
      const { items } = await api.listBuildCandidates(current.id, category)
      const ok: Alternative[] = items
        .filter((candidate) => candidate.component.id !== excludeId && candidate.compat === 'ok')
        .slice(0, 2)
        .map((candidate) => ({ component: candidate.component, price: candidate.component.best_price }))
      setAlternatives((prev) => ({ ...prev, [category]: ok }))
    } catch {
      // Альтернативы — вспомогательная функция, основная сборка не меняется.
    }
  }

  async function attemptAdd(category: Category, componentId: string) {
    if (!build || editingParts) return
    setEditingParts(true)
    setEditError('')
    try {
      const r = await api.addComponent(build.id, componentId)
      if (r.saved) {
        setRemoval(null)
        setRejected((prev) => ({ ...prev, [category]: undefined }))
        setAlternatives((prev) => ({ ...prev, [category]: undefined }))
        const previousId = build.items[category]?.component.id
        if (previousId && lockedComponentIds.includes(previousId) && previousId !== componentId) {
          setLockedComponentIds((ids) => ids.map((id) => id === previousId ? componentId : id))
        }
        await refresh(build.id)
      } else {
        const { items } = await api.listComponents({ category })
        const comp = items.find((c) => c.id === componentId)
        if (comp) {
          setRejected((prev) => ({ ...prev, [category]: { component: comp, warnings: r.compatibility.warnings } }))
          probeAlternatives(build, category, componentId)
        }
      }
    } catch {
      setNotice({ kind: 'error', text: 'Сервер недоступен — действие не выполнено.' })
    } finally {
      setEditingParts(false)
    }
  }

  // Смена закрепления при удалении и отмене не должна запускать автоподбор.
  function applyEditedBuild(next: Build, locks: string[]) {
    if (locks !== lockedComponentIds) {
      skipNextRecommendation.current = true
      setLockedComponentIds(locks)
    }
    setBuild(next)
  }

  async function handleRemove(item: BuildItem) {
    if (!build || editingParts || isRecommending) return
    const { id, name, category } = item.component
    const previous = { id: ++removalSequence.current, name, ids: componentIdsForSave(), locks: lockedComponentIds }
    setEditingParts(true)
    setEditError('')
    try {
      const next = category === 'storage'
        ? await api.removeStorageComponent(build.id, id)
        : await api.removeComponent(build.id, category)
      const locks = lockedComponentIds.includes(id)
        ? lockedComponentIds.filter(locked => locked !== id)
        : lockedComponentIds
      applyEditedBuild(next, locks)
      setRemoval(previous)
    } catch {
      setRemoval(null)
      setEditError('Не удалось подтвердить удаление детали. Проверьте соединение.')
    } finally {
      setEditingParts(false)
    }
  }

  async function undoRemoval() {
    if (!build || !removal || editingParts || isRecommending) return
    setEditingParts(true)
    setEditError('')
    try {
      const restored = await api.setBuildComponents(build.id, removal.ids)
      applyEditedBuild(restored, removal.locks)
      setRemoval(null)
    } catch {
      setEditError('Не удалось вернуть деталь. Попробуйте ещё раз.')
    } finally {
      setEditingParts(false)
    }
  }

  useEffect(() => {
    if (!build) return
    const draft: BuildDraft = {
      componentIds: componentIdsForSave(),
      purposes,
      budget,
      lockedComponentIds,
      memoryCapacityGb,
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  }, [build, componentIdsForSave, purposes, budget, lockedComponentIds, memoryCapacityGb])

  function openSaveDialog() {
    if (!build) return
    if (!user || loginRequired) {
      navigate('/login', { state: { next: '/configurator' } })
      return
    }
    if (componentIdsForSave().length === 0) {
      setNotice({ kind: 'warning', text: 'Сборка пуста — сначала добавьте детали.' })
      return
    }
    setSaveName(`Сборка от ${new Date().toLocaleDateString('ru-RU')}`)
    if (notice?.kind === 'error') setNotice(null)
    setSaveOpen(true)
  }

  async function handleSave() {
    if (loginRequired) {
      navigate('/login', { state: { next: '/configurator' } })
      return
    }
    if (!build || !user || !saveName.trim() || saving) return
    setNotice(null)
    setSaving(true)
    try {
      await api.saveMyBuild(saveName.trim(), componentIdsForSave(), budget)
      setSaveOpen(false)
      setNotice({ kind: 'success', text: `Сборка «${saveName.trim()}» сохранена в личном кабинете.` })
    } catch (error) {
      setLoginRequired(error instanceof ApiError && error.status === 401)
      setNotice({ kind: 'error', text: saveErrorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  const cpu = build?.items.processor?.component
  const mb = build?.items.motherboard?.component
  const ram = build?.items.memory?.component
  /** Предупреждения по детали: backend пишет в component пару «A ↔ B» */
  const warningsFor = useCallback(
    (name: string): CompatibilityWarning[] =>
      (build?.compatibility?.warnings ?? []).filter((w) => w.component.includes(name)),
    [build],
  )

  if (fatal) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-16">
        <p role="alert" className="rounded-xl bg-negative-tint px-4 py-3 text-sm text-negative">{fatal}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="cp-action mt-4 min-h-11 rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
        >
          Повторить загрузку
        </button>
      </main>
    )
  }

  if (!build) {
    return <ConfiguratorSkeleton />
  }

  const total = build.total_price ?? 0
  const remaining = budget - total
  const noPriceCats = BUILD_CATEGORIES.filter(
    (cat) => build.items[cat] && build.items[cat]!.price == null,
  )
  if ((build.storage_items ?? []).some((s) => s.price == null)) noPriceCats.push('storage')

  const cpuSupportWarnings = (build.compatibility?.warnings ?? []).filter((w) =>
    ['cpu_support_unknown', 'cpu_not_supported', 'bios_update_required'].includes(w.code),
  )

  /** Блок накопителей: в сборке может быть несколько дисков, SSD и HDD совмещаются */
  function renderStorageBlock() {
    if (!build) return null
    const storages = build.storage_items ?? []
    return (
      <div className="space-y-3">
        {storages.length === 0 && (
          <div className="max-sm:p-3 max-sm:gap-2.5 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-3 sm:gap-4">
            <span className="flex w-full items-center gap-2 text-xs text-muted-foreground sm:w-28 sm:shrink-0"><CategoryIcon category="storage" />{CATEGORY_LABEL.storage}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Не выбрано</span>
              <span className="block text-xs text-muted-foreground">SSD (M.2/SATA) и HDD можно совмещать</span>
            </span>
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              Не выбрано
            </span>
            <button
              type="button"
              onClick={() => navigate('/configurator/replace/storage')}
              className="cp-action shrink-0 rounded-lg bg-action px-4 py-2 text-xs font-semibold text-white hover:bg-action-hover"
            >
              Выбрать
            </button>
          </div>
        )}
        {storages.map((s) => (
          <div key={s.component.id}>
            <div onPointerMove={moveCardLight} className="max-sm:p-3 max-sm:gap-2.5 cp-card flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:gap-4">
              <span className="flex w-full items-center gap-2 text-xs text-muted-foreground sm:w-28 sm:shrink-0"><CategoryIcon category="storage" />{CATEGORY_LABEL.storage}</span>
              <ComponentImage src={s.component.image_url} alt={s.component.name} category="storage" className="h-16 w-16" />
              <button type="button" onClick={() => showPrices(s.component.id)} className="max-sm:basis-[calc(100%-5rem)] cp-model min-w-0 flex-1 basis-44 text-left">
                <span className="block break-words text-sm font-semibold text-foreground">{s.component.name}</span>
                <span className="block text-xs leading-5 text-muted-foreground">{specLine(s.component)}</span>
                {(s.quantity ?? 1) > 1 && <span className="block text-xs font-medium text-link">Количество: {s.quantity}</span>}
              </button>
              <span className="w-full text-left sm:w-28 sm:shrink-0 sm:text-right">
                <span className="block text-sm font-semibold text-foreground">{formatPrice(s.price)}</span>
                <span className="block text-xs text-muted-foreground">
                  {(s.quantity ?? 1) > 1 ? `${s.quantity} × ${formatPrice(s.unit_price)}` : s.component.price_source ? `в ${s.component.price_source.store}` : ''}
                </span>
              </span>
              <span className="max-sm:gap-1.5 max-sm:[&>button]:px-1 max-sm:[&>button[aria-pressed]]:flex-1 flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
                <button
                  type="button"
                  onClick={() => attemptAdd('storage', s.component.id)}
                  aria-label={`Добавить ещё один накопитель: ${s.component.name}`}
                  title="Добавить такой же накопитель"
                  className="cp-action min-h-11 min-w-11 rounded-lg border border-link px-2.5 py-1.5 text-sm font-semibold text-link hover:bg-muted"
                >+</button>
                <button
                  type="button"
                  aria-pressed={lockedComponentIds.includes(s.component.id)}
                  onClick={() => setLockedComponentIds((ids) => ids.includes(s.component.id)
                    ? ids.filter((id) => id !== s.component.id)
                    : [...ids, s.component.id])}
                  className={`cp-action min-h-11 rounded-lg border px-3 py-2 text-xs font-medium ${lockedComponentIds.includes(s.component.id) ? 'border-link bg-selected text-link-strong' : 'border-border text-foreground hover:bg-muted'}`}
                >{lockedComponentIds.includes(s.component.id) ? 'Закреплено' : 'Закрепить'}</button>
                <button
                  type="button"
                  onClick={() => handleRemove(s)}
                  aria-label={`Убрать: ${s.component.name}`}
                  className="cp-action min-h-11 min-w-11 rounded-lg border border-border px-2 py-2 text-xs text-muted-foreground hover:bg-muted"
                >✕</button>
              </span>
            </div>
            <details className="mx-2 border-x border-b border-border bg-inset px-4 py-2">
              <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-link-strong">Зачем нужен накопитель · на чём можно сэкономить</summary>
              <div className="max-w-[75ch] space-y-2 pb-3 text-sm leading-6 text-muted-foreground">
                <p>{COMPONENT_GUIDES.storage.purpose}</p>
                <p><span className="font-medium text-foreground">Как сэкономить: </span>{COMPONENT_GUIDES.storage.saving}</p>
                <p><span className="font-medium text-foreground">Важно: </span>{COMPONENT_GUIDES.storage.caution}</p>
              </div>
            </details>
          </div>
        ))}
        {storages.length > 0 && (
          <button
            type="button"
            onClick={() => navigate('/configurator/replace/storage')}
            className="cp-action w-full rounded-xl border border-dashed border-border px-4 py-2.5 text-sm font-medium text-link hover:bg-muted"
          >
            + Добавить накопитель
          </button>
        )}
      </div>
    )
  }

  return (
    <main inert={editingParts} aria-busy={editingParts} className="max-sm:px-3 max-sm:py-5 max-sm:[overflow-wrap:anywhere] mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="max-sm:text-2xl text-3xl font-bold tracking-tight text-foreground focus:outline-none">
            Моя сборка
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Настройте назначение и бюджет, затем выберите комплектующие</p>
        </div>
        <div className="max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>button]:min-h-11 max-sm:[&>button]:justify-center max-sm:[&>button]:px-1 max-[390px]:[&>button]:text-xs flex flex-wrap gap-2">
          <ShareBuild parts={buildParts(build)} disabled={isRecommending} />
          <button
            type="button"
            onClick={openSaveDialog}
            disabled={saving || isRecommending}
            className="cp-action disabled:opacity-60 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-link"
          >
            {saving ? 'Сохраняем…' : user && !loginRequired ? 'Сохранить' : 'Войти и сохранить'}
          </button>
          <button
            type="button"
            disabled={isRecommending}
            onClick={() => setOrderOpen(true)}
            className="max-sm:col-span-2 max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-2 cp-action rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
          >
            Список для заказа
            {!isRecommending && total > 0 && (
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs tabular-nums sm:hidden">
                {noPriceCats.length > 0 && 'от '}{formatPrice(total)}
              </span>
            )}
          </button>
        </div>
      </div>

      <section className="max-sm:mt-4 max-sm:gap-4 max-sm:p-3 mt-5 grid gap-5 rounded-xl border border-border bg-card p-4 lg:grid-cols-[1.2fr_1.6fr]">
        <fieldset className="min-w-0 text-sm font-medium text-foreground">
          <legend>Для чего нужен ПК</legend>
          <p className="mt-1 text-xs font-normal leading-5 text-muted-foreground">
            Можно выбрать несколько назначений — подбор учтёт приоритеты каждого.
          </p>
          <div className="max-sm:grid max-sm:grid-cols-2 max-sm:[&>button]:px-1 max-sm:[&>button:last-child:nth-child(odd)]:col-span-2 mt-3 flex flex-wrap gap-2">
            {(profiles.length > 0 ? profiles : purposes.map((name) => ({ id: name, name }))).map((profile) => {
              const selected = purposes.includes(profile.name)
              return (
                <button
                  key={profile.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setPurposes((current) => {
                      if (current.includes(profile.name)) {
                        return current.length === 1 ? current : current.filter((name) => name !== profile.name)
                      }
                      return [...current, profile.name]
                    })
                  }}
                  className={`cp-action min-h-11 rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-link ${
                    selected
                      ? 'border-link bg-selected font-semibold text-link-strong'
                      : 'border-border bg-card text-foreground hover:bg-muted'
                  }`}
                >
                  {capitalize(profile.name)}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="min-w-0">
          <div className="max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:items-center max-sm:gap-x-2">
            <label htmlFor="build-budget" className="text-sm font-medium text-foreground">Бюджет сборки</label>
            <div className="max-sm:contents mt-2 flex flex-wrap items-center gap-3">
              <input
                id="build-budget"
                type="range"
                min={30_000}
                max={300_000}
                step={1000}
                value={Math.min(300_000, Math.max(30_000, budget))}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="max-sm:col-span-2 max-sm:row-start-2 min-h-11 w-full min-w-0 flex-1 accent-link sm:w-auto"
              />
              <div className="max-sm:col-start-2 max-sm:row-start-1 flex items-center gap-2">
                <input
                  type="number"
                  value={budget}
                  min={30_000}
                  max={300_000}
                  step={1000}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  aria-label="Бюджет в рублях"
                  className="max-sm:text-base min-h-11 w-28 rounded-lg border border-border px-2.5 py-2 text-right text-sm outline-none focus:border-link"
                />
                <span className="text-sm text-muted-foreground">₽</span>
              </div>
            </div>
          </div>
          <div className="max-sm:mt-0 mt-1 flex justify-between text-xs text-subtle"><span>30 000 ₽</span><span>300 000 ₽</span></div>
          <p role="status" className="mt-2 min-h-5 text-xs text-link" aria-live="polite">
            {isRecommending ? 'Подбираем совместимую сборку…' : 'Сборка обновляется при изменении параметров.'}
          </p>
          <label htmlFor="memory-capacity" className="mt-2 block text-sm font-medium text-foreground">
            Желаемый объём ОЗУ
          </label>
          <div className="relative mt-2 w-full sm:w-[17rem]">
            <select
              id="memory-capacity"
              value={memoryCapacityGb ?? ''}
              onChange={(event) => setMemoryCapacityGb(event.target.value ? Number(event.target.value) : null)}
              className="block min-h-11 w-full appearance-none rounded-lg border border-border bg-card px-5 py-2 text-center text-sm [text-align-last:center] outline-none focus:border-link max-[359px]:text-[13px] forced-colors:appearance-auto"
            >
              <option value="">Любой — подобрать под бюджет</option>
              {[8, 16, 32, 64, 96, 128, 192].map((capacity) => (
                <option key={capacity} value={capacity}>{capacity} ГБ</option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              size={16}
              className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-foreground forced-colors:hidden"
            />
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Подберём количество планок с учётом слотов и лимита материнской платы.
          </p>
        </div>
      </section>

      <details className="mt-4 rounded-xl border border-border bg-card px-4 py-3" open>
        <summary className="min-h-11 cursor-pointer text-sm font-semibold text-foreground">Почему такая сборка</summary>
        <p className="max-w-[75ch] pb-2 text-sm leading-6 text-muted-foreground">{budgetExplanation(purposes)}</p>
        {lockedComponentIds.length > 0 && (
          <p className="pb-2 text-sm leading-6 text-link-strong">
            Закреплено деталей: {lockedComponentIds.length}. Автоподбор сохранит их и изменит остальные компоненты.
          </p>
        )}
      </details>

      {recommendationError && !isRecommending && (
        <LoadingError
          message={recommendationError}
          retry={() => setRetryNumber((value) => value + 1)}
        />
      )}
      {notice && !isRecommending && !saveOpen && <BuildNotice notice={notice} />}

      {isRecommending ? <BuildRowsSkeleton /> : (
      <div className="cp-loaded mt-6 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Левая колонка — строки сборки */}
        <div className="min-w-0 space-y-3">
          {BUILD_CATEGORIES.map((cat) => {
            const item = build.items[cat]
            const bad = rejected[cat]
            const rowWarnings = item ? warningsFor(item.component.name) : []
            const isUnknown = rowWarnings.some((w) => UNKNOWN_CODES.has(w.code))
            const hasNotice = rowWarnings.length > 0
            return (
              <div key={cat}>
                <div onPointerMove={moveCardLight} className="max-sm:p-3 max-sm:gap-2.5 cp-card flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:gap-4">
                  <span className="flex w-full items-center gap-2 text-xs text-muted-foreground sm:w-28 sm:shrink-0"><CategoryIcon category={cat} />{CATEGORY_LABEL[cat]}</span>
                  {item ? (
                    <>
                      <ComponentImage
                        src={item.component.image_url}
                        alt={item.component.name}
                        category={cat}
                        className="h-16 w-16 sm:h-20 sm:w-20"
                      />
                      <button
                        type="button"
                        onClick={() => showPrices(item.component.id)}
                        className="max-sm:basis-[calc(100%-5rem)] cp-model min-w-0 flex-1 basis-48 text-left"
                      >
                        <span className="block break-words text-sm font-semibold text-foreground">
                          {item.component.name}
                        </span>
                        <span className="block text-xs leading-5 text-muted-foreground">{specLine(item.component)}</span>
                        {cat === 'memory' && (
                          <span className="block text-xs font-medium text-link">
                            Выбрано планок: {item.quantity ?? item.component.modules_count ?? 1}
                          </span>
                        )}
                      </button>
                      {isUnknown ? (
                        <span className="shrink-0 rounded-full bg-caution-tint px-2.5 py-1 text-xs font-medium text-caution">
                          Не подтверждается
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-positive-tint px-2.5 py-1 text-xs font-medium text-positive">
                          Подходит
                        </span>
                      )}
                      <span className="max-sm:ml-auto max-sm:w-auto max-sm:text-right w-full text-left sm:w-28 sm:shrink-0 sm:text-right">
                        {item.price != null ? (
                          <>
                            <span className="block text-sm font-semibold text-foreground">
                              {formatPrice(item.price)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {cat === 'memory'
                                ? `${item.quantity ?? item.component.modules_count ?? 1} × ${formatPrice(item.unit_price)}`
                                : item.component.price_source ? `в ${item.component.price_source.store}` : ''}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="block rounded-full bg-muted px-2 py-0.5 text-center text-xs font-medium text-muted-foreground">
                              Цена не определена
                            </span>
                            <span className="block text-xs text-subtle">не входит в итог</span>
                          </>
                        )}
                      </span>
                      <span className="max-sm:gap-1.5 max-sm:[&>button]:px-1 max-sm:[&>button[aria-pressed]]:grow flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
                        {cat === 'memory' && (
                          <button
                            type="button"
                            onClick={() => attemptAdd('memory', item.component.id)}
                            aria-label={`Добавить ещё ${item.component.modules_count === 2 ? 'комплект из двух планок' : 'одну планку'} памяти`}
                            title={item.component.modules_count === 2 ? 'Добавить такой же комплект 2 шт.' : 'Добавить одну планку'}
                            className="cp-action min-h-11 min-w-11 rounded-lg border border-link px-2.5 py-1.5 text-sm font-semibold text-link hover:bg-muted"
                          >
                            +
                          </button>
                        )}
                        <button
                          type="button"
                          aria-pressed={lockedComponentIds.includes(item.component.id)}
                          onClick={() => setLockedComponentIds((ids) => ids.includes(item.component.id)
                            ? ids.filter((id) => id !== item.component.id)
                            : [...ids, item.component.id])}
                          className={`cp-action ${cat === 'memory' ? 'max-[370px]:min-w-11' : ''} min-h-11 rounded-lg border px-3 py-2 text-xs font-medium ${
                            lockedComponentIds.includes(item.component.id)
                              ? 'border-link bg-selected text-link-strong'
                              : 'border-border text-foreground hover:bg-muted'
                          }`}
                        >
                          {cat === 'memory' && <Pin aria-hidden="true" size={16} className="mx-auto min-[370px]:hidden" />}
                          <span className={cat === 'memory' ? 'max-[370px]:sr-only' : undefined}>
                            {lockedComponentIds.includes(item.component.id) ? 'Закреплено' : 'Закрепить'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/configurator/replace/${cat}`)}
                          className="max-sm:grow cp-action min-h-11 rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          Заменить
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(item)}
                          aria-label={`Убрать: ${CATEGORY_LABEL[cat]}`}
                          className="cp-action min-h-11 min-w-11 rounded-lg border border-border px-2 py-2 text-xs text-muted-foreground hover:bg-muted"
                        >
                          ✕
                        </button>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">Не выбрано</span>
                        <span className="block text-xs text-muted-foreground">{EMPTY_HINT[cat]}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        Не выбрано
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/configurator/replace/${cat}`)}
                        className="cp-action min-h-11 shrink-0 rounded-lg bg-action px-4 py-2 text-xs font-semibold text-white hover:bg-action-hover"
                      >
                        Выбрать
                      </button>
                    </>
                  )}
                </div>

                <details className="mx-2 border-x border-b border-border bg-inset px-4 py-2">
                  <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-link-strong">
                    Зачем нужна деталь · на чём можно сэкономить
                  </summary>
                  <div className="max-w-[75ch] space-y-2 pb-3 text-sm leading-6 text-muted-foreground">
                    <p>{COMPONENT_GUIDES[cat].purpose}</p>
                    <p><span className="font-medium text-foreground">Как сэкономить: </span>{COMPONENT_GUIDES[cat].saving}</p>
                    <p><span className="font-medium text-foreground">Важно: </span>{COMPONENT_GUIDES[cat].caution}</p>
                  </div>
                </details>

                {/* Предупреждения по сохранённой детали (BIOS, частота ОЗУ, запас БП) */}
                {item && hasNotice && (
                  <div className="mt-2 rounded-xl border border-[#F3E3B8] dark:border-[#77572f] bg-[#FFFCF3] dark:bg-caution-tint p-4">
                    <p className="text-sm font-semibold text-caution">
                      {isUnknown ? 'Совместимость не подтверждается' : 'Есть замечания к детали'}
                    </p>
                    {rowWarnings.map((w, i) => (
                      <p key={i} className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {w.reason} {w.action}
                      </p>
                    ))}
                    {WARNING_HINT[rowWarnings[0].code] && (
                      <div className="mt-3 rounded-lg border border-[#F3E3B8] dark:border-[#77572f] bg-card px-3 py-2">
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {WARNING_HINT[rowWarnings[0].code].title}.
                          </span>{' '}
                          {WARNING_HINT[rowWarnings[0].code].text}
                        </p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => alternatives[cat]
                        ? setAlternatives((prev) => ({ ...prev, [cat]: undefined }))
                        : probeAlternatives(build, cat, item.component.id)}
                      className="cp-action mt-3 min-h-11 rounded-lg border border-caution px-3 py-2 text-xs font-semibold text-[#8A5200] dark:text-caution hover:bg-card"
                    >
                      {alternatives[cat] ? 'Скрыть варианты замены' : 'Подобрать совместимую замену'}
                    </button>
                    {(alternatives[cat] ?? []).length > 0 && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {alternatives[cat]!.map((alt) => (
                          <div key={alt.component.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
                            <ComponentImage src={alt.component.image_url} alt={alt.component.name} category={cat} className="h-14 w-14" />
                            <div className="min-w-0 flex-1">
                              <span className="block break-words text-sm font-medium text-foreground">{alt.component.name}</span>
                              <span className="block text-xs leading-5 text-muted-foreground">{specLine(alt.component)}</span>
                              <span className="block text-xs font-medium text-foreground">{formatPrice(alt.price)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => attemptAdd(cat, alt.component.id)}
                              className="cp-action min-h-11 rounded-lg bg-action px-3 py-2 text-xs font-semibold text-white hover:bg-action-hover"
                            >Выбрать</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Отклонённая деталь + объяснение + альтернативы */}
                {bad && (
                  <div className="mt-2 rounded-xl border border-[#F3C1BD] dark:border-[#7b404c] bg-[#FFF7F6] dark:bg-negative-tint p-4">
                    <div className="max-sm:flex-wrap flex items-center gap-4">
                      <span className="flex w-full items-center gap-2 text-xs text-muted-foreground sm:w-28 sm:shrink-0"><CategoryIcon category={cat} />{CATEGORY_LABEL[cat]}</span>
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground">
                          {bad.component.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">{specLine(bad.component)}</span>
                      </div>
                      <span className="shrink-0 rounded-full bg-negative-tint px-2.5 py-1 text-xs font-medium text-negative">
                        Не подходит
                      </span>
                      <span className="w-24 shrink-0 text-right text-sm font-semibold text-foreground">
                        {formatPrice(bad.component.best_price)}
                      </span>
                    </div>
                    <div className="mt-3 border-t border-[#F3C1BD] dark:border-[#7b404c] pt-3">
                      <p className="text-sm font-semibold text-negative">
                        {CATEGORY_LABEL[cat]} не подходит к сборке
                      </p>
                      {bad.warnings.map((w, i) => (
                        <p key={i} className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {w.reason} {w.action}
                        </p>
                      ))}
                      {WARNING_HINT[bad.warnings[0]?.code ?? ''] && (
                        <div className="mt-3 rounded-lg border border-[#F3C1BD] dark:border-[#7b404c] bg-card px-3 py-2">
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              {WARNING_HINT[bad.warnings[0].code].title}.
                            </span>{' '}
                            {WARNING_HINT[bad.warnings[0].code].text}
                          </p>
                        </div>
                      )}
                      {(alternatives[cat] ?? []).length > 0 && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {alternatives[cat]!.map((alt) => (
                            <div
                              key={alt.component.id}
                              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <span className="block truncate text-sm font-medium text-foreground">
                                  {alt.component.name}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {alt.price != null && alt.price - (bad.component.best_price ?? 0) !== 0
                                    ? `${alt.price - (bad.component.best_price ?? 0) > 0 ? '+' : '−'}${Math.abs(
                                        alt.price - (bad.component.best_price ?? 0),
                                      ).toLocaleString('ru-RU')} ₽ к сборке`
                                    : formatPrice(alt.price)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => attemptAdd(cat, alt.component.id)}
                                className="cp-action shrink-0 rounded-lg bg-action px-3 py-1.5 text-xs font-semibold text-white hover:bg-action-hover"
                              >
                                Выбрать
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Накопители (несколько штук) — после памяти, как в макете */}
                {cat === 'memory' && renderStorageBlock()}
              </div>
            )
          })}
        </div>

        {/* Правая колонка */}
        <aside className="max-sm:min-w-0 space-y-4">
          <div className="max-sm:p-3 rounded-xl border border-border bg-card p-5">
            <p className="text-xs text-muted-foreground">Итого по выбранным предложениям</p>
            <p className="mt-1 text-3xl font-bold text-foreground">{formatPrice(total)}</p>
            {noPriceCats.length > 0 && (
              <p className="mt-1 text-xs text-subtle">
                Без {noPriceCats.map((c) => CATEGORY_LABEL[c].toLowerCase()).join(' и ')}: цены нет
              </p>
            )}
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-divider">
              <div
                className={`h-full rounded-full ${remaining >= 0 ? 'bg-action' : 'bg-negative'}`}
                style={{ width: `${Math.min(100, budget > 0 ? (total / budget) * 100 : 100)}%` }}
              />
            </div>
            <div className="max-sm:flex-wrap max-sm:gap-1 mt-2 flex justify-between text-xs text-muted-foreground">
              <span>Бюджет {formatPrice(budget)}</span>
              <span className={remaining < 0 ? 'font-medium text-negative' : ''}>
                {remaining >= 0
                  ? `Осталось ${formatPrice(remaining)}`
                  : `Превышение на ${formatPrice(-remaining)}`}
              </span>
            </div>
          </div>

          <div className="max-sm:p-3 rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">Проверка совместимости</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {cpu && mb && (
                <li className="flex items-center justify-between gap-2 border-b border-divider pb-2.5">
                  <span className="text-muted-foreground">Сокет процессора и платы</span>
                  {cpu.socket === mb.socket ? (
                    <span className="font-medium text-positive">{cpu.socket} ✓</span>
                  ) : (
                    <span className="font-medium text-negative">{cpu.socket} ≠ {mb.socket}</span>
                  )}
                </li>
              )}
              {cpu && mb && (
                <li className="flex items-center justify-between gap-2 border-b border-divider pb-2.5">
                  <span className="text-muted-foreground">Поддержка процессора платой</span>
                  {cpuSupportWarnings.some((w) => w.code === 'cpu_support_unknown') ? (
                    <span className="font-medium text-caution">не подтверждается</span>
                  ) : cpuSupportWarnings.some((w) => w.code === 'bios_update_required') ? (
                    <span className="font-medium text-caution">с обновлением BIOS</span>
                  ) : (
                    <span className="font-medium text-positive">подтверждена ✓</span>
                  )}
                </li>
              )}
              {mb && ram && (
                <li className="flex items-center justify-between gap-2 border-b border-divider pb-2.5">
                  <span className="text-muted-foreground">Тип памяти</span>
                  {mb.memory_type === ram.memory_type ? (
                    <span className="font-medium text-positive">{ram.memory_type} ✓</span>
                  ) : (
                    <span className="font-medium text-negative">{ram.memory_type} ≠ {mb.memory_type}</span>
                  )}
                </li>
              )}
              {!cpu || !mb ? (
                <li className="text-xs text-subtle">
                  Добавьте процессор и материнскую плату — покажем детали проверки
                </li>
              ) : null}
            </ul>
          </div>

          <PowerChart items={build.items} />

          {prices.loading && <PriceSkeleton />}
          {prices.failed && <LoadingError message="Не удалось получить цены." retry={prices.retry} />}
          {pricePanel && prices.sortedOffers.length > 0 && (
            <div key={pricePanel.id} className="max-sm:p-3 cp-loaded rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">Цены: {pricePanel.name}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {prices.sortedOffers
                  .map((o, i) => (
                    <li key={o.store_id} className="flex items-start justify-between gap-2">
                      <span>
                        {o.url ? (
                          <a
                            href={o.url}
                            target="_blank"
                            rel="noreferrer"
                            className="cp-link text-link hover:underline"
                          >
                            {o.store_name} ↗
                          </a>
                        ) : (
                          <span className="text-muted-foreground">{o.store_name}</span>
                        )}
                        {o.availability === 'unknown' && (
                          <span className="block text-xs text-caution">наличие не подтверждено</span>
                        )}
                      </span>
                      <span className="text-right font-medium text-foreground">
                        {formatPrice(pricePanel.category === 'memory' ? o.price / (pricePanel.modules_count ?? 1) : o.price)}
                        {pricePanel.category === 'memory' && (
                          <span className="block text-xs font-normal text-muted-foreground">
                            {(pricePanel.modules_count ?? 1) === 1
                              ? 'за одну планку'
                              : `за планку · магазинный комплект ${pricePanel.modules_count} шт. — ${formatPrice(o.price)}`}
                          </span>
                        )}
                        {i === 0 && !o.is_stale && !o.is_demo && (
                          <span className="ml-1 text-xs font-medium text-positive">· лучшая подтверждённая цена</span>
                        )}
                        {o.is_demo && (
                          <span className="ml-1 rounded-full bg-caution-tint px-1.5 py-0.5 text-xs font-medium text-caution">
                            демо-цена
                          </span>
                        )}
                        {!o.is_demo && o.is_stale && (
                          <span className="ml-1 rounded-full bg-caution-tint px-1.5 py-0.5 text-xs font-medium text-caution">
                            не актуально
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
      )}

      {(removal || editError) && <div aria-hidden="true" className="h-36 sm:h-20" />}
      {!saveOpen && !orderOpen && (removal || editError) && (
        <div
          key={removal?.id}
          data-timed={Boolean(removal && !editError && !editingParts)}
          onAnimationEnd={event => {
            if (event.target === event.currentTarget && event.animationName === 'cp-undo-dismiss'
              && !editingParts && !editError) {
              setRemoval(null)
            }
          }}
          className="cp-loaded cp-undo fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-lg flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-xl sm:inset-x-5">
          <div role="status" className="min-w-0 flex-1 basis-44">
            {removal && <p className="line-clamp-2">Удалено · {removal.name}</p>}
            {editError && <p className="text-negative">{editError}</p>}
          </div>
          {removal && (
            <button type="button" onClick={undoRemoval} disabled={editingParts}
              className="cp-action relative inline-flex min-h-11 items-center gap-2 rounded-lg bg-action px-3 font-semibold text-white hover:bg-action-hover disabled:opacity-60">
              <Undo2 size={16} aria-hidden="true" /> Вернуть действие
              <span className="cp-undo-timer" aria-hidden="true" />
            </button>
          )}
          <button type="button" aria-label="Закрыть уведомление"
            onClick={() => { setRemoval(null); setEditError('') }}
            className="cp-icon inline-flex size-11 items-center justify-center rounded-full hover:bg-muted">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      {!saveOpen && !orderOpen && <BackToTop headingRef={headingRef} />}

      {/* Название сохраняемой сборки */}
      {saveOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 dark:bg-black/70 p-4"
          onClick={(e) => e.target === e.currentTarget && !saving && setSaveOpen(false)}
          role="presentation"
        >
          <form
            onSubmit={(e) => { e.preventDefault(); void handleSave() }}
            className="max-sm:p-4 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain w-full max-w-md rounded-2xl bg-card p-5 shadow-xl"
          >
            <h2 className="text-base font-semibold text-foreground">Сохранить сборку</h2>
            <label htmlFor="save-build-name" className="mt-4 block text-sm font-medium text-foreground">
              Название сборки
            </label>
            <input
              id="save-build-name"
              disabled={saving || loginRequired}
              autoFocus
              required
              maxLength={150}
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Например, Игровой ПК"
              className="max-sm:text-base mt-2 w-full rounded-lg border border-border px-3 py-2.5 text-sm outline-none focus:border-link"
            />
            {notice?.kind === 'error' && <BuildNotice notice={notice} />}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveOpen(false)}
                disabled={saving}
                className="cp-action rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-muted"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving || (!loginRequired && !saveName.trim())}
                className="cp-action rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-60"
              >
                {loginRequired ? 'Войти снова' : saving ? 'Сохраняем…' : 'Сохранить'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Список для заказа */}
      {orderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 dark:bg-black/70 p-4"
          onClick={(e) => e.target === e.currentTarget && setOrderOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setOrderOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Список для заказа"
            className="max-sm:p-4 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain w-full max-w-lg rounded-2xl bg-card p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Список для заказа</h2>
              <button
                type="button"
                onClick={() => setOrderOpen(false)}
                aria-label="Закрыть"
                className="max-sm:size-11 cp-action rounded-lg border border-border px-2.5 py-1 text-sm text-muted-foreground hover:bg-muted"
              >
                ✕
              </button>
            </div>
            <ul className="mt-4 divide-y divide-divider">
              {Object.entries(build.items).map(([cat, item]) => (
                <li key={cat} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="max-sm:whitespace-normal block truncate font-medium text-foreground">
                      {item?.component.name}
                      {item && (cat === 'memory' || cat === 'storage') && item.quantity > 1 ? ` × ${item.quantity}` : ''}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item?.component.price_source?.store ?? 'цена не определена'}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-foreground">
                    {formatPrice(item?.price)}
                  </span>
                </li>
              ))}
              {(build.storage_items ?? []).slice(1).map((item) => (
                <li
                  key={`storage-${item.component.id}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span className="min-w-0">
                    <span className="max-sm:whitespace-normal block truncate font-medium text-foreground">
                      {item.component.name}{(item.quantity ?? 1) > 1 ? ` × ${item.quantity}` : ''}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.component.price_source?.store ?? 'цена не определена'}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-foreground">
                    {formatPrice(item.price)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-divider pt-3">
              <span className="text-sm text-muted-foreground">Итого</span>
              <span className="text-xl font-bold text-foreground">{formatPrice(total)}</span>
            </div>
            {!build.is_complete && (
              <p className="mt-2 text-xs text-caution">
                Сборка неполная: не хватает —{' '}
                {build.missing_categories.map((c) => CATEGORY_LABEL[c].toLowerCase()).join(', ')}.
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
