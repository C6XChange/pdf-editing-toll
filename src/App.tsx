import { useCallback, useState } from 'react'
import { EncryptedPDFError, StandardFonts } from 'pdf-lib'
import type { PageViewport } from 'pdfjs-dist'
import { DropZone } from './components/DropZone'
import { PdfWorkspace } from './components/PdfWorkspace'
import { Toolbar } from './components/Toolbar'
import { exportPdfWithAnnotations } from './utils/exportPdf'
import { EDIT_FONT_OPTIONS } from './utils/pdfFonts'
import { viewportRectToPdf } from './utils/viewportPdf'
import type { Annotation, Tool } from './types/annotations'
import type { PdfTextSelection } from './types/pdfSelection'

type TextDraft = {
  pageIndex: number
  viewportX: number
  viewportY: number
  viewport: PageViewport
}

type EditTextDraft = {
  pageIndex: number
  viewport: PageViewport
  coverViewport: { x: number; y: number; w: number; h: number }
  oldText: string
}

function downloadBlob(data: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(data)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function App() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [baseName, setBaseName] = useState('document')
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [tool, setTool] = useState<Tool>('select')
  const [color, setColor] = useState('#e8a838')
  const [scale, setScale] = useState(1.1)
  const [textSizePx, setTextSizePx] = useState(16)
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null)
  const [textInput, setTextInput] = useState('')
  const [editDraft, setEditDraft] = useState<EditTextDraft | null>(null)
  const [editInput, setEditInput] = useState('')
  const [editFont, setEditFont] = useState<StandardFonts>(StandardFonts.Helvetica)
  const [pdfTextSelection, setPdfTextSelection] = useState<PdfTextSelection | null>(
    null,
  )
  const [docSession, setDocSession] = useState(0)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const onFile = useCallback((file: File) => {
    file.arrayBuffer().then((buf) => {
      setPdfBytes(new Uint8Array(buf))
      setBaseName(file.name.replace(/\.pdf$/i, '') || 'document')
      setAnnotations([])
      setTool('select')
      setPdfTextSelection(null)
      setDocSession((k) => k + 1)
    })
  }, [])

  const onAnnotationAdd = useCallback((a: Annotation) => {
    setAnnotations((prev) => [...prev, a])
  }, [])

  const onTextPlacement = useCallback(
    (payload: {
      pageIndex: number
      viewportX: number
      viewportY: number
      viewport: PageViewport
    }) => {
      setTextDraft(payload)
      setTextInput('')
    },
    [],
  )

  const onTextSelectionChange = useCallback((sel: PdfTextSelection | null) => {
    setPdfTextSelection(sel)
  }, [])

  const openEditModal = useCallback(() => {
    if (!pdfTextSelection) return
    setEditDraft({
      pageIndex: pdfTextSelection.pageIndex,
      viewport: pdfTextSelection.viewport,
      coverViewport: pdfTextSelection.coverViewport,
      oldText: pdfTextSelection.text,
    })
    setEditInput(pdfTextSelection.text)
  }, [pdfTextSelection])

  const commitEditReplace = useCallback(() => {
    if (!editDraft) {
      setEditInput('')
      return
    }
    const { pageIndex, viewport, coverViewport } = editDraft
    const cover = viewportRectToPdf(
      viewport,
      coverViewport.x,
      coverViewport.y,
      coverViewport.w,
      coverViewport.h,
    )
    const baseline = viewport.convertToPdfPoint(
      coverViewport.x,
      coverViewport.y + textSizePx * 0.88,
    )
    onAnnotationAdd({
      id: crypto.randomUUID(),
      type: 'textReplace',
      pageIndex,
      cover,
      textX: baseline[0],
      textY: baseline[1],
      newText: editInput,
      sizePt: textSizePx / scale,
      color,
      font: editFont,
    })
    setEditDraft(null)
    setEditInput('')
    window.getSelection()?.removeAllRanges()
    setPdfTextSelection(null)
  }, [editDraft, editInput, editFont, textSizePx, scale, color, onAnnotationAdd])

  const commitText = useCallback(() => {
    if (!textDraft || !textInput.trim()) {
      setTextDraft(null)
      return
    }
    const { pageIndex, viewportX, viewportY, viewport } = textDraft
    const baseline = viewport.convertToPdfPoint(
      viewportX,
      viewportY + textSizePx * 0.88,
    )
    onAnnotationAdd({
      id: crypto.randomUUID(),
      type: 'text',
      pageIndex,
      x: baseline[0],
      y: baseline[1],
      text: textInput.trim(),
      sizePt: textSizePx / scale,
      color,
    })
    setTextDraft(null)
    setTextInput('')
  }, [textDraft, textInput, textSizePx, scale, color, onAnnotationAdd])

  const onExport = useCallback(async () => {
    if (!pdfBytes) return
    setExportError(null)
    setExporting(true)
    try {
      const out = await exportPdfWithAnnotations(pdfBytes, annotations)
      downloadBlob(out, `${baseName}-edited.pdf`)
    } catch (e) {
      let msg = 'Export failed. Try another PDF or fewer edits.'
      if (e instanceof EncryptedPDFError) {
        msg =
          'This PDF is password-protected. Unlock it in another app, then export again.'
      } else if (e instanceof Error && e.message) {
        msg = e.message
      }
      setExportError(msg)
      console.error(e)
    } finally {
      setExporting(false)
    }
  }, [pdfBytes, annotations, baseName])

  const onUndo = useCallback(() => {
    setAnnotations((prev) => prev.slice(0, -1))
  }, [])

  const onClear = useCallback(() => {
    setAnnotations([])
  }, [])

  const closeDocument = useCallback(() => {
    setPdfBytes(null)
    setAnnotations([])
    setPdfTextSelection(null)
    setExportError(null)
    setTextDraft(null)
    setEditDraft(null)
    setDocSession((k) => k + 1)
  }, [])

  return (
    <div className="app">
      <Toolbar
        tool={tool}
        onToolChange={setTool}
        canEditPdfText={!!pdfTextSelection}
        onEditPdfText={openEditModal}
        color={color}
        onColorChange={setColor}
        scale={scale}
        onScaleChange={setScale}
        textSizePx={textSizePx}
        onTextSizeChange={setTextSizePx}
        onUndo={onUndo}
        onClear={onClear}
        onExport={onExport}
        canExport={!!pdfBytes}
        exporting={exporting}
        annotationCount={annotations.length}
        documentTitle={pdfBytes ? `${baseName}.pdf` : null}
        onCloseDocument={pdfBytes ? closeDocument : undefined}
      />

      {exportError && (
        <div className="app-banner app-banner--error" role="alert">
          <span>{exportError}</span>
          <button type="button" onClick={() => setExportError(null)} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      <main className="app__main">
        {!pdfBytes ? (
          <section className="app__empty">
            <h1>Edit PDFs in the browser</h1>
            <p className="app__lede">
              Use Select, drag to highlight text, then click Edit selection to replace it.
              Or draw, highlight, and add new text. Export saves a new PDF.
            </p>
            <DropZone onFile={onFile} />
          </section>
        ) : (
          <div className="app__viewer-wrap">
            <PdfWorkspace
              key={docSession}
              pdfBytes={pdfBytes}
              annotations={annotations}
              scale={scale}
              tool={tool}
              color={color}
              onAnnotationAdd={onAnnotationAdd}
              onTextPlacement={onTextPlacement}
              onTextSelectionChange={onTextSelectionChange}
            />
          </div>
        )}
      </main>

      {editDraft && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="modal">
            <h2 id="edit-modal-title">Replace text</h2>
            <p className="modal__hint">
              White box covers the selection; new text uses the font you pick (PDF standard
              fonts only). Complex layouts may need tweaks after export.
            </p>
            <label className="modal__field">
              <span className="modal__field-label">Font</span>
              <select
                className="modal__select"
                value={editFont}
                onChange={(e) => setEditFont(e.target.value as StandardFonts)}
              >
                {EDIT_FONT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <textarea
              className="modal__input modal__textarea"
              autoFocus
              rows={4}
              value={editInput}
              onChange={(e) => setEditInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditDraft(null)
              }}
            />
            <div className="modal__actions">
              <button type="button" onClick={() => setEditDraft(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="toolbar__btn--primary"
                onClick={commitEditReplace}
              >
                Apply change
              </button>
            </div>
          </div>
        </div>
      )}

      {textDraft && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="text-modal-title"
        >
          <div className="modal">
            <h2 id="text-modal-title">Add text</h2>
            <input
              className="modal__input"
              autoFocus
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitText()
                if (e.key === 'Escape') setTextDraft(null)
              }}
              placeholder="Type here…"
            />
            <div className="modal__actions">
              <button type="button" onClick={() => setTextDraft(null)}>
                Cancel
              </button>
              <button type="button" className="toolbar__btn--primary" onClick={commitText}>
                Place text
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
