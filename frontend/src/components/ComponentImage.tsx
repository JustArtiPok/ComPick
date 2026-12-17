import { useState } from 'react'
import CategoryIcon from '@/components/CategoryIcon'
import type { Category } from '@/types/api'

interface Props {
  src: string | null | undefined
  alt: string
  category: Category
  className?: string
  imageClassName?: string
}

/** Фотография конкретной модели; иконка появляется только если фото не загрузилось. */
export default function ComponentImage({ src, alt, category, className = '', imageClassName = '' }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const failed = Boolean(src && failedSrc === src)
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F5F6F8] ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSrc(src ?? null)}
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
