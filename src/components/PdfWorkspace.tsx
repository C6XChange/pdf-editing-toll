import { useCallback, useEffect, useRef, useState } from 'react'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { Annotation, Tool } from '../types/annotations'
import type { PdfTextSelection } from '../types/pdfSelection'
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist'
import { getPdfDomSelectionPayload } from '../utils/pdfSelection'
import { PageCanvas } from './PageCanvas'
import { PageSidebar } from './PageSidebar'

type Props = {
  pdfBytes: Uint8Array
  annotations: Annotation[]
  scale: number
  tool: Tool
  color: string
  onAnnotationAdd: (a: Annotation) => void
  onTextPlacement: (payload: {
    pageIndex: number
    viewportX: number
    viewportY: number
    viewport: PageViewport
  }) => void
  onTextSelectionChange: (selection: PdfTextSelection | null) => void
}

export function PdfWorkspace({
  pdfBytes,
  annotations,
  scale,
  tool,
  color,
  onAnnotationAdd,
  onTextPlacement,
  onTextSelectionChange,
}: Props) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [activePage, setActivePage] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    const data = pdfBytes.slice()

    getDocument({ data })
      .promise.then((doc) => {
        if (cancelled) return
        setPdfDoc(doc)
        setNumPages(doc.numPages)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })

    return () => {
      cancelled = true
    }
  }, [pdfBytes])

  useEffect(() => {
    if (!pdfDoc) return

    let debounceTimer: ReturnType<typeof setTimeout> | null = null

    const flushSelection = () => {
      const sync = getPdfDomSelectionPayload()
      if (!sync) {
        onTextSelectionChange(null)
        return
      }
      pdfDoc.getPage(sync.pageIndex + 1).then(
        (page) => {
          const vp = page.getViewport({ scale })
          onTextSelectionChange({
            pageIndex: sync.pageIndex,
            text: sync.text,
            coverViewport: sync.coverViewport,
            viewport: vp,
          })
        },
        () => {
          onTextSelectionChange(null)
        },
      )
    }

    const onSelectionChange = () => {
      const sync = getPdfDomSelectionPayload()
      if (!sync) {
        if (debounceTimer) {
          clearTimeout(debounceTimer)
          debounceTimer = null
        }
        onTextSelectionChange(null)
        return
      }
      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(flushSelection, 50)
    }

    document.addEventListener('selectionchange', onSelectionChange)
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange)
      if (debounceTimer) clearTimeout(debounceTimer)
    }
  }, [pdfDoc, scale, onTextSelectionChange])

  const goToPage = useCallback((pageIndex: number) => {
    document
      .getElementById(`pdf-page-${pageIndex}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    if (!pdfDoc || numPages === 0) return
    const root = scrollRef.current
    if (!root) return

    let cancelled = false
    let obs: IntersectionObserver | null = null
    let attempts = 0

    const setup = () => {
      if (cancelled) return
      const elements = Array.from({ length: numPages }, (_, i) =>
        document.getElementById(`pdf-page-${i}`),
      ).filter((el): el is HTMLElement => el != null)
      if (elements.length !== numPages) {
        if (attempts++ < 80) requestAnimationFrame(setup)
        return
      }
      obs = new IntersectionObserver(
        (entries) => {
          const best = entries
            .filter((e) => e.isIntersecting && e.intersectionRatio > 0.15)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
          if (!best?.target.id) return
          const m = /^pdf-page-(\d+)$/.exec(best.target.id)
          if (m) setActivePage(Number.parseInt(m[1], 10))
        },
        { root, threshold: [0.15, 0.35, 0.55], rootMargin: '-12% 0px -35% 0px' },
      )
      elements.forEach((el) => obs!.observe(el))
    }

    requestAnimationFrame(setup)
    return () => {
      cancelled = true
      obs?.disconnect()
    }
  }, [pdfDoc, numPages])

  if (error) {
    return (
      <div className="pdf-workspace pdf-workspace--error">
        <p>Could not open this PDF.</p>
        <p className="muted">{error}</p>
      </div>
    )
  }

  if (!pdfDoc) {
    return (
      <div className="pdf-workspace pdf-workspace--loading">
        <div className="spinner" aria-hidden />
        <p>Loading document…</p>
      </div>
    )
  }

  return (
    <div className="editor-shell">
      <PageSidebar
        numPages={numPages}
        activePage={activePage}
        onPageClick={goToPage}
      />
      <div className="editor-shell__scroll" ref={scrollRef}>
        <div className="pdf-workspace">
          <div className="pdf-workspace__pages">
            {Array.from({ length: numPages }, (_, i) => (
              <PageCanvas
                key={`${i}-${scale}`}
                pdfDocument={pdfDoc}
                pageIndex={i}
                scale={scale}
                tool={tool}
                color={color}
                annotations={annotations}
                onAnnotationAdd={onAnnotationAdd}
                onTextPlacement={onTextPlacement}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
