import { Heart } from 'lucide-react'
import type { Component } from '@/types/api'

interface Props {
  item: Component
  active: boolean
  toggle: (id: string) => void
  labeled?: boolean
}

export default function FavoriteButton({ item, active, toggle, labeled }: Props) {
  const action = active ? 'Убрать из избранного' : 'Добавить в избранное'
  return (
    <button
      type="button"
      aria-label={`${action} — ${item.name}`}
      aria-pressed={active}
      title={action}
      onClick={() => toggle(item.id)}
      className={`cp-action inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand ${labeled ? 'px-4' : 'w-11'} ${active
        ? 'border-brand bg-brand-tint text-brand'
        : 'border-border text-muted-foreground hover:bg-muted hover:text-brand'}`}
    >
      <Heart size={19} fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
      {labeled && (active ? 'В избранном' : 'В избранное')}
    </button>
  )
}
