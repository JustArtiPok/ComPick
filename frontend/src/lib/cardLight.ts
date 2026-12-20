import type { PointerEvent } from 'react'

const canTrackLight = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')

// Меняем только фон карточки под мышью, без перерисовки списка в React.
export function moveCardLight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || !canTrackLight.matches) return

  const card = event.currentTarget
  const { left, top } = card.getBoundingClientRect()
  card.style.setProperty('--cp-light', `${event.clientX - left}px ${event.clientY - top}px`)
}
