import { useCallback, useRef, useState } from 'react'

type Props = {
  onFile: (file: File) => void
  disabled?: boolean
}

export function DropZone({ onFile, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const f = files?.[0]
      if (f && f.type === 'application/pdf') onFile(f)
    },
    [onFile],
  )

  return (
    <div
      className={`drop-zone ${dragActive ? 'drop-zone--active' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setDragActive(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragActive(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragActive(false)
        handleFiles(e.dataTransfer.files)
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="drop-zone__input"
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="drop-zone__icon" aria-hidden>
        <svg width="48" height="56" viewBox="0 0 48 56" fill="none">
          <path
            d="M8 6h20l12 12v34a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"
            stroke="currentColor"
            strokeWidth="2"
            fill="var(--drop-zone-icon-fill)"
          />
          <path d="M26 6v12h12" stroke="currentColor" strokeWidth="2" />
          <path
            d="M24 28v12m0 0l-4-4m4 4l4-4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <button
        type="button"
        className="drop-zone__btn"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        Choose PDF file
      </button>
      <p className="drop-zone__hint">or drag and drop your PDF here</p>
    </div>
  )
}
