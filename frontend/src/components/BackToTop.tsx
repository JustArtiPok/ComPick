import { useSyncExternalStore, type RefObject } from 'react'
import { ArrowUp } from 'lucide-react'

function subscribeToScroll(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true })
  return () => window.removeEventListener('scroll', onChange)
}

export default function BackToTop({ headingRef }: { headingRef: RefObject<HTMLHeadingElement | null> }) {
  const visible = useSyncExternalStore(subscribeToScroll, () => window.scrollY > 300)
  if (!visible) return null

  function scrollToTop() {
    headingRef.current?.focus({ preventScroll: true })
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  return (
    <div className="cp-loaded fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-3 z-30 sm:right-5">
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Наверх"
        title="Наверх"
        className="cp-action flex size-12 items-center justify-center gap-2 rounded-full bg-[#6246d8] text-sm font-semibold text-white shadow-lg ring-1 ring-white/80 dark:ring-[#8f78f0] hover:bg-[#5438c5] xl:w-auto xl:px-4"
      >
        <ArrowUp className="size-5" aria-hidden="true" />
        <span className="hidden xl:inline">Наверх</span>
      </button>
    </div>
  )
}
