import { Skeleton } from '@/components/ui/skeleton'

export function LoadingError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="mt-4 rounded-lg bg-[#FDECEA] px-3 py-3 text-sm text-[#B3261E]">
      <p>{message}</p>
      <button type="button" onClick={retry} className="cp-action mt-2 min-h-11 rounded-lg border border-[#B3261E] px-3 py-2 font-medium hover:bg-white">
        Повторить
      </button>
    </div>
  )
}

export function PriceSkeleton() {
  return (
    <div role="status" className="space-y-4 rounded-xl border border-[#E8E9EE] bg-white p-5">
      <span className="sr-only">Загружаем цены…</span>
      <Skeleton className="h-5 w-3/4" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-2/5" /><Skeleton className="h-5 w-1/4" />
        </div>
      ))}
    </div>
  )
}

export function BuildRowsSkeleton() {
  return (
    <div role="status" className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <span className="sr-only">Подбираем комплектующие и рассчитываем стоимость…</span>
      <div className="min-w-0 space-y-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index}>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E8E9EE] p-4 sm:gap-4">
              <Skeleton className="h-4 w-full sm:w-28" />
              <Skeleton className="size-16 shrink-0 sm:size-20" />
              <div className="min-w-0 flex-1 basis-36 space-y-2">
                <Skeleton className="h-5 w-4/5" /><Skeleton className="h-4 w-3/5" />
              </div>
              <Skeleton className="h-6 w-24" />
              <div className="flex w-full gap-2 sm:w-auto">
                <Skeleton className="h-11 w-24" /><Skeleton className="h-11 w-24" /><Skeleton className="size-11" />
              </div>
            </div>
            <div className="mx-2 rounded-b-xl border border-t-0 border-[#E8E9EE] px-4 py-6">
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-4 lg:col-start-2 lg:row-start-1">
        <div className="space-y-3 rounded-xl border border-[#E8E9EE] bg-white p-5">
          <Skeleton className="h-4 w-3/5" /><Skeleton className="h-9 w-1/2" />
          <Skeleton className="h-1.5 w-full" /><Skeleton className="h-4 w-4/5" />
        </div>
        <div className="hidden space-y-5 rounded-xl border border-[#E8E9EE] p-5 lg:block">
          <Skeleton className="h-5 w-2/3" />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-6 w-full" />)}
        </div>
      </div>
    </div>
  )
}

export function ConfiguratorSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8" aria-busy="true">
      <h1 className="text-3xl font-bold tracking-tight text-[#16181D]">Моя сборка</h1>
      <Skeleton className="mt-1 h-5 w-3/4 max-w-md" />
      <div className="mt-5 grid gap-5 rounded-xl border border-[#E8E9EE] p-4 lg:grid-cols-[1.2fr_1.6fr]">
        <div className="space-y-3">
          <Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-11/12" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className={i < 3 ? 'h-11 w-20' : 'h-11 w-36'} />)}
          </div>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-5 w-36" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-2 flex-1" /><Skeleton className="h-11 w-28" />
          </div>
          <Skeleton className="h-4 w-2/3" /><Skeleton className="h-5 w-40" />
          <Skeleton className="h-11 w-full sm:w-[17rem]" /><Skeleton className="h-4 w-4/5" />
        </div>
      </div>
      <div className="mt-4 space-y-4 rounded-xl border border-[#E8E9EE] p-5">
        <Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" />
      </div>
      <BuildRowsSkeleton />
    </main>
  )
}

export function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8" aria-busy="true" aria-label="Загружаем карточку комплектующего">
      <Skeleton className="h-5 w-44" /><Skeleton className="mt-2 h-9 w-3/4" /><Skeleton className="mt-1 h-5 w-40" />
      <div className="mt-5 grid gap-5 rounded-2xl border border-[#E8E9EE] p-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:p-5">
        <Skeleton className="size-32 sm:size-36" />
        <div className="space-y-3">
          <Skeleton className="h-6 w-1/2" /><Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-2/3" />
        </div>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="h-fit rounded-2xl border border-[#E8E9EE] p-5"><Skeleton className="my-3 h-5 w-3/5" /></div>
        <PriceSkeleton />
      </div>
    </main>
  )
}

export function BuildCardsSkeleton({ saved = false }: { saved?: boolean }) {
  return (
    <div role="status" className={saved ? 'mt-4 grid gap-4 md:grid-cols-2' : 'mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3'}>
      <span className="sr-only">{saved ? 'Загружаем сохранённые сборки…' : 'Подбираем сборки…'}</span>
      {Array.from({ length: saved ? 2 : 3 }, (_, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-[#E8E9EE] p-5">
          <Skeleton className="h-6 w-3/4" /><Skeleton className="h-4 w-1/2" />
          {saved && [0, 1, 2, 3, 4].map((j) => <Skeleton key={j} className="h-3 w-full" />)}
          <Skeleton className="h-7 w-2/5" /><Skeleton className="h-11 w-full" />
        </div>
      ))}
    </div>
  )
}
