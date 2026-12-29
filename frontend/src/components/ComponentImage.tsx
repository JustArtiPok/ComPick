import { useState } from 'react'
import CategoryIcon from '@/components/CategoryIcon'
import type { Category } from '@/types/api'

// Vite подставляет только адреса файлов. Нужный размер загружает браузер.
const thumbnails = import.meta.glob<string>('../assets/thumbnails/*.webp', {
  eager: true,
  import: 'default',
  query: '?url&no-inline',
})

function previewSources(src: string) {
  if (!src.startsWith('/components/')) return undefined
  const name = src.slice('/components/'.length)
  const small = thumbnails[`../assets/thumbnails/112-${name}`]
  const large = thumbnails[`../assets/thumbnails/224-${name}`]
  if (!small) return undefined
  return `${small} 1x, ${large ?? src} 2x`
}

interface Props {
  src: string | null | undefined
  alt: string
  category: Category
  className?: string
  imageClassName?: string
  fullSize?: boolean
}

/** Фотография конкретной модели; иконка появляется только если фото не загрузилось. */
export default function ComponentImage({ src, alt, category, className = '', imageClassName = '', fullSize = false }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [failedPreview, setFailedPreview] = useState<string | null>(null)
  const sources = src && !fullSize && failedPreview !== src ? previewSources(src) : undefined
  const failed = Boolean(src && failedSrc === src)
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted ${className}`}>
      {src && !failed ? (
        <img
          key={sources ?? src}
          srcSet={sources}
          src={src}
          alt={alt}
          loading={fullSize ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            if (sources) setFailedPreview(src)
            else setFailedSrc(src)
          }}
          className={`h-full w-full object-contain ${imageClassName}`}
        />
      ) : (
        <span role="img" aria-label={`${alt}: фотография недоступна`}>
          <CategoryIcon category={category} />
        </span>
      )}
    </span>
  )
}
