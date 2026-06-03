import type { Tool } from '../types/annotations'

type Props = {
  tool: Tool
  onToolChange: (t: Tool) => void
  canEditPdfText: boolean
  onEditPdfText: () => void
  color: string
  onColorChange: (c: string) => void
  scale: number
  onScaleChange: (s: number) => void
  textSizePx: number
  onTextSizeChange: (n: number) => void
  onUndo: () => void
  onClear: () => void
  onExport: () => void
  canExport: boolean
  exporting?: boolean
  annotationCount: number
  documentTitle?: string | null
  onCloseDocument?: () => void
}

export function Toolbar({
  tool,
  onToolChange,
  canEditPdfText,
  onEditPdfText,
  color,
  onColorChange,
  scale,
  onScaleChange,
  textSizePx,
  onTextSizeChange,
  onUndo,
  onClear,
  onExport,
  canExport,
  exporting = false,
  annotationCount,
  documentTitle,
  onCloseDocument,
}: Props) {
  const bumpZoom = (delta: number) => {
    const next = Math.round((scale + delta) * 100) / 100
    onScaleChange(Math.min(2, Math.max(0.5, next)))
  }

  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <span className="toolbar__logo" aria-hidden>
          ◆
        </span>
        <span className="toolbar__title">PDF Studio</span>
      </div>

      {documentTitle && onCloseDocument && (
        <div className="toolbar__doc">
          <button
            type="button"
            className="toolbar__back"
            onClick={onCloseDocument}
            title="Back to upload"
          >
            ← All files
          </button>
          <span className="toolbar__filename" title={documentTitle}>
            {documentTitle}
          </span>
        </div>
      )}

      <div className="toolbar__group" role="toolbar" aria-label="Editing tools">
        {(
          [
            ['select', 'Select', '⌖'],
            ['draw', 'Draw', '✎'],
            ['highlight', 'Highlight', '▨'],
            ['text', 'Add text', 'T'],
          ] as const
        ).map(([id, label, sym]) => (
          <button
            key={id}
            type="button"
            className={`toolbar__btn ${tool === id ? 'toolbar__btn--active' : ''}`}
            onClick={() => onToolChange(id)}
            title={label}
            aria-pressed={tool === id}
          >
            <span className="toolbar__sym" aria-hidden>
              {sym}
            </span>
            <span className="toolbar__label">{label}</span>
          </button>
        ))}
        <button
          type="button"
          className="toolbar__btn"
          disabled={!canEditPdfText}
          onClick={onEditPdfText}
          title="Select text in the PDF first, then click to replace it"
        >
          <span className="toolbar__sym" aria-hidden>
            Aa
          </span>
          <span className="toolbar__label">Edit selection</span>
        </button>
      </div>

      <div className="toolbar__group toolbar__group--compact">
        <label className="toolbar__field">
          <span className="toolbar__field-label">Ink</span>
          <input
            type="color"
            value={color}
            onChange={(e) => onColorChange(e.target.value)}
            aria-label="Color"
          />
        </label>
        <label className="toolbar__field">
          <span className="toolbar__field-label">Text</span>
          <input
            type="number"
            min={8}
            max={48}
            value={textSizePx}
            onChange={(e) =>
              onTextSizeChange(Number.parseInt(e.target.value, 10) || 14)
            }
            aria-label="Text size in pixels"
          />
        </label>
      </div>

      <div className="toolbar__group toolbar__group--zoom">
        <span className="toolbar__field-label">Zoom</span>
        <div className="toolbar__zoom">
          <button
            type="button"
            className="toolbar__zoom-btn"
            aria-label="Zoom out"
            disabled={scale <= 0.5}
            onClick={() => bumpZoom(-0.1)}
          >
            −
          </button>
          <span className="toolbar__zoom-val">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            className="toolbar__zoom-btn"
            aria-label="Zoom in"
            disabled={scale >= 2}
            onClick={() => bumpZoom(0.1)}
          >
            +
          </button>
        </div>
        <label className="toolbar__field toolbar__field--zoom-slider">
          <input
            type="range"
            min={50}
            max={200}
            step={10}
            value={Math.round(scale * 100)}
            onChange={(e) => onScaleChange(Number(e.target.value) / 100)}
            aria-label="Zoom"
          />
        </label>
      </div>

      <div className="toolbar__group toolbar__group--actions">
        <button type="button" className="toolbar__btn" onClick={onUndo} disabled={!annotationCount}>
          Undo
        </button>
        <button type="button" className="toolbar__btn" onClick={onClear} disabled={!annotationCount}>
          Clear all
        </button>
        <button
          type="button"
          className="toolbar__btn toolbar__btn--primary"
          onClick={onExport}
          disabled={!canExport || exporting}
        >
          {exporting ? 'Exporting…' : 'Export PDF'}
        </button>
      </div>
    </header>
  )
}
