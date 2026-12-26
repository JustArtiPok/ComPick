import { useRef, useState } from 'react'
import { Share2 } from 'lucide-react'
import { sharePath, type SharedPart } from '@/lib/shareBuild'

export default function ShareBuild({ parts, disabled }: { parts: SharedPart[]; disabled?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const url = window.location.origin + sharePath(parts)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Ссылка скопирована')
    } catch {
      field.current?.focus()
      field.current?.select()
      setMessage('Скопируйте выделенную ссылку вручную.')
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled || !parts.length}
        onClick={() => { setMessage(''); dialog.current?.showModal() }}
        className="cp-action inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
      >
        <Share2 size={16} aria-hidden="true" /> Поделиться
      </button>
      <dialog ref={dialog} aria-label="Поделиться сборкой"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-card p-5 text-foreground shadow-xl backdrop:bg-black/50">
        <h2 className="text-lg font-semibold">Поделиться сборкой</h2>
        <p className="my-3 text-sm text-muted-foreground">
          Любой, у кого есть ссылка, увидит состав сборки без входа. Последующие изменения в ссылку не попадут.
        </p>
        <input ref={field} readOnly aria-label="Ссылка на сборку" value={url} onFocus={e => e.target.select()}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{message}</p>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <button type="button" className="cp-action rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
            onClick={() => dialog.current?.close()}>Закрыть</button>
          <button type="button" className="cp-action rounded-lg bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover"
            onClick={copy}>Скопировать ссылку</button>
        </div>
      </dialog>
    </>
  )
}
